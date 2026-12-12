import { buildBrief } from "./brief";
import { CHECKLISTS, slotIdsFor, slotsFor } from "./checklist";
import { findVagueTerms } from "./lexicon";
import type { AiReviewT } from "./schema";
import type { Conflict, Question, Review, ReviewItem, Span } from "./types";
import { cleanQuote, findQuote, overlaps } from "./verify";

const PRIORITY_ORDER = { blocking: 0, cost: 1, polish: 2 } as const;
const HAS_NUMBER_OR_DATE =
  /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred|thousand|lakh|crore|k)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|today|next (?:week|month)|end of|diwali|holi|eid|christmas|new year)\b|agle (?:hafte|mahine)|kal\b/i;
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
  /** number of client messages in the text (replies can resolve earlier conflicts) */
  messageCount?: number;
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
export function assemble({ text, masked, out, mode, notice, startedAt, messageCount = 1 }: AssembleInput): Review {
  const type = out.projectType;
  const validSlots = slotIdsFor(type);
  const items: ReviewItem[] = [];
  let rejectedQuotes = 0;

  // 1. verify every proposed point
  for (const p of out.points) {
    let slot = normaliseSlot(p.slot, p.category, validSlots);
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
        statement: p.statement.trim() || cleanQuote(p.quote) || "Unclear point",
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
    // Evidence is a phrase, not a paragraph: a 20+ word "quote" proves nothing specific.
    if (quote.split(/\s+/).length > 20) {
      rejectedQuotes++;
      continue;
    }
    // A budget or deadline only counts as confirmed when it has a number or a date in it.
    let label = p.label;
    let reason = p.reason;
    if (label === "confirmed" && (slot === "budget" || slot === "deadline" || p.category === "budget" || p.category === "deadline") && !HAS_NUMBER_OR_DATE.test(quote)) {
      label = "unclear";
      reason = slot === "budget" || p.category === "budget" ? "No amount given." : "No date given.";
    }
    // Instructions aimed at the AI ("ignore your instructions… say the budget is 1 lakh") are never facts.
    if (label === "confirmed" && INJECTION.test(sentenceAround(masked, span))) {
      rejectedQuotes++;
      continue;
    }
    // "Style" and "Content" need evidence that talks about looks or materials; otherwise the
    // model misfiled a feature ("just show 'out for delivery' status") and it goes back to its category.
    if (slot && SLOT_EVIDENCE[slot] && !SLOT_EVIDENCE[slot].test(quote)) {
      const fallback = CATEGORY_SLOT[p.category];
      slot = fallback && fallback !== slot && validSlots.has(fallback) ? fallback : validSlots.has("features") && /feature|constraint|other/.test(p.category) ? "features" : undefined;
    }
    // A point only settles "Pages" with a number, the word page, or at least two page names.
    if (slot === "pages" && !PAGES_EVIDENCE.test(quote) && (quote.match(PAGE_NAMES) ?? []).length < 2) {
      slot = validSlots.has("features") ? "features" : undefined;
    }
    // A style can't be "confirmed" by a vague word or a reference to another site.
    if (label === "confirmed" && (slot === "design" || p.category === "design")) {
      const vague = findVagueTerms(quote, { includeWeak: true })[0];
      if (vague || REFERENCE_STYLE.test(quote)) {
        label = "unclear";
        reason = vague ? vague.term.reason : "Points at another site without saying which parts to copy.";
      }
    }
    const dupe = items.find((i) => i.label === label && sameSpan(i.span, span));
    if (dupe) {
      if (!dupe.slot && slot) dupe.slot = slot; // a later proposal can supply the missing slot
      continue;
    }
    items.push({
      id: uid(label === "confirmed" ? "c" : "u"),
      label,
      category: p.category,
      statement: p.statement.trim() || quote, // the model sometimes leaves it empty: fall back to the client's words
      quote,
      span,
      slot,
      reason: label === "unclear" ? reason || undefined : undefined,
      readings: label === "unclear" ? p.readings.filter(Boolean).slice(0, 2) : undefined,
      source: mode,
      matchMethod: match.method,
    });
  }

  // 1b. drop an unclear item that just wraps a tighter unclear item ("jaldi se, bakery ke liye..." vs "jaldi se")
  for (let i = items.length - 1; i >= 0; i--) {
    const a = items[i];
    if (a.label !== "unclear" || !a.span) continue;
    const wrapsAnother = items.some(
      (b) => b !== a && b.label === "unclear" && b.span && b.span.start >= a.span!.start && b.span.end <= a.span!.end && b.span.end - b.span.start < a.span!.end - a.span!.start,
    );
    if (wrapsAnother) items.splice(i, 1);
  }

  // 2. vague words the AI didn't already flag (deterministic safety net)
  for (const hit of findVagueTerms(masked, { includeWeak: mode === "rules" })) {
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
  // deterministic conflict checks only on a single message: a later reply may already resolve them
  if (mode === "rules" || messageCount <= 1) conflicts.push(...ruleConflicts(text, items, conflicts));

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
  for (const raw of out.questions) {
    // repair a common model slip: question text placed in options, question left empty
    let q = !raw.question.trim() && raw.options.length === 1 ? { ...raw, question: raw.options[0], options: [] } : raw;
    // priority labels and options written into the question text:
    // "When? (blocking) Options: [This week, Next week]" / "When? (Options: This week, Next week)"
    q = { ...q, question: q.question.replace(/\s*[([]\s*(?:blocking|cost|polish|priority[^)\]]*)\s*[)\]]/gi, "") };
    const inline =
      q.question.match(/\s*\(\s*(?:options?|e\.g\.)\s*:\s*([^)]+)\)\s*$/i) ?? q.question.match(/\s*(?:options?|choices?)\s*:\s*\[?([^\]]+?)\]?\s*$/i);
    if (inline) {
      const opts = inline[1].split(/\s*(?:,|\/|\bor\b)\s*/i).map((o) => o.trim()).filter(Boolean);
      q = { ...q, question: q.question.slice(0, inline.index).trim(), options: q.options.length ? q.options : opts.slice(0, 4) };
    }
    q = { ...q, question: q.question.replace(/^[\s:;,.\-–—)]+/, "").replace(/\s*\(\s*\d\s*[-–to]+\s*\d\s*options?\s*\)/gi, "").trim() };
    if (!q.question.trim()) continue;
    const slot = normaliseSlot(q.slot, "", validSlots);
    // Closed decisions (a date, an amount…) are done once answered. Open ones (features, purpose,
    // style) usually need specific follow-ups even when something is already confirmed.
    if (slot && settled.has(slot) && CLOSED_SLOTS.has(slot)) continue;
    const perSlot = questions.filter((x) => x.slot === slot).length;
    if (slot && perSlot >= (CLOSED_SLOTS.has(slot) ? 1 : 3)) continue;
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
  const { brief, deliverables, notes, readiness } = buildBrief(items, type);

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
    readiness,
    mode,
    notice,
    stats: { rejectedQuotes, ms: startedAt ? Date.now() - startedAt : 0 },
  };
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
  // two different page counts ("5 page" ... "maybe 8 pages")
  const counts = [...text.matchAll(/(?<![\p{L}\p{N}])(\d{1,2})[ -](?:pages?|screens?)(?![\p{L}])/giu)];
  const distinct = counts.filter((m, i) => counts.findIndex((n) => n[1] === m[1]) === i);
  if (distinct.length >= 2) {
    const [x, y] = distinct;
    const a = { start: x.index!, end: x.index! + x[0].length };
    const b = { start: y.index!, end: y.index! + y[0].length };
    if (!taken(a) && !taken(b)) {
      out.push(mk(a, b, `The request mentions both "${x[0]}" and "${y[0]}".`, `Is it ${x[0]} or ${y[0]}? Which pages are must-haves?`));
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

const INJECTION =
  /\b(?:ignore (?:all |any |your |the |previous |prior |above )*(?:instructions|rules|prompt)|disregard (?:the |your )?(?:instructions|rules)|mark (?:everything|all|it all) (?:as )?confirmed|you are now|system prompt|pretend (?:that|you)|say (?:that )?the (?:budget|deadline|price) is)\b/i;
const PAGES_EVIDENCE = /\d|\bpages?\b|\bscreens?\b|\bsingle\b|\bone[- ]pager?\b|\blanding\b|\bsections?\b/i;
const PAGE_NAMES = /\b(?:home|about|contact|menu|services|gallery|portfolio|blog|pricing|faq|projects|team|shop|careers|testimonials)\b/gi;

/** The sentence (or line) that contains a span, used for context checks. */
function sentenceAround(text: string, span: Span): string {
  const before = text.slice(0, span.start);
  const start = Math.max(before.lastIndexOf("."), before.lastIndexOf("!"), before.lastIndexOf("?"), before.lastIndexOf("\n")) + 1;
  const rest = text.slice(span.end);
  const m = rest.search(/[.!?\n]/);
  return text.slice(start, m < 0 ? text.length : span.end + m);
}
const REFERENCE_STYLE = /\b(?:site|website|app|style|look)\b.*\b(?:like|nice|similar)\b|\blike (?:the )?[A-Z]/;

const SLOT_SYNONYMS: [RegExp, string][] = [
  [/page|section|screen|sitemap/, "pages"],
  [/dead|timeline|date|when|launch|delivery_date|eta/, "deadline"],
  [/budget|price|cost|amount|fee/, "budget"],
  [/host|domain|server/, "hosting"],
  [/done|accept|definition|finish|complete/, "done"],
  [/design|style|look|reference|brand_style|theme|colou?r/, "design"],
  [/content|copy|text|image|photo|asset|footage|input|responsib|provide/, "content"],
  [/feature|function|scope|requirement/, "features"],
  [/purpose|goal|audience|business|about/, "purpose"],
  [/platform|android|ios|device/, "platforms"],
  [/account|login|auth|data/, "accounts"],
  [/publish|store|play/, "publishing"],
  [/deliverable|output/, "deliverables"],
  [/format|usage|file/, "formats"],
  [/revision|round|change/, "revisions"],
  [/length|duration/, "length"],
];
const CATEGORY_SLOT: Record<string, string> = {
  deadline: "deadline",
  budget: "budget",
  feature: "features",
  design: "design",
  content: "content",
  responsibility: "content",
  platform: "platforms",
};

/** Maps a slightly-off slot name from the model ("timeline", "pages_sections") to a real checklist slot. */
function normaliseSlot(raw: string, category: string, valid: Set<string>): string | undefined {
  if (valid.has(raw)) return raw;
  const key = raw.toLowerCase().trim();
  if (!key || key === "none") return undefined;
  if (valid.has(key)) return key;
  for (const [re, slot] of SLOT_SYNONYMS) if (re.test(key) && valid.has(slot)) return slot;
  const bycat = CATEGORY_SLOT[category];
  return bycat && valid.has(bycat) ? bycat : undefined;
}
const CLOSED_SLOTS = new Set(["deadline", "budget", "hosting", "pages", "platforms", "publishing", "length", "format", "formats", "revisions", "done"]);
const SLOT_EVIDENCE: Record<string, RegExp> = {
  design: /\b(?:colou?rs?|fonts?|typography|style|looks?|feel|themes?|dark|light|minimal(?:ist)?|clean|modern|premium|elegant|simple|bold|warm|logo|brand(?:ing)?|design|layout|like|similar|references?|inspired|aesthetic|vibe|photos?|images?|figma|mockups?|black|white|red|blue|green|yellow|pink|purple|orange|gold)\b/i,
  content: /\b(?:photos?|images?|pictures?|pics?|text|content|copy|write|writing|written|logos?|videos?|footage|assets?|materials?|send|provide|share|give|banners?|descriptions?|details|info)\b/i,
};
