import { z } from "zod";
import { CATEGORIES, PROJECT_TYPES } from "./types";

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
