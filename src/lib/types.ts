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

/** Built-in checklists the AI can pick from. A user-made checklist has the type "custom". */
export const PROJECT_TYPES = ["website", "mobile_app", "branding_design", "video", "books", "events", "other"] as const;
export type BuiltinType = (typeof PROJECT_TYPES)[number];
export type ProjectType = BuiltinType | "custom";

export type Priority = "blocking" | "cost" | "polish";

/**
 * What kind of answer settles a decision. The guards use it: a "date" decision is only
 * confirmed by words that contain a date, an "amount" or "number" only by a number.
 */
export const DECISION_KINDS = ["date", "amount", "number", "choice", "list", "text"] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];

/** One decision a request has to settle before work starts. */
export interface Slot {
  id: string;
  label: string;
  question: string;
  options: string[];
  priority: Priority;
  kind: DecisionKind;
  /** Ask about it once; it is closed when answered. Default: true for date, amount, number and choice. */
  once?: boolean;
  /** A vague taste word or a reference to another product can't settle it ("modern", "like Zara"). */
  taste?: boolean;
  /** Built-in only: evidence must match this (case-insensitive regex source), or the point moves to `fallback`. */
  evidence?: string;
  fallback?: string;
}

/** A phrase that sounds like an answer for this kind of work but settles nothing. */
export interface VagueWord {
  phrase: string;
  slot: string;
  reason: string;
}

export interface Checklist {
  /** A built-in type, or "custom". */
  id: ProjectType;
  label: string;
  slots: Slot[];
  vague?: VagueWord[];
}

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
  /** The decisions this review was checked against. Missing on reviews saved before checklist packs. */
  checklist?: Checklist;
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
