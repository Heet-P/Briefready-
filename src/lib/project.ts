import { checklistOf } from "./checklist";
import type { ScopeResult } from "./scope";
import type { Checklist, Conflict, Question, Review, ReviewItem } from "./types";
import type { TimelineEntry } from "./chatproject";

export interface Word {
  text: string;
  start: number;
  end: number;
}

export interface Msg {
  id: string;
  from: "client" | "me";
  /** request/reply feed the brief; later = after agreement (Scope Shield); questions/note = sent by you */
  kind: "request" | "reply" | "later" | "questions" | "note";
  text: string;
  at: number;
  voice?: { words: Word[]; seconds: number; fileName?: string };
  scope?: ScopeResult;
  /** slots this reply settled (for the "what changed" note) */
  settled?: string[];
  /** came back through the client answer link, or was said on a live call */
  via?: "link" | "call";
  /** language the client answered in, e.g. "hi-IN" */
  lang?: string;
  /** English translation of the client's own words, shown beside the original */
  english?: string;
  /** when the client sent it from the answer page; stops the same reply being added twice */
  replyAt?: number;
}

export interface Project {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Msg[];
  review: Review | null;
  items: ReviewItem[];
  questions: Question[];
  conflicts: Conflict[];
  briefEdits: Record<string, string>;
  userNotes: string[];
  hidden: string[];
  agreedAt?: number;
  agreedBrief?: string;
  /** demo conversation this project started from */
  sampleId?: string;
  /** checklist the freelancer chose; unset = picked from the message */
  checklist?: Checklist;
  /** questions sent in the last answer link, so the client's answers map back to them */
  linkQuestions?: Question[];
  /** brief text sent for the client's approval */
  approvalBrief?: string;
  /** the client approved the brief through the answer link */
  approvedBy?: { at: number; lang: string };
  /** imported from a WhatsApp chat export */
  imported?: { client: string; from: number; to: number; format: "android" | "iphone" };
  /** what each decision was, and when it changed */
  timeline?: TimelineEntry[];
}

export const STORE_KEY = "briefready:projects:v2";
export const SEP = "\n\n";

export const uid = (p = "") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Client messages that feed the brief, joined in order. */
export function briefMessages(p: Project): Msg[] {
  return p.messages.filter((m) => m.from === "client" && (m.kind === "request" || m.kind === "reply"));
}

export function combinedText(p: Project): string {
  return briefMessages(p)
    .map((m) => m.text)
    .join(SEP);
}

/** Where each brief message sits inside the combined text. */
export function messageOffsets(p: Project): Record<string, number> {
  const out: Record<string, number> = {};
  let pos = 0;
  for (const m of briefMessages(p)) {
    out[m.id] = pos;
    pos += m.text.length + SEP.length;
  }
  return out;
}

const DANGLING = /\s+(?:our|the|a|an|to|for|with|in|on|at|of|and|or|my|your|their|late|early|mid|sometime|some|can|will|is|are|be)$/i;

export function titleFrom(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  const m =
    t.match(/(?:website|web site|app|logo|video|reels?|landing page|poster|portfolio|store|brand)[^.,!?]{0,30}/i) ??
    t.match(/(?:memoir|autobiography|novel|book|fundraiser|wedding|conference|hackathon|fest|workshop|meetup|birthday party|event)[^.,!?।]{0,30}/i) ??
    t.match(/(?:आत्मकथा|किताब|पुस्तक|इवेंट|शादी|कार्यक्रम)[^.,!?।]{0,30}/);
  // otherwise the first sentence, minus a greeting ("Hi!", "Hello sir,")
  // a match cut mid-word ("late Janua") loses its last partial word
  const cut = m && /[\p{L}\p{M}]/u.test(t.charAt((m.index ?? 0) + m[0].length)) ? m[0].replace(/\s+\S*$/, "") : m?.[0];
  const base = cut ? cut : t.replace(/^(?:hi|hello|hey|hii+|namaste|namaskar|dear \w+|good (?:morning|evening|afternoon))\b[\s!,.]*(?:sir|ma'?am|bhai|ji)?[\s!,.]*/i, "").split(/[.!?।]/)[0] || t.split(/[.!?]/)[0];
  // stop before a relative clause ("website where people can see our…"), then drop words left dangling
  let trimmed = base.split(/\s(?:where|which|that|who|so that)\s/i)[0].replace(/\s+for (?:it|me|us|that|this)$/i, ""); // "website for it" says no more than "website"
  while (DANGLING.test(trimmed)) trimmed = trimmed.replace(DANGLING, "");
  const s = trimmed.length > 42 ? trimmed.slice(0, 40).trim() + "…" : trimmed;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function settledSlots(items: ReviewItem[]): Set<string> {
  return new Set(items.filter((i) => i.label === "confirmed" && i.slot).map((i) => i.slot!));
}

/** Ready to quote = every decision that blocks the start is settled. */
const clip = (q: string) => {
  const w = q.split(/\s+/);
  return w.length > 4 ? `${w.slice(0, 3).join(" ")}…` : q;
};

export function readiness(p: Project) {
  if (!p.review) return { settled: 0, total: 0, ready: false, blockingOpen: [] as string[] };
  const slots = checklistOf(p.review).slots;
  const done = settledSlots(p.items);
  for (const [slot, v] of Object.entries(p.briefEdits)) if (v.trim()) done.add(slot);
  // an open conflict ("5 pages" or "maybe 8"?) has to be settled before quoting, like a blocking decision
  const blockingOpen = [
    ...slots.filter((s) => s.priority === "blocking" && !done.has(s.id)).map((s) => s.label),
    ...(p.conflicts ?? []).map((c) => `"${clip(c.a.quote)}" or "${clip(c.b.quote)}"`),
  ];
  const settled = slots.filter((s) => done.has(s.id)).length;
  return { settled, total: slots.length, ready: blockingOpen.length === 0, blockingOpen };
}

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function mailLink(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Project[]) : [];
  } catch {
    return [];
  }
}

export function saveProjects(ps: Project[]) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(ps));
  } catch {
    /* storage full or blocked */
  }
}

export function newProject(first: Msg): Project {
  const now = Date.now();
  return {
    id: uid("p"),
    title: titleFrom(first.text),
    createdAt: now,
    updatedAt: now,
    messages: [first],
    review: null,
    items: [],
    questions: [],
    conflicts: [],
    briefEdits: {},
    userNotes: [],
    hidden: [],
  };
}

const REFERENCE = /(?:\blike\s+(?:the\s+)?['"‘“]?[A-Z][\w&.-]+(?:'s)?|[\p{L}\p{M}'"‘’ ]{2,40}\s(?:जैसी|जैसा|जैसे)|\bsimilar to\b[^.,]{0,30}|\bsomething like\b[^.,]{0,30}|https?:\/\/\S+|\b[\w-]+\.(?:com|in|co|io|app|store)\b)/u;

/** True when an unclear point points at a reference site we can decode. */
export function looksLikeReference(quote?: string): boolean {
  return !!quote && REFERENCE.test(quote);
}
