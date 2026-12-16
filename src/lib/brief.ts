import { checklistFor } from "./checklist";
import type { BriefField, Checklist, ProjectType, ReviewItem } from "./types";

export function stripPrefix(s: string): string {
  return s.replace(/^(Deliverable|Feature|Platform|Page|Deadline|Budget|Genre|Length|Guests|Date|Event|Registration|Sponsors|Food|Venue|Byline):\s*/i, "").replace(/[\s.;,]+$/, "");
}

/**
 * Builds the brief from CONFIRMED items only. Used on the server and again in the
 * browser whenever the user relabels something, so the rule always holds.
 */
/** One line per fact: drop points whose quote overlaps a longer one, and repeated statements. */
function distinct(hits: ReviewItem[]): ReviewItem[] {
  const sorted = [...hits].sort((a, b) => (b.span ? b.span.end - b.span.start : 0) - (a.span ? a.span.end - a.span.start : 0));
  const kept: ReviewItem[] = [];
  const seen = new Set<string>();
  for (const h of sorted) {
    const key = stripPrefix(h.statement).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (seen.has(key)) continue;
    if (h.span && kept.some((k) => k.span && k.span.start < h.span!.end && h.span!.start < k.span.end)) continue;
    seen.add(key);
    kept.push(h);
  }
  return kept.sort((a, b) => (a.span?.start ?? 1e9) - (b.span?.start ?? 1e9));
}

/** Decisions with one value: a later answer replaces an earlier one. */
export const SINGLE = new Set(["date", "amount", "number", "choice"]);

export function buildBrief(items: ReviewItem[], checklist: Checklist | ProjectType) {
  const slots = (typeof checklist === "string" ? checklistFor(checklist) : checklist).slots;
  const confirmed = items.filter((i) => i.label === "confirmed");
  const brief: BriefField[] = slots.map((s) => {
    let hits = distinct(confirmed.filter((i) => i.slot === s.id));
    // A single-value decision (a date, an amount, a number, one choice): the latest statement wins.
    // Messages are in time order, so the latest is the one furthest into the text. The history is kept in the timeline.
    if (hits.length > 1 && SINGLE.has(s.kind)) hits = [hits.reduce((a, b) => ((b.span?.start ?? -1) >= (a.span?.start ?? -1) ? b : a))];
    return {
      slot: s.id,
      label: s.label,
      value: hits.length ? hits.map((h) => stripPrefix(h.statement) || h.quote || "").filter(Boolean).join("; ") || null : null,
      quotes: hits.map((h) => h.quote).filter((q): q is string => !!q),
      addedByUser: hits.some((h) => h.source === "user") || undefined,
    };
  });
  const deliverables = confirmed
    .filter((i) => i.category === "deliverable" || i.category === "feature")
    .map((i) => ({ text: stripPrefix(i.statement), quote: i.quote }));
  const notes = confirmed
    .filter((i) => !i.slot && i.category !== "deliverable" && i.category !== "feature")
    .map((i) => ({ text: stripPrefix(i.statement), addedByUser: i.source === "user", quote: i.quote }));
  const settled = new Set(confirmed.filter((i) => i.slot).map((i) => i.slot!));
  return {
    brief,
    deliverables,
    notes,
    readiness: { settled: slots.filter((s) => settled.has(s.id)).length, total: slots.length },
  };
}
