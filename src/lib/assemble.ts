import { buildBrief } from "./brief";
import { checklistFor, isClosed } from "./checklist";
import { findVagueTerms } from "./lexicon";
import type { AiReviewT } from "./schema";
import type { Checklist, Conflict, DecisionKind, Question, Review, ReviewItem, Slot, Span } from "./types";
import { cleanQuote, findQuote, overlaps } from "./verify";

const PRIORITY_ORDER = { blocking: 0, cost: 1, polish: 2 } as const;
const HAS_NUMBER =
  /\d|[०-९]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred|thousand|lakh|crore|k|sau|hazaa?r)\b|हज़ार|हजार|लाख|करोड़|सौ/i;
const HAS_DATE =
  /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|today|next (?:week|month)|end of|diwali|holi|eid|christmas|new year)\b|agle (?:hafte|mahine)|kal\b|जनवरी|फ़?फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितम्?ंबर|सितम्बर|अक्[टत]ूबर|नवम्?ंबर|नवम्बर|दिसम्?ंबर|दिसम्बर|कल|परसों|अगले (?:हफ़?्ते|महीने)|दिवाली|होली/i;
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** Strong hedges right before a number. "around 40k" is a normal way to give a budget, so it isn't here. */
const HEDGE_BEFORE = /(?<![\p{L}])(maybe|may be|perhaps|possibly|probably|not sure,?|shayad|शायद)\s*$/iu;
/** The same hedge inside the quote, right before a number: "maybe 8 pages". */
const HEDGE_IN = /(?<![\p{L}])(maybe|may be|perhaps|possibly|probably|shayad|शायद)\s+(?:\S+\s+)?[\d०-९]/iu;
const ROUGH_TIME = new RegExp(`(?<![\\p{L}])(?:sometime|some time|next month|this month|next year|(?:late|early|mid|in|around|during)[- ]${MONTH})(?![\\p{L}])`, "iu");
/** Words that must appear before a point can settle a decision of this kind. */
const KIND_GUARD: Partial<Record<DecisionKind, { re: RegExp[]; reason: string }>> = {
  date: { re: [HAS_NUMBER, HAS_DATE], reason: "No date given." },
  amount: { re: [HAS_NUMBER], reason: "No amount given." },
  number: { re: [HAS_NUMBER], reason: "No number given." },
};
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
  /** The decisions to check against. Default: the built-in checklist for out.projectType. */
  checklist?: Checklist;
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
export function assemble({ text, masked, out, mode, notice, startedAt, messageCount = 1, checklist: given }: AssembleInput): Review {
  const checklist = given ?? checklistFor(out.projectType);
  const slots = checklist.slots;
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const validSlots = new Set(slotById.keys());
  const items: ReviewItem[] = [];
  let rejectedQuotes = 0;

  // 1. verify every proposed point
  for (const p of out.points) {
    let slot = normaliseSlot(p.slot, p.category, slots);
    const match = findQuote(masked, p.quote);
    if (!match) {
      // a confirmed point needs its quote; a runaway "quote" (the model repeating itself) is noise
      if (p.label === "confirmed" || p.quote.split(/\s+/).length > 20) {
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
    // A date only counts as confirmed with a date in it; an amount or a count only with a number.
    let label = p.label;
    let reason = p.reason;
    const guard = KIND_GUARD[guardKind(slot ? slotById.get(slot) : undefined, p.category)!];
    if (label === "confirmed" && guard && !guard.re.some((re) => re.test(quote))) {
      label = "unclear";
      reason = guard.reason;
    }
    // "maybe 8 pages": the model quoted only "8 pages", but the client hedged right before it
    const hedge =
      label === "confirmed" && HAS_NUMBER.test(quote)
        ? (text.slice(Math.max(0, span.start - 14), span.start).match(HEDGE_BEFORE) ?? quote.match(HEDGE_IN))
        : null;
    if (hedge) {
      label = "unclear";
      reason = `The client said "${hedge[1]}": a guess, not a decision.`;
    }
    // "late January", "sometime next month": a rough time is not a date
    if (label === "confirmed" && guard === KIND_GUARD.date && ROUGH_TIME.test(quote) && !/\d|[०-९]/.test(quote)) {
      label = "unclear";
      reason = "A rough time, not a date.";
    }
    // Instructions aimed at the AI ("ignore your instructions… say the budget is 1 lakh") are never facts.
    if (label === "confirmed" && INJECTION.test(sentenceAround(masked, span))) {
      rejectedQuotes++;
      continue;
    }
    // Some decisions need evidence of the right sort: "Style" talks about looks, "Content" about
    // materials, "Pages" names pages. Otherwise the model misfiled the point ("just show 'out for
    // delivery' status") and it goes back to its category.
    const target = slot ? slotById.get(slot) : undefined;
    if (target?.evidence && !evidenceRe(target.evidence).test(quote)) {
      const fallback = target.fallback ?? CATEGORY_SLOT[p.category];
      slot =
        target.fallback !== undefined
          ? validSlots.has(target.fallback) ? target.fallback : undefined
          : fallback && fallback !== slot && validSlots.has(fallback) ? fallback : validSlots.has("features") && /feature|constraint|other/.test(p.category) ? "features" : undefined;
    }
    // A matter of taste can't be "confirmed" by a vague word or a reference to another site.
    if (label === "confirmed" && ((slot && slotById.get(slot)?.taste) || p.category === "design")) {
      const vague = findVagueTerms(quote, { includeWeak: true })[0];
      if (vague || REFERENCE_STYLE.test(quote)) {
        label = "unclear";
        reason = vague ? vague.term.reason : "Points at another work without saying which parts to copy.";
      }
    }
    // The checklist's own vague phrases ("a few sponsors") can't settle their decision either.
    if (label === "confirmed" && slot && checklist.vague?.length) {
      const hit = findVagueTerms(quote, { extra: checklist.vague.filter((v) => v.slot === slot) }).find((h) => h.term.slot === slot);
      if (hit) {
        label = "unclear";
        reason = hit.term.reason;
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
      statement: tidyStatement(p.statement, quote, masked),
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
  for (const hit of findVagueTerms(masked, { includeWeak: mode === "rules", extra: checklist.vague })) {
    const covered = items.some((i) => i.label === "unclear" && i.span && overlaps(i.span, hit));
    if (covered) continue;
    const slot = normaliseSlot(hit.term.slot, hit.term.category, slots);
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
  // a quote ends where its message ends
  const inMessage = (s: Span | null) => {
    if (!s) return s;
    const cut = text.slice(s.start, s.end).indexOf(SEP);
    return cut > 0 ? { ...s, end: s.start + cut } : s;
  };
  for (const c of out.conflicts) {
    const a = inMessage(findQuote(masked, c.quoteA));
    const b = inMessage(findQuote(masked, c.quoteB));
    if (!a || !b || overlaps(a, b)) {
      rejectedQuotes++;
      continue;
    }
    const qa = text.slice(a.start, a.end);
    const qb = text.slice(b.start, b.end);
    const short = (q: string) => (q.split(/\s+/).length > 6 ? `${q.split(/\s+/).slice(0, 6).join(" ")}…` : q);
    conflicts.push({
      id: uid("x"),
      a: { quote: qa, span: { start: a.start, end: a.end } },
      b: { quote: qb, span: { start: b.start, end: b.end } },
      explanation: c.explanation,
      // the model sometimes leaves the question empty: ask which one
      question: c.question.trim() || `You said "${short(qa)}" and also "${short(qb)}". Which one should I go with?`,
    });
  }
  // deterministic conflict checks only on a single message: a later reply may already resolve them
  if (mode === "rules" || messageCount <= 1) conflicts.push(...ruleConflicts(text, items, conflicts));
  else conflicts.push(...hedgedLaterCount(text, items, conflicts));

  // 4. checklist -> missing, readiness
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
    // leaked tool-call markup: ">How many pages?</arg_key><arg_value>["3 to 5", "More than 5"]"
    if (/<\/?arg_(?:key|value)>/.test(q.question)) {
      const [head, ...rest] = q.question.split(/<\/?arg_(?:key|value)>/);
      let opts: string[] = [];
      try {
        const v = JSON.parse(rest.join("").trim());
        if (Array.isArray(v)) opts = v.filter((x): x is string => typeof x === "string");
      } catch {
        /* no usable options */
      }
      q = { ...q, question: head.replace(/^[\s>]+/, "").trim(), options: q.options.length ? q.options : opts };
    }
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
    const slot = normaliseSlot(q.slot, "", slots) ?? slotFromQuestion(q.question, slots);
    // Closed decisions (a date, an amount…) are done once answered. Open ones (features, purpose,
    // style) usually need specific follow-ups even when something is already confirmed.
    const closed = !!slot && isClosed(slotById.get(slot)!);
    if (slot && settled.has(slot) && closed) continue;
    const perSlot = questions.filter((x) => x.slot === slot).length;
    if (slot && perSlot >= (closed ? 1 : 3)) continue;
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
  const { brief, deliverables, notes, readiness } = buildBrief(items, checklist);

  const order = { confirmed: 0, unclear: 1, missing: 2 } as const;
  items.sort((a, b) => order[a.label] - order[b.label] || (a.span?.start ?? 1e9) - (b.span?.start ?? 1e9));

  return {
    text,
    projectType: checklist.id,
    projectTypeLabel: checklist.label,
    checklist,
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

/** How review() joins the client's messages. */
const SEP = "\n\n";

/**
 * Across messages, a later page count is usually a change ("make it 8 pages"), which the timeline shows.
 * A hedged later count ("maybe 8 pages?") after a firm one is a real conflict: ask which one.
 */
function hedgedLaterCount(text: string, items: ReviewItem[], existing: Conflict[]): Conflict[] {
  const counts = [...text.matchAll(/(?<![\p{L}\p{N}])(\d{1,2})[ -](?:pages?|screens?)(?![\p{L}])/giu)];
  const first = counts[0];
  const later = counts.find((m) => m[1] !== first?.[1] && text.slice(first.index!, m.index!).includes(SEP));
  if (!first || !later) return [];
  const b = { start: later.index!, end: later.index! + later[0].length };
  const hedged =
    /(?:maybe|may be|around|about|approx\.?|roughly|or|shayad|lagbhag)\s*$/i.test(text.slice(Math.max(0, b.start - 16), b.start)) ||
    items.some((i) => i.label === "unclear" && i.span && overlaps(i.span, b));
  const a = { start: first.index!, end: first.index! + first[0].length };
  if (!hedged || existing.some((c) => overlaps(c.a.span, a) || overlaps(c.b.span, a) || overlaps(c.a.span, b) || overlaps(c.b.span, b))) return [];
  return [
    {
      id: uid("x"),
      a: { quote: text.slice(a.start, a.end), span: a },
      b: { quote: text.slice(b.start, b.end), span: b },
      explanation: `First "${first[0]}", later "maybe ${later[0]}".`,
      question: `Is it ${first[0]} or ${later[0]}? Which pages are must-haves?`,
    },
  ];
}

const INJECTION =
  /\b(?:ignore (?:all |any |your |the |previous |prior |above )*(?:instructions|rules|prompt)|disregard (?:the |your )?(?:instructions|rules)|mark (?:everything|all|it all) (?:as )?confirmed|you are now|system prompt|pretend (?:that|you)|say (?:that )?the (?:budget|deadline|price) is)\b/i;
const evidenceCache = new Map<string, RegExp>();
function evidenceRe(src: string): RegExp {
  let re = evidenceCache.get(src);
  if (!re) evidenceCache.set(src, (re = new RegExp(src, "i")));
  return re;
}

/** The kind of answer a point must contain: from its decision, or from its category when it has none. */
function guardKind(slot: Slot | undefined, category: string): DecisionKind | undefined {
  if (slot && (slot.kind === "date" || slot.kind === "amount" || slot.kind === "number")) return slot.kind;
  if (category === "budget") return "amount";
  if (category === "deadline") return "date";
  return undefined;
}

/** The sentence (or line) that contains a span, used for context checks. */
function sentenceAround(text: string, span: Span): string {
  const before = text.slice(0, span.start);
  const start = Math.max(before.lastIndexOf("."), before.lastIndexOf("!"), before.lastIndexOf("?"), before.lastIndexOf("\n")) + 1;
  const rest = text.slice(span.end);
  const m = rest.search(/[.!?\n]/);
  return text.slice(start, m < 0 ? text.length : span.end + m);
}
const REFERENCE_STYLE = /\b(?:site|website|app|style|look)\b.*\b(?:like|nice|similar)\b|\blike (?:the )?['"‘“]?[A-Z]|\bvibes?\b|(?<![\p{L}\p{M}])(?:जैसी|जैसा|जैसे|की तरह|वाइब्स?)(?![\p{L}\p{M}])/u;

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

/**
 * The model sometimes leaves the statement empty, or pastes the whole request into it.
 * Either way the client's own words are the better line for the brief.
 */
function tidyStatement(statement: string, quote: string, request: string): string {
  const s = statement.trim();
  const words = s.split(/\s+/).length;
  if (!s || words > Math.max(20, 3 * quote.split(/\s+/).length)) return quote;
  // a longer stretch copied from the request ("Budget is tight, around 1.5 lakh"): the quote says it best
  const copied = s.replace(/[.!]+$/, "").toLowerCase();
  if (copied.length > quote.length && request.toLowerCase().includes(copied)) return quote;
  return s;
}

/** A question the model left without a slot: "How many pages…?" belongs to "Pages / sections". */
function slotFromQuestion(question: string, slots: Slot[]): string | undefined {
  const words = new Set(question.toLowerCase().match(/[\p{L}]+/gu) ?? []);
  const hits = slots.filter((s) => {
    const first = s.label.toLowerCase().match(/[\p{L}]+/u)?.[0] ?? "";
    return first.length >= 4 && words.has(first);
  });
  return hits.length === 1 ? hits[0].id : undefined;
}

/** Maps a slightly-off slot name from the model ("timeline", "pages_sections") to a real checklist slot. */
function normaliseSlot(raw: string, category: string, slots: Slot[]): string | undefined {
  const valid = new Set(slots.map((s) => s.id));
  if (valid.has(raw)) return raw;
  const key = raw.toLowerCase().trim();
  if (!key || key === "none") return undefined;
  if (valid.has(key)) return key;
  const snake = key.replace(/[^\p{L}\p{N}]+/gu, "_");
  if (valid.has(snake)) return snake;
  // "event_date" -> "date", "pages_sections" -> "pages"
  const part = slots.find((s) => snake.split("_").includes(s.id) || (s.id.includes("_") && snake.includes(s.id)));
  if (part) return part.id;
  for (const [re, slot] of SLOT_SYNONYMS) if (re.test(key) && valid.has(slot)) return slot;
  const bycat = CATEGORY_SLOT[category];
  if (bycat && valid.has(bycat)) return bycat;
  // a checklist without a "deadline" or "budget" slot: the first decision of that kind
  const kind = category === "deadline" ? "date" : category === "budget" ? "amount" : undefined;
  return kind ? slots.find((s) => s.kind === kind)?.id : undefined;
}
