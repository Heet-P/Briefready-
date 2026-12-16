import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { SYSTEM_PROMPT, userMessage } from "./prompt";
import { AiReview, type AiReviewT } from "./schema";
import type { Checklist } from "./types";

/**
 * AI providers. Sarvam (Indian, strong on Hindi/Hinglish) is the default.
 * Claude is used instead when ANTHROPIC_API_KEY is set. Either way the AI only
 * proposes; code verifies every quote before anything reaches the user.
 */
export type Provider = "sarvam" | "claude";

export const PROVIDER_LABEL: Record<Provider, string> = {
  sarvam: "Sarvam-105B",
  claude: "Claude Opus 5.5",
};

export function activeProvider(): Provider | null {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return "claude";
  if (process.env.SARVAM_API_KEY) return "sarvam";
  return null;
}

export function aiAvailable(): boolean {
  return activeProvider() !== null;
}

export class AiError extends Error {}

/** One structured-JSON call, validated against the Zod schema, on whichever provider is active. */
export async function callJson<S extends z.ZodType>(
  schema: S,
  name: string,
  system: string,
  user: string,
  maxTokens = 3000,
): Promise<{ out: z.infer<S>; provider: Provider }> {
  const provider = activeProvider();
  if (provider === "claude") return { out: await claudeJson(schema, system, user), provider };
  if (provider === "sarvam") return { out: await sarvamJson(schema, name, system, user, maxTokens), provider };
  throw new AiError("No AI provider configured.");
}

export async function aiExtract(maskedText: string, checklist?: Checklist): Promise<{ out: AiReviewT; provider: Provider }> {
  return callJson(AiReview, "brief_review", SYSTEM_PROMPT, userMessage(maskedText, checklist));
}

/* ---------------- Sarvam ---------------- */

const SARVAM_URL = "https://api.sarvam.ai/v1/chat/completions";
const SARVAM_MODEL = "sarvam-105b";
const schemaCache = new WeakMap<z.ZodType, Record<string, unknown>>();

function jsonSchemaFor(schema: z.ZodType) {
  let s = schemaCache.get(schema);
  if (!s) {
    s = z.toJSONSchema(schema) as Record<string, unknown>;
    delete s.$schema;
    schemaCache.set(schema, s);
  }
  return s;
}

async function sarvamJson<S extends z.ZodType>(schema: S, name: string, system: string, user: string, maxTokens: number) {
  try {
    return await sarvamCall(schema, name, system, user, maxTokens, 0.2);
  } catch (e) {
    // Rare: the model loops until the token cap, returns invalid JSON or stalls.
    // One retry with different sampling usually fixes it (a normal call takes 1-3 s).
    const retryable =
      (e instanceof AiError && /cut off|Empty/i.test(e.message)) ||
      e instanceof SyntaxError ||
      (e as Error)?.name === "ZodError" ||
      (e as Error)?.name === "AbortError";
    if (retryable) return sarvamCall(schema, name, system, user, maxTokens, 0.6);
    throw e;
  }
}

async function sarvamCall<S extends z.ZodType>(
  schema: S,
  name: string,
  system: string,
  user: string,
  maxTokens: number,
  temperature: number,
): Promise<z.infer<S>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(SARVAM_URL, {
      method: "POST",
      signal: controller.signal,
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: SARVAM_MODEL,
        max_tokens: maxTokens,
        temperature,
        frequency_penalty: 0.3,
        reasoning_effort: null,
        response_format: { type: "json_schema", json_schema: { name, schema: jsonSchemaFor(schema), strict: true } },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new AiError(`Sarvam returned ${res.status}: ${body.slice(0, 200)}`);
    }
    const data = (await res.json()) as {
      choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[];
    };
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "length") throw new AiError("The AI response was cut off.");
    if (choice?.message?.refusal) throw new AiError("The AI declined this request.");
    const content = choice?.message?.content;
    if (!content) throw new AiError("Empty AI response.");
    return schema.parse(JSON.parse(stripFences(content)));
  } finally {
    clearTimeout(timer);
  }
}

function stripFences(s: string): string {
  return s.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
}

/* ---------------- Claude (optional) ---------------- */

let client: Anthropic | null = null;

async function claudeJson<S extends z.ZodType>(schema: S, system: string, user: string): Promise<z.infer<S>> {
  client ??= new Anthropic({ timeout: 45_000, maxRetries: 1 });
  const response = await client.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    system,
    output_config: { effort: "low", format: zodOutputFormat(schema) },
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new AiError("The AI declined this request.");
  if (response.stop_reason === "max_tokens") throw new AiError("The AI response was cut off.");
  if (!response.parsed_output) throw new AiError("The AI response did not match the schema.");
  return schema.parse(response.parsed_output);
}
