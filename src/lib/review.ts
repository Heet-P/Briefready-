import { PROVIDER_LABEL, aiAvailable, aiExtract, callJson } from "./ai";
import { checklistFor } from "./checklist";
import { ANSWERS_PROMPT, slotList } from "./prompt";
import { AiPoint, type AiReviewT } from "./schema";
import { z } from "zod";
import { assemble } from "./assemble";
import { maskContacts } from "./mask";
import { rulesExtract } from "./rules";
import type { Checklist, Review } from "./types";

export const MAX_INPUT = 8000;
const AI_TIMEOUT_MS = 40_000;
export const SEP = "\n\n";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** What the AI sees: each client message labelled, so replies are read as answers. */
function labelled(maskedMessages: string[]): string {
  if (maskedMessages.length === 1) return maskedMessages[0];
  return maskedMessages
    .map((m, i) => `[Client message ${i + 1}${i === 0 ? ": first request" : ": reply to the freelancer's questions"}]\n${m}`)
    .join("\n\n");
}

const AiAnswers = z.object({ points: z.array(AiPoint) });

/** An option the client tapped on the answer link. Its quote ("Client chose (b): 5 pages") is in the reply text. */
export interface Picked {
  slot: string;
  quote: string;
  statement: string;
}

/**
 * A tapped option already says which decision it answers. Any other point that reuses its words
 * for a different decision is dropped (e.g. the model reading "Client chose (b): Within 1 month" as a budget).
 */
export function lockPicked(points: AiReviewT["points"], picked: Picked[] = []): AiReviewT["points"] {
  if (!picked.length) return points;
  return points.filter((p) => {
    const q = p.quote.trim().toLowerCase();
    if (!q || p.slot === "none") return true;
    const owner = picked.find((k) => {
      const kq = k.quote.toLowerCase();
      return kq.includes(q) || q.includes(kq);
    });
    return !owner || owner.slot === p.slot;
  });
}

const pickedPoints = (picked: Picked[] = []): AiReviewT["points"] =>
  picked.map((p) => ({
    label: "confirmed",
    category: "other",
    statement: p.statement,
    quote: p.quote,
    slot: p.slot,
    reason: "",
    readings: [],
  }));

/** Second, focused pass: what does the latest reply settle? Failures are ignored. */
async function answersFromReply(checklist: Checklist, reply: string, asked: string[]): Promise<AiReviewT["points"]> {
  try {
    const slots = slotList(checklist);
    const askedList = asked.length ? asked.map((q, i) => `${i + 1}. ${q}`).join("\n") : "(not given)";
    const user = `Checklist slot ids: ${slots}\n\nQuestions asked:\n${askedList}\n\n<reply>\n${reply}\n</reply>`;
    const { out: a } = await withTimeout(callJson(AiAnswers, "reply_answers", ANSWERS_PROMPT, user, 1800), 25_000);
    return a.points;
  } catch (e) {
    console.error("[review] reply pass failed:", e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * The one review function used by the web API and the MCP server.
 * AI proposes, code verifies. If the AI fails, the rule-based review still runs.
 * `input` = the client's messages in order (first request, then replies), or one text.
 */
export async function review(
  input: string | string[],
  opts: {
    useAI?: boolean;
    asked?: string[];
    /** chosen by the freelancer; otherwise the AI picks a built-in one */
    checklist?: Checklist;
    /** options the client tapped on the answer link; still quote-checked like any point */
    picked?: Picked[];
  } = {},
): Promise<Review> {
  const startedAt = Date.now();
  const messages = (Array.isArray(input) ? input : [input]).map((m) => m.trim()).filter(Boolean);
  // keep the most recent content if the thread is long
  let total = 0;
  const kept: string[] = [];
  for (const m of [...messages].reverse()) {
    if (total + m.length > MAX_INPUT && kept.length) break;
    kept.unshift(m.slice(0, MAX_INPUT));
    total += m.length + SEP.length;
  }
  const text = kept.join(SEP);
  const maskedMessages = kept.map((m) => maskContacts(m).masked);
  const masked = maskedMessages.join(SEP); // same length as text, so spans line up
  const useAI = opts.useAI ?? true;
  const chosen = opts.checklist;
  const base = { text, masked, startedAt, messageCount: kept.length };
  const withPicked = (o: AiReviewT): AiReviewT => ({ ...o, points: lockPicked([...o.points, ...pickedPoints(opts.picked)], opts.picked) });

  if (useAI && aiAvailable()) {
    try {
      const words = masked.split(/\s+/).length;
      let { out, provider } = await withTimeout(aiExtract(labelled(maskedMessages), chosen), AI_TIMEOUT_MS);
      // The model occasionally returns an almost empty answer; one retry fixes it.
      if (out.points.length < 2 && words > 12) {
        try {
          ({ out, provider } = await withTimeout(aiExtract(labelled(maskedMessages), chosen), AI_TIMEOUT_MS));
        } catch {
          /* keep the first answer */
        }
      }
      if (maskedMessages.length > 1) {
        const reply = maskedMessages[maskedMessages.length - 1];
        out.points.push(...(await answersFromReply(chosen ?? checklistFor(out.projectType), reply, opts.asked ?? [])));
      }
      // Deterministic safety net: dates, amounts, page lists, features, "done means"…
      // Added alongside the AI's points (the AI's may still fail the quote check or a guard);
      // duplicates collapse later, and rules never override a phrase the AI judged vague.
      // Only short vague phrases ("maybe 8 pages") block a rule point; a paragraph-long "unclear"
      // quote is rejected later anyway and must not hide the clear answers inside it.
      const vagueByAi = out.points
        .filter((p) => p.label === "unclear" && p.quote.trim().split(/\s+/).length <= 8)
        .map((p) => p.quote.toLowerCase());
      const ruled = rulesExtract(masked, chosen ?? out.projectType).points.filter(
        (p) => p.slot !== "none" && !vagueByAi.some((v) => v.includes(p.quote.toLowerCase()) || p.quote.toLowerCase().includes(v)),
      );
      out.points.push(...ruled, ...pickedPoints(opts.picked));
      out.points = lockPicked(out.points, opts.picked);
      return { ...assemble({ ...base, out, mode: "ai", checklist: chosen }), model: PROVIDER_LABEL[provider] };
    } catch (e) {
      console.error("[review] AI failed, using rule-based review:", e instanceof Error ? e.message : e);
      return assemble({
        ...base,
        out: withPicked(rulesExtract(masked, chosen)),
        checklist: chosen,
        mode: "rules",
        notice: "The AI didn't respond in time, so this is a rule-based review. It's more limited, but every quote is still checked.",
      });
    }
  }
  return assemble({
    ...base,
    out: withPicked(rulesExtract(masked, chosen)),
    checklist: chosen,
    mode: "rules",
    notice: useAI ? "AI is not configured on this server, so this is a rule-based review." : undefined,
  });
}
