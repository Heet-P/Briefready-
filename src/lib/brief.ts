import { slotsFor } from "./checklist";
import type { BriefField, ProjectType, ReviewItem } from "./types";

export function stripPrefix(s: string): string {
  return s.replace(/^(Deliverable|Feature|Platform|Page|Deadline|Budget):\s*/i, "");
}

/**
 * Builds the brief from CONFIRMED items only. Used on the server and again in the
 * browser whenever the user relabels something, so the rule always holds.
 */
export function buildBrief(items: ReviewItem[], type: ProjectType) {
  const slots = slotsFor(type);
  const confirmed = items.filter((i) => i.label === "confirmed");
  const brief: BriefField[] = slots.map((s) => {
    const hits = confirmed.filter((i) => i.slot === s.id);
    return {
      slot: s.id,
      label: s.label,
      value: hits.length ? hits.map((h) => stripPrefix(h.statement)).join("; ") : null,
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
