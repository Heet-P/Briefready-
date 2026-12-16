"use client";

import { ListChecks } from "lucide-react";
import { CHECKLISTS } from "@/lib/checklist";
import { PICKABLE, choiceOf, fromChoice, type SavedChecklist } from "@/lib/mychecklists";
import type { Checklist } from "@/lib/types";

/** Which list of decisions to check the request against. A native select: works with keyboards and phones. */
export default function ChecklistPicker({
  value,
  saved,
  onChange,
  onNew,
  auto = true,
  compact,
  disabled,
  id = "checklist",
}: {
  disabled?: boolean;
  value?: Checklist;
  saved: SavedChecklist[];
  onChange: (cl: Checklist | undefined) => void;
  onNew: () => void;
  auto?: boolean;
  compact?: boolean;
  id?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${compact ? "text-[11px]" : "text-sm"}`}>
      <ListChecks aria-hidden className={compact ? "size-3.5 text-ink-500" : "size-4 text-ink-500"} />
      <label htmlFor={id} className={compact ? "sr-only" : "font-semibold text-ink-700"}>
        Checklist
      </label>
      <select
        id={id}
        value={choiceOf(value)}
        disabled={disabled}
        title={disabled ? "The brief is agreed; the checklist can't change now." : "Which decisions to check this request against"}
        onChange={(e) => (e.target.value === "new" ? onNew() : onChange(fromChoice(e.target.value, saved)))}
        className={`max-w-[14rem] truncate rounded-lg border border-ink-200 bg-white font-semibold text-ink-800 hover:bg-ink-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-ink-900 ${
          compact ? "px-1.5 py-0.5" : "px-2 py-1.5"
        }`}
      >
        {auto && <option value="auto">Pick from the message</option>}
        <optgroup label="Built in">
          {PICKABLE.map((t) => (
            <option key={t} value={t}>
              {CHECKLISTS[t].label}
            </option>
          ))}
        </optgroup>
        {saved.length > 0 && (
          <optgroup label="My checklists">
            {saved.map((c) => (
              <option key={c.key} value={`c:${c.key}`}>
                {c.label}
              </option>
            ))}
          </optgroup>
        )}
        <option value="new">＋ Make one for my trade…</option>
      </select>
    </span>
  );
}
