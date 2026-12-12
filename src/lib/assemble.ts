import { CHECKLISTS, slotIdsFor, slotsFor } from "./checklist";
import { findVagueTerms } from "./lexicon";
import type { AiReviewT } from "./schema";
import type { BriefField, Conflict, Question, Review, ReviewItem, Span } from "./types";
import { findQuote, overlaps } from "./verify";

const PRIORITY_ORDER = { blocking: 0, cost: 1, polish: 2 } as const;
const MAX_QUESTIONS = 8;

let counter = 0;
const uid = (p: string) => `${p}${(++counter).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export interface AssembleInput {
  /** Original text shown to the user. */
  text: string;
  /** Same-length masked text that was sent to the AI. Quotes are verified against this. */
  masked: string;
  out: AiReviewT;
  mode: "ai" | "rules";
  notice?: string;
  startedAt?: number;
}

function sameSpan(a?: Span, b?: Span) {
  return !!a && !!b && a.start === b.start && a.end === b.end;
}

/**
 * Turns proposed points into a review that can't present a guess as a fact:
 * - every confirmed/unclear quote must be found in the request (else dropped / flagged)
 * - Missing comes from the fixed checklist, never from the AI
 * - the brief is built only from verified confirmed points
 */
export function assemble({ text, masked, out, mode, notice, startedAt }: AssembleInput): Review {
  const type = out.projectType;
  const validSlots = slotIdsFor(type);
  const items: ReviewItem[] = [];
  let rejectedQuotes = 0;

  // 1. verify every proposed point
  for (const p of out.points) {
    const slot = validSlots.has(p.slot) ? p.slot : undefined;
    const match = findQuote(masked, p.quote);
    if (!match) {
      if (p.label === "confirmed") {
        rejectedQuotes++;
        continue; // no quote, no claim
      }
      items.push({
        id: uid("u"),
        label: "unclear",
        category: p.category,
        statement: p.statement,
        slot,
        reason: p.reason || undefined,
        readings: p.readings.filter(Boolean).slice(0, 2),
        source: mode,
        needsReview: true,
      });
      rejectedQuotes++;
      continue;
    }
    const span = { start: match.start, end: match.end };
    const quote = text.slice(span.start, span.end);
    if (items.some((i) => i.label === p.label && sameSpan(i.span, span))) continue;
    items.push({
      id: uid(p.label === "confirmed" ? "c" : "u"),
      label: p.label,
      category: p.category,
      statement: p.statement,
      quote,
      span,
      slot,
      reason: p.label === "unclear" ? p.reason || undefined : undefined,
      readings: p.label === "unclear" ? p.readings.filter(Boolean).slice(0, 2) : undefined,
      source: mode,
      matchMethod: match.method,
    });
  }

  // 2. vague words the AI didn't already flag (deterministic safety net)
  for (const hit of findVagueTerms(masked)) {
    const covered = items.some((i) => i.label === "unclear" && i.span && overlaps(i.span, hit));
    if (covered) continue;
    const slot = validSlots.has(hit.term.slot) ? hit.term.slot : undefined;
    items.push({
      id: uid("v"),
      label: "unclear",
      category: hit.term.category,
      statement: `Vague wording: "${text.slice(hit.start, hit.end)}"`,
      quote: text.slice(hit.start, hit.end),
      span: { start: hit.start, end: hit.end },
      slot,
      reason: hit.term.reason,
      readings: hit.term.readings ? [...hit.term.readings] : undefined,
      source: "rules",
      matchMethod: "exact",
    });
  }

  // 3. conflicts: both sides must be real text
  const conflicts: Conflict[] = [];
  for (const c of out.conflicts) {
    const a = findQuote(masked, c.quoteA);
    const b = findQuote(masked, c.quoteB);
    if (!a || !b || overlaps(a, b)) {
      rejectedQuotes++;
      continue;
    }
    conflicts.push({
      id: uid("x"),
      a: { quote: text.slice(a.start, a.end), span: { start: a.start, end: a.end } },
      b: { quote: text.slice(b.start, b.end), span: { start: b.start, end: b.end } },
      explanation: c.explanation,
      question: c.question,
    });
  }
  conflicts.push(...ruleConflicts(text, items, conflicts));

  // 4. checklist -> missing, readiness
  const slots = slotsFor(type);
  const settled = new Set(items.filter((i) => i.label === "confirmed" && i.slot).map((i) => i.slot!));
  const unclearSlots = new Set(items.filter((i) => i.label === "unclear" && i.slot).map((i) => i.slot!));
  for (const s of slots) {
    if (settled.has(s.id) || unclearSlots.has(s.id)) continue;
    items.push({
      id: uid("m"),
      label: "missing",
      category: "other",
      statement: s.label,
      slot: s.id,
      reason: "Not stated in the request.",
      source: "checklist",
    });
  }

  // 5. questions: conflicts first, then AI questions, then defaults for anything still open
  const questions: Question[] = [];
  const askedSlots = new Set<string>();
  for (const c of conflicts) {
    questions.push({ id: uid("q"), text: c.question, options: [], priority: "blocking" });
  }
  for (const q of out.questions) {
    const slot = validSlots.has(q.slot) ? q.slot : undefined;
    if (slot && settled.has(slot)) continue; // already answered in the request
    if (slot && askedSlots.has(slot)) continue;
    if (slot) askedSlots.add(slot);
    questions.push({ id: uid("q"), text: q.question, options: q.options.filter(Boolean).slice(0, 4), priority: q.priority, slot });
  }
  for (const s of slots) {
    if (settled.has(s.id) || askedSlots.has(s.id)) continue;
    askedSlots.add(s.id);
    // prefer readings from an unclear item on this slot as answer options
    const unclear = items.find((i) => i.label === "unclear" && i.slot === s.id && i.readings?.length);
    questions.push({
      id: uid("q"),
      text: s.question,
      options: s.options.length ? s.options : unclear?.readings ?? [],
      priority: s.priority,
      slot: s.id,
    });
  }
  const ranked = questions
    .map((q, i) => ({ q, i }))
    .sort((a, b) => PRIORITY_ORDER[a.q.priority] - PRIORITY_ORDER[b.q.priority] || a.i - b.i)
    .map((x) => x.q)
    .slice(0, MAX_QUESTIONS);

  // 6. brief from verified confirmed points only
  const confirmed = items.filter((i) => i.label === "confirmed");
  const brief: BriefField[] = slots.map((s) => {
    const hits = confirmed.filter((i) => i.slot === s.id);
    return {
      slot: s.id,
      label: s.label,
      value: hits.length ? hits.map((h) => stripPrefix(h.statement)).join("; ") : null,
      quotes: hits.map((h) => h.quote!).filter(Boolean),
    };
  });
  const deliverables = confirmed
    .filter((i) => i.category === "deliverable" || i.category === "feature")
    .map((i) => ({ text: stripPrefix(i.statement), quote: i.quote }));
  const notes = confirmed
    .filter((i) => !i.slot && i.category !== "deliverable" && i.category !== "feature")
    .map((i) => ({ text: stripPrefix(i.statement), addedByUser: false, quote: i.quote }));

  const order = { confirmed: 0, unclear: 1, missing: 2 } as const;
  items.sort((a, b) => order[a.label] - order[b.label] || (a.span?.start ?? 1e9) - (b.span?.start ?? 1e9));

  return {
    text,
    projectType: type,
    projectTypeLabel: CHECKLISTS[type].label,
    items,
    conflicts,
    questions: ranked,
    brief,
    deliverables,
    notes,
    readiness: { settled: slots.filter((s) => settled.has(s.id)).length, total: slots.length },
    mode,
    notice,
    stats: { rejectedQuotes, ms: startedAt ? Date.now() - startedAt : 0 },
  };
}

function stripPrefix(s: string): string {
  return s.replace(/^(Deliverable|Feature|Platform|Page|Deadline|Budget|Client provides|Client already has):\s*/i, (m) =>
    /client/i.test(m) ? m : "",
  );
}

const SMALL_SCOPE = /(?<![\p{L}])(?:simple|basic|small|minimal|just a|only a|light)(?![\p{L}])/giu;
const BIG_FEATURES = /(?:login|log in|sign ?up|accounts?|payments?|payment gateway|online orders?|ordering|delivery tracking|order tracking|tracking|admin|dashboard|booking|chat|cart|checkout|multi-?vendor|marketplace|subscriptions?)/i;
const LOW_BUDGET = /(?<![\p{L}])(?:cheap|low[- ]budget|small budget|tight budget|affordable|sasta|kam budget)(?![\p{L}])/iu;
const BIG_REFERENCE = /(?<![\p{L}])like (?:amazon|flipkart|airbnb|uber|zomato|swiggy|netflix|instagram|myntra|nykaa)(?![\p{L}])/iu;
const RUSH = /(?<![\p{L}])(?:asap|urgent(?:ly)?|tomorrow|quickly|by tonight|jaldi)(?![\p{L}])/iu;

/** Deterministic conflict checks that run even without the AI. */
function ruleConflicts(text: string, items: ReviewItem[], existing: Conflict[]): Conflict[] {
  const out: Conflict[] = [];
  const taken = (s: Span) => existing.some((c) => overlaps(c.a.span, s) || overlaps(c.b.span, s));
  const mk = (a: Span, b: Span, explanation: string, question: string): Conflict => ({
    id: uid("x"),
    a: { quote: text.slice(a.start, a.end), span: a },
    b: { quote: text.slice(b.start, b.end), span: b },
    explanation,
    question,
  });

  // "simple" next to heavy features
  SMALL_SCOPE.lastIndex = 0;
  const small = SMALL_SCOPE.exec(text);
  const heavy = items.find((i) => i.label === "confirmed" && i.quote && BIG_FEATURES.test(i.quote));
  if (small && heavy?.span) {
    const a = { start: small.index, end: small.index + small[0].length };
    if (!taken(a) && !taken(heavy.span) && !overlaps(a, heavy.span)) {
      out.push(
        mk(a, heavy.span, `"${small[0]}" suggests a small job, but "${heavy.quote}" needs real backend work (accounts, data, an admin side).`,
          `You said "${small[0]}" but also want "${heavy.quote}". Which matters more: keeping it small, or having that feature?`),
      );
    }
  }
  // low budget vs huge reference
  const lb = LOW_BUDGET.exec(text);
  const br = BIG_REFERENCE.exec(text);
  if (lb && br) {
    const a = { start: lb.index, end: lb.index + lb[0].length };
    const b = { start: br.index, end: br.index + br[0].length };
    if (!taken(a) && !taken(b)) {
      out.push(mk(a, b, "A large product as the reference doesn't fit a tight budget.", `When you say "${br[0]}", is it the look you want, or the features too? That changes the budget a lot.`));
    }
  }
  // rush vs big scope
  const rush = RUSH.exec(text);
  const featureCount = items.filter((i) => i.label === "confirmed" && i.category === "feature").length;
  if (rush && featureCount >= 4 && out.length === 0) {
    const a = { start: rush.index, end: rush.index + rush[0].length };
    const f = items.find((i) => i.label === "confirmed" && i.category === "feature" && i.span)!;
    if (!taken(a) && !overlaps(a, f.span!)) {
      out.push(mk(a, f.span!, `"${rush[0]}" with ${featureCount} features is unlikely to fit together.`, "If time is tight, which features can wait for a second version?"));
    }
  }
  return out;
}
