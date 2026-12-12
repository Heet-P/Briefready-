export type Label = "confirmed" | "unclear" | "missing";

export const CATEGORIES = [
  "deliverable",
  "feature",
  "content",
  "design",
  "deadline",
  "budget",
  "platform",
  "responsibility",
  "constraint",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const PROJECT_TYPES = ["website", "mobile_app", "branding_design", "video", "other"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export type Priority = "blocking" | "cost" | "polish";

export interface Span {
  start: number;
  end: number;
}

export type MatchMethod = "exact" | "normalised" | "fuzzy";

export interface ReviewItem {
  id: string;
  label: Label;
  category: Category;
  statement: string;
  /** Exact text from the request (always a real substring when span is set). */
  quote?: string;
  span?: Span;
  slot?: string;
  reason?: string;
  readings?: string[];
  source: "ai" | "rules" | "checklist" | "user";
  matchMethod?: MatchMethod;
  /** Unclear item whose quote could not be found in the request. */
  needsReview?: boolean;
}

export interface QuoteRef {
  quote: string;
  span: Span;
}

export interface Conflict {
  id: string;
  a: QuoteRef;
  b: QuoteRef;
  explanation: string;
  question: string;
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  priority: Priority;
  slot?: string;
}

export interface BriefField {
  slot: string;
  label: string;
  /** null means "To be confirmed". */
  value: string | null;
  quotes: string[];
  addedByUser?: boolean;
}

export interface Review {
  text: string;
  projectType: ProjectType;
  projectTypeLabel: string;
  items: ReviewItem[];
  conflicts: Conflict[];
  questions: Question[];
  brief: BriefField[];
  deliverables: { text: string; quote?: string }[];
  notes: { text: string; addedByUser: boolean; quote?: string }[];
  readiness: { settled: number; total: number };
  mode: "ai" | "rules";
  /** Which AI model proposed the points (when mode is "ai"). */
  model?: string;
  notice?: string;
  stats: { rejectedQuotes: number; ms: number };
}
