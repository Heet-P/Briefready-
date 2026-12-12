import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { SYSTEM_PROMPT, userMessage } from "./prompt";
import { AiReview, type AiReviewT } from "./schema";

/**
 * AI providers. Sarvam (Indian, strong on Hindi/Hinglish) is the default.
 * Claude is used instead when ANTHROPIC_API_KEY is set. Either way the AI only
 * proposes points; the quote check in assemble.ts decides what survives.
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

export async function aiExtract(maskedText: string): Promise<{ out: AiReviewT; provider: Provider }> {
  const provider = activeProvider();
  if (provider === "claude") return { out: await claudeExtract(maskedText), provider };
  if (provider === "sarvam") return { out: await sarvamExtract(maskedText), provider };
  throw new AiError("No AI provider configured.");
}

/* ---------------- Sarvam ---------------- */

const SARVAM_URL = "https://api.sarvam.ai/v1/chat/completions";
const SARVAM_MODEL = "sarvam-105b";
const reviewJsonSchema = (() => {
  const s = z.toJSONSchema(AiReview) as Record<string, unknown>;
  delete s.$schema;
  return s;
})();

async function sarvamExtract(maskedText: string): Promise<AiReviewT> {
  try {
    return await sarvamCall(maskedText, { temperature: 0.2 });
  } catch (e) {
    // Rare: the model loops until the token cap or returns invalid JSON. One retry with
    // different sampling usually fixes it (a normal call takes 1-3 s).
    if (e instanceof AiError && /cut off|Empty|JSON|Expected|invalid/i.test(e.message)) {
      return sarvamCall(maskedText, { temperature: 0.6 });
    }
    if (e instanceof SyntaxError || (e as Error)?.name === "ZodError" || (e as Error)?.name === "AbortError") {
      return sarvamCall(maskedText, { temperature: 0.6 });
    }
    throw e;
  }
}

async function sarvamCall(maskedText: string, opts: { temperature: number }): Promise<AiReviewT> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(SARVAM_URL, {
      method: "POST",
      signal: controller.signal,
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: SARVAM_MODEL,
        max_tokens: 3000,
        temperature: opts.temperature,
        frequency_penalty: 0.3,
        reasoning_effort: null,
        response_format: { type: "json_schema", json_schema: { name: "brief_review", schema: reviewJsonSchema, strict: true } },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage(maskedText) },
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
    // second guard: validate in code
    return AiReview.parse(JSON.parse(stripFences(content)));
  } finally {
    clearTimeout(timer);
  }
}

function stripFences(s: string): string {
  return s.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
}

/* ---------------- Claude (optional) ---------------- */

let client: Anthropic | null = null;

async function claudeExtract(maskedText: string): Promise<AiReviewT> {
  client ??= new Anthropic({ timeout: 45_000, maxRetries: 1 });
  const response = await client.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    system: SYSTEM_PROMPT,
    output_config: { effort: "low", format: zodOutputFormat(AiReview) },
    messages: [{ role: "user", content: userMessage(maskedText) }],
  });
  if (response.stop_reason === "refusal") throw new AiError("The AI declined this request.");
  if (response.stop_reason === "max_tokens") throw new AiError("The AI response was cut off.");
  if (!response.parsed_output) throw new AiError("The AI response did not match the schema.");
  return AiReview.parse(response.parsed_output);
}
