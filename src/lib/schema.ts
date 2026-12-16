import { z } from "zod";
import { CHECKLISTS } from "./checklist";
import type { BuiltinType, Checklist } from "./types";
import { CATEGORIES, DECISION_KINDS, PROJECT_TYPES } from "./types";

/**
 * Shape the AI must return (enforced with structured outputs, then validated again).
 * The AI only PROPOSES points and quotes. Code decides what survives.
 */
export const AiPoint = z.object({
  label: z.enum(["confirmed", "unclear"]),
  category: z.enum(CATEGORIES),
  statement: z.string().describe("Short neutral statement of the point, in English."),
  quote: z.string().describe("Exact, contiguous words copied from the request, 1 to 12 words. Never paraphrase."),
  slot: z.string().describe("Checklist slot id this point settles or affects, or 'none'."),
  reason: z.string().describe("For unclear points: why it is vague or ambiguous. Empty string for confirmed points."),
  readings: z.array(z.string()).describe("For unclear points: two different reasonable interpretations. Empty for confirmed."),
});

export const AiConflict = z.object({
  quoteA: z.string().describe("Exact words from the request."),
  quoteB: z.string().describe("Exact words from the request that pull against quoteA."),
  explanation: z.string(),
  question: z.string().describe("One question that resolves the conflict."),
});

export const AiQuestion = z.object({
  slot: z.string().describe("Checklist slot id, or 'none'."),
  question: z.string(),
  options: z.array(z.string()).describe("0 to 4 short answer options the client can pick from."),
  priority: z.enum(["blocking", "cost", "polish"]),
});

export const AiReview = z.object({
  projectType: z.enum(PROJECT_TYPES),
  points: z.array(AiPoint),
  conflicts: z.array(AiConflict),
  questions: z.array(AiQuestion),
});

export type AiReviewT = z.infer<typeof AiReview>;
export type AiPointT = z.infer<typeof AiPoint>;

/** A checklist sent by the browser (a user-made one). Unknown keys such as `evidence` are dropped. */
export const ChecklistIn = z.object({
  label: z.string().trim().min(1).max(60),
  slots: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z][a-z0-9_]{0,29}$/),
        label: z.string().trim().min(1).max(60),
        question: z.string().trim().min(1).max(300),
        options: z.array(z.string().trim().min(1).max(80)).max(4),
        priority: z.enum(["blocking", "cost", "polish"]),
        kind: z.enum(DECISION_KINDS),
        taste: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(15)
    .refine((s) => new Set(s.map((x) => x.id)).size === s.length, "Decision ids must be unique."),
  vague: z
    .array(z.object({ phrase: z.string().trim().min(2).max(40), slot: z.string().max(30), reason: z.string().trim().max(200) }))
    .max(30)
    .optional(),
});

/** What the AI drafts for a new kind of work; the freelancer edits it before use. */
export const AiChecklist = z.object({
  label: z.string().describe("Short name for this kind of work, e.g. 'Wedding photography'."),
  slots: z
    .array(
      z.object({
        id: z.string().describe("snake_case id, e.g. shoot_date."),
        label: z.string().describe("2 to 4 words."),
        question: z.string().describe("Plain, friendly question to the client."),
        options: z.array(z.string()).describe("0 to 4 short answer options."),
        priority: z.enum(["blocking", "cost", "polish"]),
        kind: z.enum(DECISION_KINDS),
        taste: z.boolean().describe("True when the answer is a matter of taste (style, tone, look)."),
      }),
    )
    .describe("6 to 10 decisions."),
  vague: z
    .array(z.object({ phrase: z.string(), slot: z.string(), reason: z.string() }))
    .describe("5 to 10 words clients of this trade use that sound like answers but settle nothing."),
});

/** The checklist a request asks for: a built-in `type`, or a user-made `checklist`. Invalid input means auto. */
export function checklistFromBody(b: { type?: unknown; checklist?: unknown }): Checklist | undefined {
  if (typeof b.type === "string" && Object.hasOwn(CHECKLISTS, b.type)) return CHECKLISTS[b.type as BuiltinType];
  const c = ChecklistIn.safeParse(b.checklist);
  return c.success ? { ...c.data, id: "custom" } : undefined;
}
