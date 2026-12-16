import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { buildBrief } from "@/lib/brief";
import { briefToText } from "@/lib/format";
import { decodeReference } from "@/lib/likex";
import { review } from "@/lib/review";
import { checklistFromBody } from "@/lib/schema";
import { PROJECT_TYPES } from "@/lib/types";
import { checkScope } from "@/lib/scope";

export const maxDuration = 60;

/**
 * BriefReady as an MCP server: any AI assistant (Claude, Cursor, ...) can call the same
 * quote-checked review instead of writing a brief full of guesses.
 * Connect: { "briefready": { "url": "https://<host>/api/mcp" } }
 */
const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "review_request",
      {
        title: "Review a client request",
        description:
          "Turn a vague client project request (and optionally the client's later replies) into a draft brief. Every confirmed point quotes the client's exact words, checked by code; anything not stated is listed as missing, never guessed. Returns the brief, unclear wording, conflicts and prioritised questions to send the client.",
        inputSchema: z.object({
          messages: z.array(z.string()).min(1).max(20).describe("The client's messages in order: first request, then replies."),
          checklist: z
            .enum(PROJECT_TYPES)
            .optional()
            .describe("Which checklist of decisions to check against, e.g. 'books' for ghostwriting or 'events' for event planning. Default: picked from the request."),
        }),
      },
      async ({ messages, checklist }) => {
        const r = await review(messages, { checklist: checklistFromBody({ type: checklist }) });
        const b = buildBrief(r.items, r.checklist ?? r.projectType);
        const brief = briefToText(
          {
            projectLabel: r.projectTypeLabel,
            fields: b.brief.map((f) => ({ ...f, display: f.value })),
            deliverables: b.deliverables.map((d) => d.text),
            notes: b.notes,
            questions: r.questions,
            conflicts: r.conflicts,
          },
          true,
        );
        const result = {
          projectType: r.projectTypeLabel,
          readiness: `${r.readiness.settled}/${r.readiness.total} decisions confirmed`,
          confirmed: r.items.filter((i) => i.label === "confirmed").map((i) => ({ point: i.statement, quote: i.quote })),
          unclear: r.items.filter((i) => i.label === "unclear").map((i) => ({ point: i.statement, quote: i.quote, reason: i.reason, readings: i.readings })),
          missing: r.items.filter((i) => i.label === "missing").map((i) => i.statement),
          conflicts: r.conflicts.map((c) => ({ a: c.a.quote, b: c.b.quote, why: c.explanation, ask: c.question })),
          questions: r.questions.map((q) => ({ question: q.text, options: q.options, priority: q.priority })),
          rejectedUnverifiableQuotes: r.stats.rejectedQuotes,
          mode: r.mode,
        };
        return {
          content: [
            { type: "text", text: brief },
            { type: "text", text: JSON.stringify(result, null, 2) },
          ],
        };
      },
    );

    server.registerTool(
      "check_scope",
      {
        title: "Check a new client message against the agreed brief",
        description:
          "Scope Shield. Given the messages a client sent before a brief was agreed and a NEW message, classify each ask as already agreed, a change, or new work, with quotes from both as proof, and draft a polite reply.",
        inputSchema: z.object({
          agreed_messages: z.array(z.string()).min(1).max(20).describe("Client messages from before the brief was agreed."),
          new_message: z.string().min(1).describe("The client's new message."),
          agreed_brief: z.string().optional().describe("The agreed brief text, if available."),
        }),
      },
      async ({ agreed_messages, new_message, agreed_brief }) => {
        const r = await checkScope(agreed_messages.join("\n\n"), agreed_brief ?? "", new_message);
        return { content: [{ type: "text", text: JSON.stringify(r, null, 2) }] };
      },
    );

    server.registerTool(
      "decode_reference",
      {
        title: "Decode a 'make it like X' reference",
        description:
          "When a client says 'like apple.com' or 'like Amazon', read that public site's structure and return a question with concrete options so the client can say which part they mean. Output is a suggestion, not a fact.",
        inputSchema: z.object({
          reference: z.string().min(2).max(300).describe('What the client wrote, e.g. "like the Starbucks site" or a URL.'),
        }),
      },
      async ({ reference }) => {
        const r = await decodeReference(reference);
        return { content: [{ type: "text", text: JSON.stringify(r, null, 2) }] };
      },
    );
  },
  { serverInfo: { name: "briefready", version: "1.0.0" } },
);

// Optional key: set MCP_API_KEY to require "Authorization: Bearer <key>". Best-effort rate limit either way.
const hits = new Map<string, number[]>();
async function guarded(request: Request): Promise<Response> {
  const key = process.env.MCP_API_KEY;
  if (key && request.headers.get("authorization") !== `Bearer ${key}`) {
    return Response.json({ error: "Missing or wrong API key." }, { status: 401 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  if (recent.length > 60) return Response.json({ error: "Too many requests. Try again in a few minutes." }, { status: 429 });
  return handler(request);
}

export { guarded as GET, guarded as POST, guarded as DELETE };
