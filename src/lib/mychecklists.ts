import { CHECKLISTS } from "./checklist";
import type { BuiltinType, Checklist } from "./types";

/** A checklist the freelancer made for their own trade, kept in this browser. */
export interface SavedChecklist extends Checklist {
  key: string;
  savedAt: number;
}

const STORE = "briefready:checklists:v1";

export const PICKABLE: BuiltinType[] = ["website", "mobile_app", "branding_design", "video", "books", "events", "other"];

export function loadChecklists(): SavedChecklist[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(raw) ? raw.filter((c) => c && typeof c.key === "string" && Array.isArray(c.slots)) : [];
  } catch {
    return [];
  }
}

export function saveChecklists(list: SavedChecklist[]) {
  try {
    localStorage.setItem(STORE, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the checklist still works for this session */
  }
}

/** Value used by the picker: "auto", a built-in type, or "c:<key>". */
export function choiceOf(cl?: Checklist): string {
  if (!cl) return "auto";
  return cl.id === "custom" ? `c:${(cl as SavedChecklist).key ?? ""}` : cl.id;
}

export function fromChoice(value: string, saved: SavedChecklist[]): Checklist | undefined {
  if (value.startsWith("c:")) return saved.find((c) => c.key === value.slice(2));
  return (PICKABLE as string[]).includes(value) ? CHECKLISTS[value as BuiltinType] : undefined;
}

/** What /api/review needs to use this checklist. */
export function checklistBody(cl?: Checklist): { type?: string; checklist?: Omit<Checklist, "id"> } {
  if (!cl) return {};
  if (cl.id !== "custom") return { type: cl.id };
  const { label, slots, vague } = cl;
  return { checklist: { label, slots, vague } };
}
