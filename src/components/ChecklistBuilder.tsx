"use client";

import { Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CHECKLISTS } from "@/lib/checklist";
import type { SavedChecklist } from "@/lib/mychecklists";
import { ChecklistIn } from "@/lib/schema";
import type { DecisionKind, Priority, Slot, VagueWord } from "@/lib/types";
import { Btn } from "./ui";

const KINDS: [DecisionKind, string][] = [
  ["date", "A date"],
  ["amount", "An amount (₹)"],
  ["number", "A number"],
  ["choice", "One of a few options"],
  ["list", "A list"],
  ["text", "Free text"],
];
const PRIORITIES: [Priority, string][] = [
  ["blocking", "Can't start without it"],
  ["cost", "Changes the price"],
  ["polish", "Nice to know"],
];

interface Row {
  key: string;
  label: string;
  question: string;
  options: string;
  priority: Priority;
  kind: DecisionKind;
  taste: boolean;
}

const rowKey = () => Math.random().toString(36).slice(2, 9);
const toRow = (s: Slot): Row => ({
  key: rowKey(),
  label: s.label,
  question: s.question,
  options: s.options.join(", "),
  priority: s.priority,
  kind: s.kind,
  taste: !!s.taste,
});
const blank = (): Row => ({ key: rowKey(), label: "", question: "", options: "", priority: "blocking", kind: "text", taste: false });

const snake = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(\d)/, "d_$1")
    .slice(0, 30) || "decision";

async function draft(work: string) {
  const res = await fetch("/api/checklist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ work }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't draft a checklist right now.");
  return data as { label: string; slots: Slot[]; vague?: VagueWord[] };
}

/** Make a checklist of decisions for any trade: the AI drafts it, the freelancer edits it. */
export default function ChecklistBuilder({ onSave, onClose }: { onSave: (c: SavedChecklist) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [work, setWork] = useState("");
  const [label, setLabel] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [vague, setVague] = useState<{ phrase: string; row: string; reason: string }[]>([]);
  const [newPhrase, setNewPhrase] = useState("");
  const [newPhraseRow, setNewPhraseRow] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => ref.current?.showModal(), []);

  const load = (l: string, slots: Slot[], words: VagueWord[] = []) => {
    const r = slots.map(toRow);
    const byId = new Map(slots.map((s, i) => [s.id, r[i].key]));
    setLabel(l);
    setRows(r);
    setVague(words.filter((w) => byId.has(w.slot)).map((w) => ({ phrase: w.phrase, row: byId.get(w.slot)!, reason: w.reason })));
    setError(null);
  };

  const runDraft = async () => {
    if (work.trim().length < 3 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const d = await draft(work.trim());
      load(d.label, d.slots, d.vague);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't draft a checklist right now.");
    } finally {
      setLoading(false);
    }
  };

  const set = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const save = () => {
    const ids = new Map<string, string>();
    const used = new Set<string>();
    const filled = rows.filter((r) => r.label.trim() || r.question.trim());
    for (const r of filled) {
      let id = snake(r.label);
      while (used.has(id)) id = `${id.slice(0, 27)}_${used.size}`;
      used.add(id);
      ids.set(r.key, id);
    }
    const candidate = {
      label: label.trim() || work.trim() || "My checklist",
      slots: filled.map((r) => ({
        id: ids.get(r.key)!,
        label: r.label.trim(),
        question: r.question.trim(),
        options: r.options.split(",").map((o) => o.trim()).filter(Boolean).slice(0, 4),
        priority: r.priority,
        kind: r.kind,
        ...(r.taste ? { taste: true } : {}),
      })),
      vague: vague.filter((v) => ids.has(v.row)).map((v) => ({ phrase: v.phrase, slot: ids.get(v.row)!, reason: v.reason || "Sounds like an answer but settles nothing." })),
    };
    const ok = ChecklistIn.safeParse(candidate);
    if (!ok.success) {
      setError(
        filled.length < 2
          ? "Add at least 2 decisions."
          : filled.some((r) => !r.label.trim() || !r.question.trim())
            ? "Every decision needs a name and a question for the client."
            : "Something in the checklist is too long. Keep names under 60 characters and at most 4 options.",
      );
      return;
    }
    onSave({ ...ok.data, id: "custom", key: rowKey(), savedAt: Date.now() });
    ref.current?.close();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto max-h-[min(52rem,calc(100dvh-2rem))] w-[min(46rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-ink-900/40"
      aria-labelledby="builder-title"
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-ink-100 p-5">
          <div>
            <h2 id="builder-title" className="text-lg font-bold">
              Make a checklist for your trade
            </h2>
            <p className="mt-1 text-sm text-ink-600">
              The decisions a client has to settle before you can quote. BriefReady checks every request against them: quotes are verified, anything not said is Missing.
            </p>
          </div>
          <button onClick={() => ref.current?.close()} className="rounded-lg p-1 text-ink-400 hover:bg-ink-50 hover:text-ink-900" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <label htmlFor="work" className="text-sm font-semibold text-ink-800">
            What kind of work do clients message you about?
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <input
              id="work"
              value={work}
              onChange={(e) => setWork(e.target.value.slice(0, 300))}
              onKeyDown={(e) => e.key === "Enter" && void runDraft()}
              placeholder="e.g. Wedding photography, tiffin catering, interior design"
              className="min-w-0 flex-1 rounded-xl border border-ink-200 px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-ink-200"
            />
            <Btn variant="primary" onClick={runDraft} disabled={work.trim().length < 3 || loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {loading ? "Drafting…" : "Draft with AI"}
            </Btn>
          </div>
          <p className="mt-2 text-xs text-ink-500">
            Or start from{" "}
            {(["books", "events"] as const).map((t, i) => (
              <span key={t}>
                {i > 0 && " · "}
                <button className="font-semibold text-ink-700 underline underline-offset-2 hover:text-ink-900" onClick={() => load(`My ${CHECKLISTS[t].label.toLowerCase()}`, CHECKLISTS[t].slots, CHECKLISTS[t].vague)}>
                  {CHECKLISTS[t].label}
                </button>
              </span>
            ))}
            {" · "}
            <button className="font-semibold text-ink-700 underline underline-offset-2 hover:text-ink-900" onClick={() => {
                setLabel(work);
                setRows([blank(), blank()]);
                setVague([]);
              }}
            >
              a blank list
            </button>
          </p>

          {rows.length > 0 && (
            <>
              <label htmlFor="cl-label" className="mt-5 block text-sm font-semibold text-ink-800">
                Checklist name
              </label>
              <input id="cl-label" value={label} onChange={(e) => setLabel(e.target.value.slice(0, 60))} className="mt-1 w-full rounded-xl border border-ink-200 px-3 py-2 text-[15px] font-semibold" />

              <h3 className="mt-5 text-sm font-semibold text-ink-800">Decisions ({rows.length})</h3>
              <ol className="mt-2 space-y-2">
                {rows.map((r, i) => (
                  <li key={r.key} className="rounded-xl bg-ink-50 p-3 ring-1 ring-ink-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-5 text-xs font-bold text-ink-500">{i + 1}</span>
                      <input aria-label={`Decision ${i + 1} name`} placeholder="Name, e.g. Shoot date" value={r.label} onChange={(e) => set(r.key, { label: e.target.value.slice(0, 60) })} className="min-w-0 flex-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-sm font-semibold" />
                      <select aria-label={`Decision ${i + 1}: what settles it`} value={r.kind} onChange={(e) => set(r.key, { kind: e.target.value as DecisionKind })} className="rounded-lg border border-ink-200 bg-white px-1.5 py-1.5 text-xs">
                        {KINDS.map(([k, l]) => (
                          <option key={k} value={k}>
                            Answer: {l}
                          </option>
                        ))}
                      </select>
                      <select aria-label={`Decision ${i + 1}: priority`} value={r.priority} onChange={(e) => set(r.key, { priority: e.target.value as Priority })} className="rounded-lg border border-ink-200 bg-white px-1.5 py-1.5 text-xs">
                        {PRIORITIES.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="rounded-lg p-1.5 text-ink-400 hover:bg-white hover:text-rose-700" aria-label={`Remove decision ${i + 1}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <input aria-label={`Decision ${i + 1}: question for the client`} placeholder="Question for the client" value={r.question} onChange={(e) => set(r.key, { question: e.target.value.slice(0, 300) })} className="mt-2 w-full rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-sm" />
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <input aria-label={`Decision ${i + 1}: answer options`} placeholder="Answer options, separated by commas (optional)" value={r.options} onChange={(e) => set(r.key, { options: e.target.value })} className="min-w-0 flex-1 rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-xs" />
                      <label className="inline-flex items-center gap-1.5 text-xs text-ink-600">
                        <input type="checkbox" checked={r.taste} onChange={(e) => set(r.key, { taste: e.target.checked })} /> Matter of taste
                      </label>
                    </div>
                  </li>
                ))}
              </ol>
              {rows.length < 15 && (
                <Btn className="mt-2" onClick={() => setRows((rs) => [...rs, blank()])}>
                  <Plus className="size-4" /> Add decision
                </Btn>
              )}

              <h3 className="mt-5 text-sm font-semibold text-ink-800">Words that sound like answers but aren&apos;t</h3>
              <p className="text-xs text-ink-500">Flagged as Unclear whenever a client uses them.</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {vague.map((v, i) => (
                  <li key={`${v.phrase}${i}`} className="inline-flex items-center gap-1 rounded-full bg-sun-50 py-0.5 pl-2.5 pr-1 text-xs text-sun-900 ring-1 ring-sun-200">
                    “{v.phrase}” <span className="text-sun-700">→ {rows.find((r) => r.key === v.row)?.label || "?"}</span>
                    <button onClick={() => setVague((vs) => vs.filter((_, j) => j !== i))} className="rounded-full p-0.5 hover:bg-sun-100" aria-label={`Remove “${v.phrase}”`}>
                      <X className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-2">
                <input aria-label="New vague phrase" placeholder="e.g. something timeless" value={newPhrase} onChange={(e) => setNewPhrase(e.target.value.slice(0, 40))} className="min-w-0 flex-1 rounded-lg border border-ink-200 px-2 py-1.5 text-sm" />
                <select aria-label="Decision it belongs to" value={newPhraseRow} onChange={(e) => setNewPhraseRow(e.target.value)} className="rounded-lg border border-ink-200 bg-white px-1.5 py-1.5 text-xs">
                  <option value="">Belongs to…</option>
                  {rows.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label || "(unnamed)"}
                    </option>
                  ))}
                </select>
                <Btn
                  disabled={newPhrase.trim().length < 2 || !newPhraseRow}
                  onClick={() => {
                    setVague((vs) => [...vs, { phrase: newPhrase.trim(), row: newPhraseRow, reason: "" }]);
                    setNewPhrase("");
                  }}
                >
                  <Plus className="size-4" /> Add
                </Btn>
              </div>
            </>
          )}
          {error && (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-ink-100 p-4">
          <Btn onClick={() => ref.current?.close()}>Cancel</Btn>
          <Btn variant="primary" onClick={save} disabled={rows.length === 0}>
            Save and use
          </Btn>
        </div>
      </div>
    </dialog>
  );
}
