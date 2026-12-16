"use client";

import { BookOpen, Check, CheckCircle2, CircleDashed, Copy, Globe, HelpCircle, Link2, Loader2, Lock, Plus, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useMemo, useState } from "react";
import { buildBrief } from "@/lib/brief";
import { checklistOf } from "@/lib/checklist";
import { bookBlueprint, briefToText } from "@/lib/format";
import type { LikeXResult } from "@/lib/likex";
import { looksLikeReference, readiness, type Project } from "@/lib/project";
import type { SavedChecklist } from "@/lib/mychecklists";
import type { Checklist, Label, ReviewItem } from "@/lib/types";
import ChecklistPicker from "./ChecklistPicker";
import { dayLabel } from "@/lib/chatimport";
import type { TimelineEntry } from "@/lib/chatproject";
import { SINGLE } from "@/lib/brief";
import { Btn, Chip, KIND } from "./ui";

export interface BriefPanelProps {
  project: Project;
  myChecklists: SavedChecklist[];
  onChecklist: (c: Checklist | undefined) => void;
  onNewChecklist: () => void;
  selected: string | null;
  onSelect: (id: string) => void;
  justSettled: string[];
  onEditField: (slot: string, value: string) => void;
  onAddNote: (text: string) => void;
  onHideDeliverable: (text: string) => void;
  onRelabel: (id: string, label: Label, note?: string) => void;
  onRemoveItem: (id: string) => void;
  onAddQuestion: (text: string, options: string[]) => void;
  onAgree: () => void;
  onReopen: () => void;
  /** send the brief through the answer link for the client to approve */
  onAskApproval: () => void;
  onCopy: (text: string, what: string) => void;
}

export function useBriefView(project: Project) {
  return useMemo(() => {
    if (!project.review) return null;
    const b = buildBrief(project.items, checklistOf(project.review));
    const fields = b.brief.map((f) => {
      const edit = project.briefEdits[f.slot];
      const display = edit !== undefined ? edit.trim() || null : f.value;
      const userEdited = edit !== undefined && edit.trim() !== (f.value ?? "");
      return { ...f, display, addedByUser: f.addedByUser || (userEdited && !!edit.trim()) };
    });
    const deliverables = b.deliverables.filter((d) => !project.hidden.includes(d.text));
    const notes = [...b.notes, ...project.userNotes.map((t) => ({ text: t, addedByUser: true, quote: undefined }))];
    const exportText = (markdown: boolean) =>
      briefToText(
        {
          projectLabel: project.review!.projectTypeLabel,
          fields,
          deliverables: deliverables.map((d) => d.text),
          notes,
          questions: project.questions,
          conflicts: project.conflicts,
        },
        markdown,
      );
    const blueprint = () =>
      bookBlueprint({
        projectLabel: project.review!.projectTypeLabel,
        title: project.title,
        date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
        fields,
        deliverables: deliverables.map((d) => d.text),
        notes,
        questions: project.questions,
        conflicts: project.conflicts,
      });
    return { fields, deliverables, notes, exportText, blueprint };
  }, [project]);
}

export default function BriefPanel(props: BriefPanelProps) {
  const { project } = props;
  const [tab, setTab] = useState<"brief" | "points">("brief");
  const [note, setNote] = useState("");
  const [likex, setLikex] = useState<Record<string, { loading?: boolean; error?: string; result?: LikeXResult }>>({});
  const [promote, setPromote] = useState<{ id: string; note: string } | null>(null);
  const view = useBriefView(project);
  const r = readiness(project);
  if (!project.review || !view) return null;
  const slots = checklistOf(project.review).slots;
  const agreed = !!project.agreedAt;

  const unclearBySlot = (slot: string) => project.items.find((i) => i.label === "unclear" && i.slot === slot);
  const fieldSlots = new Set(slots.map((s) => s.id));
  const looseUnclear = project.items.filter((i) => i.label === "unclear" && (!i.slot || !fieldSlots.has(i.slot) || unclearBySlot(i.slot) !== i));

  const isBook = checklistOf(project.review).id === "books";

  /** "Like X": decode a reference site, or look the book up on Open Library. */
  const reference = (it: ReviewItem) => {
    const lx = likex[it.id];
    return (
      <>
        {looksLikeReference(it.quote) && !lx?.result && (
          <button
            onClick={() => decode(it)}
            disabled={lx?.loading}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-xs font-semibold ring-1 ring-ink-200 hover:bg-ink-50"
          >
            {lx?.loading ? <Loader2 className="size-3.5 animate-spin" /> : isBook ? <BookOpen className="size-3.5" /> : <Globe className="size-3.5" />}
            {lx?.loading ? (isBook ? "Looking it up on Open Library…" : "Reading the site…") : isBook ? "Look up this book" : "Decode this reference"}
          </button>
        )}
        {lx?.error && <p className="mt-1 text-[11px] text-rose-700">{lx.error}</p>}
        {lx?.result && (
          <div className="mt-2 rounded-lg bg-white p-2.5 ring-1 ring-ink-200">
            <p className="text-[11px] font-semibold text-ink-500">
              Suggestion from{" "}
              <a href={lx.result.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink-900">
                {new URL(lx.result.url).hostname.replace(/^www\./, "")}
              </a>
            </p>
            <p className="mt-0.5 text-xs text-ink-700">{lx.result.summary}</p>
            <p className="mt-1.5 text-sm font-medium">{lx.result.question}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {lx.result.options.map((o, j) => (
                <span key={j} className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px]">
                  ({"abcd"[j]}) {o}
                </span>
              ))}
            </div>
            <Btn variant="soft" className="mt-2 !px-2 !py-1 text-xs" onClick={() => props.onAddQuestion(lx.result!.question, lx.result!.options)}>
              <Plus className="size-3.5" /> Add to questions
            </Btn>
          </div>
        )}
      </>
    );
  };

  const decode = async (it: ReviewItem) => {
    setLikex((s) => ({ ...s, [it.id]: { loading: true } }));
    try {
      const res = await fetch("/api/likex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: it.quote, context: project.review?.text.slice(0, 600), kind: isBook ? "book" : "site" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't read that site.");
      setLikex((s) => ({ ...s, [it.id]: { result: data } }));
    } catch (e) {
      setLikex((s) => ({ ...s, [it.id]: { error: e instanceof Error ? e.message : "Couldn't read that site." } }));
    }
  };

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-ink-200">
      {/* progress */}
      <div className="border-b border-ink-100 px-4 pb-3 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-ink-100 p-0.5 text-xs font-semibold" role="tablist">
            {(["brief", "points"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-md px-2.5 py-1 ${tab === t ? "bg-white text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900"}`}
              >
                {t === "brief" ? "Brief" : `All points (${project.items.length})`}
              </button>
            ))}
          </div>
          <ChecklistPicker
            compact
            auto={false}
            id="project-checklist"
            value={project.checklist ?? checklistOf(project.review)}
            saved={props.myChecklists}
            disabled={agreed}
            onChange={props.onChecklist}
            onNew={props.onNewChecklist}
          />
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-extrabold tracking-tight">
              {r.settled}
              <span className="text-ink-400"> / {r.total}</span>
              <span className="ml-2 text-sm font-semibold text-ink-600">decisions confirmed</span>
            </p>
            <p className={`mt-0.5 text-sm font-semibold ${r.ready ? "text-mint-700" : "text-ink-600"}`}>
              {project.approvedBy
                ? `Approved by the client on ${new Date(project.approvedBy.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · Scope Shield is on`
                : agreed
                  ? "Agreed with the client · Scope Shield is on" : r.ready ? "Ready to quote · next: send it to the client to confirm" : `Still open: ${r.blockingOpen.slice(0, 3).join(", ")}${r.blockingOpen.length > 3 ? "…" : ""}`}
            </p>
          </div>
          {r.ready && !agreed && <CheckCircle2 className="size-8 text-mint-600" aria-hidden />}
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {slots.map((s) => {
            const done = view.fields.find((f) => f.slot === s.id)?.display;
            const unc = unclearBySlot(s.id);
            return (
              <span
                key={s.id}
                title={s.label}
                className={`h-2 flex-1 rounded-full ${done ? "bg-mint-600" : unc ? "bg-sun-300" : "bg-ink-100 ring-1 ring-inset ring-ink-200"} ${
                  props.justSettled.includes(s.label) ? "animate-pulse" : ""
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {tab === "brief" ? (
          <>
            {project.review.notice && (
              <p className="mb-3 rounded-lg bg-sun-50 px-3 py-2 text-xs text-sun-900 ring-1 ring-sun-200">{project.review.notice}</p>
            )}

            {project.conflicts.length > 0 && (
              <div className="mb-4 space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wide text-berry-700">Needs a decision</h3>
                {project.conflicts.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => props.onSelect(c.id)}
                    className={`w-full rounded-xl bg-berry-50 p-3 text-left ring-1 ring-berry-200 transition hover:ring-berry-600 ${props.selected === c.id ? "ring-2 ring-berry-600" : ""}`}
                  >
                    <div className="flex items-start gap-2">
                      <Chip kind="conflict" small />
                      <span className="text-sm font-semibold">
                        &ldquo;{c.a.quote}&rdquo; vs &ldquo;{c.b.quote}&rdquo;
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-700">{c.explanation}</p>
                  </button>
                ))}
              </div>
            )}

            <h3 className="text-[11px] font-bold uppercase tracking-wide text-ink-500">The brief</h3>
            <div className="mb-2 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-700">
              <b>What is this?</b> The brief is the scope you&apos;ll quote and build from. A green tick means the client actually said it (their words are shown underneath).{" "}
              <span className="italic text-rose-600">To be confirmed</span> means it&apos;s still open, so ask before you guess. You can type in any field to add what you agreed on a call.
            </div>
            <ul className="divide-y divide-ink-100">
              {view.fields.map((f) => {
                const unc = unclearBySlot(f.slot);
                const confirmedItem = project.items.find((i) => i.label === "confirmed" && i.slot === f.slot);
                const Icon = f.display ? CheckCircle2 : unc ? HelpCircle : CircleDashed;
                return (
                  <li key={f.slot} className={`py-2 ${props.justSettled.includes(f.label) ? "just-settled rounded-lg" : ""}`}>
                    <div className="grid grid-cols-[1.25rem_7rem_1fr] items-start gap-2">
                      <Icon aria-hidden className={`mt-1.5 size-4 ${f.display ? "text-mint-600" : unc ? "text-sun-600" : "text-ink-300"}`} strokeWidth={2.4} />
                      <label htmlFor={`f-${f.slot}`} className="pt-1.5 text-xs font-medium text-ink-600">
                        {f.label}
                      </label>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <input
                            id={`f-${f.slot}`}
                            value={project.briefEdits[f.slot] ?? f.value ?? ""}
                            onChange={(e) => props.onEditField(f.slot, e.target.value)}
                            placeholder="To be confirmed"
                            disabled={agreed}
                            className={`w-full min-w-0 rounded-md border border-transparent px-1.5 py-1 text-sm outline-none hover:border-ink-200 focus:border-ink-400 disabled:bg-transparent ${
                              f.display ? "font-medium text-ink-900" : "italic placeholder:text-rose-600"
                            }`}
                          />
                          {f.addedByUser && f.display && (
                            <span className="shrink-0 rounded-full bg-ink-900 px-1.5 py-0.5 text-[9px] font-bold text-white">ADDED BY YOU</span>
                          )}
                        </div>
                        {confirmedItem && project.briefEdits[f.slot] === undefined && (
                          <button onClick={() => props.onSelect(confirmedItem.id)} className="px-1.5 text-left text-[11px] text-ink-500 hover:text-ink-900">
                            client: <span className="font-mono">&ldquo;{f.quotes.join("”, “")}&rdquo;</span>
                          </button>
                        )}
                        <History
                          entries={(project.timeline ?? []).filter((h) => h.slot === f.slot)}
                          label={f.label}
                          single={SINGLE.has(checklistOf(project.review!).slots.find((s) => s.id === f.slot)?.kind ?? "")}
                        />
                        {!f.display && unc && (
                          <button onClick={() => props.onSelect(unc.id)} className="block px-1.5 text-left text-[11px] text-sun-900 hover:underline">
                            Client said &ldquo;{unc.quote ?? unc.statement}&rdquo;. {unc.reason}
                          </button>
                        )}
                        {!f.display && unc && !agreed && <div className="px-1.5">{reference(unc)}</div>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {looseUnclear.length > 0 && (
              <div className="mt-4">
                <h3 className="text-[11px] font-bold uppercase tracking-wide text-ink-500">Vague wording</h3>
                <ul className="mt-1.5 space-y-2">
                  {looseUnclear.map((it) => {
                    return (
                      <li key={it.id} className={`rounded-xl bg-sun-50/60 p-2.5 ring-1 ring-sun-200 ${props.selected === it.id ? "ring-2 ring-sun-600" : ""}`}>
                        <button onClick={() => props.onSelect(it.id)} className="w-full text-left">
                          <span className="text-sm font-semibold">&ldquo;{it.quote ?? it.statement}&rdquo;</span>
                          {it.reason && <span className="ml-1 text-xs text-ink-600">{it.reason}</span>}
                        </button>
                        {it.readings?.length === 2 && (
                          <p className="mt-1 text-[11px] text-ink-600">
                            Could mean <b>{it.readings[0]}</b> or <b>{it.readings[1]}</b>.
                          </p>
                        )}
                        {reference(it)}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-4">
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-ink-500">Deliverables</h3>
              {view.deliverables.length ? (
                <ul className="mt-1.5 space-y-1">
                  {view.deliverables.map((d) => (
                    <li key={d.text} className="group flex items-center gap-2 text-sm">
                      <span aria-hidden className="size-3.5 rounded border-2 border-ink-300" />
                      <span className="flex-1">{d.text}</span>
                      {!agreed && (
                        <button
                          onClick={() => props.onHideDeliverable(d.text)}
                          className="text-ink-300 opacity-0 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                          aria-label={`Remove ${d.text}`}
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm italic text-rose-600">To be confirmed</p>
              )}
            </div>

            <div className="mt-4">
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-ink-500">Notes</h3>
              <ul className="mt-1.5 space-y-1">
                {view.notes.map((n, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="flex-1">{n.text}</span>
                    {n.addedByUser && <span className="shrink-0 rounded-full bg-ink-900 px-1.5 py-0.5 text-[9px] font-bold text-white">ADDED BY YOU</span>}
                  </li>
                ))}
              </ul>
              {!agreed && (
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (note.trim()) props.onAddNote(note.trim());
                    setNote("");
                  }}
                >
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder='e.g. "Budget discussed on call: ₹25k"'
                    className="min-w-0 flex-1 rounded-lg border border-ink-200 px-2 py-1 text-sm outline-none focus:border-ink-400"
                  />
                  <button className="rounded-lg bg-ink-100 px-2 text-ink-700 hover:bg-ink-200" aria-label="Add note">
                    <Plus className="size-4" />
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <ul className="space-y-2">
            {project.items.map((it) => (
              <li
                key={it.id}
                className={`rounded-xl p-2.5 ring-1 ring-ink-200 ${props.selected === it.id ? `ring-2 ${KIND[it.label].ring}` : ""}`}
              >
                <div className="flex items-start gap-2">
                  <Chip kind={it.label} small />
                  <button onClick={() => it.span && props.onSelect(it.id)} className="min-w-0 flex-1 text-left text-sm font-medium">
                    {it.statement}
                  </button>
                  <select
                    value={it.label}
                    onChange={(e) => {
                      const l = e.target.value as Label;
                      if (l === "confirmed") setPromote({ id: it.id, note: "" });
                      else props.onRelabel(it.id, l);
                    }}
                    aria-label="Change label"
                    className="rounded-md border border-ink-200 bg-white px-1 py-0.5 text-[11px]"
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="unclear">Unclear</option>
                    <option value="missing">Missing</option>
                  </select>
                  <button onClick={() => props.onRemoveItem(it.id)} className="text-ink-300 hover:text-rose-600" aria-label="Remove point">
                    <X className="size-4" />
                  </button>
                </div>
                {it.quote && <p className="mt-1 font-mono text-[12px] text-ink-500">&ldquo;{it.quote}&rdquo;</p>}
                {it.needsReview && <p className="mt-1 text-[11px] font-semibold text-sun-900">Quote not found in the messages. Check this one yourself.</p>}
                {it.reason && <p className="mt-0.5 text-xs text-ink-600">{it.reason}</p>}
                {it.source === "user" && <p className="mt-0.5 text-[10px] font-bold text-ink-900">ADDED BY YOU</p>}
                {promote?.id === it.id && (
                  <div className="mt-2 flex gap-1.5 rounded-lg bg-ink-50 p-2">
                    <input
                      autoFocus
                      value={promote.note}
                      onChange={(e) => setPromote({ id: it.id, note: e.target.value })}
                      placeholder='Where was this confirmed? e.g. "on call"'
                      className="min-w-0 flex-1 rounded-md border border-ink-200 px-2 py-1 text-xs outline-none"
                    />
                    <Btn variant="dark" className="!px-2 !py-1 text-xs" onClick={() => (props.onRelabel(it.id, "confirmed", promote.note || "confirmed by you"), setPromote(null))}>
                      <Check className="size-3.5" /> Confirm
                    </Btn>
                    <button onClick={() => setPromote(null)} className="px-1 text-xs text-ink-500">
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* footer actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 px-4 py-3">
        <Btn onClick={() => props.onCopy(view.exportText(false), "Brief")}>
          <Copy className="size-4" /> Copy brief
        </Btn>
        <Btn onClick={() => props.onCopy(view.exportText(true), "Markdown brief")}>Markdown</Btn>
        {isBook && (
          <Btn
            title="A Markdown book plan with a chapter scaffold, for manuscript tools like Inkloom"
            onClick={() => {
              const url = URL.createObjectURL(new Blob([view.blueprint()], { type: "text/markdown;charset=utf-8" }));
              const a = Object.assign(document.createElement("a"), { href: url, download: `${project.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "book"}-blueprint.md` });
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            <BookOpen className="size-4" /> Book blueprint
          </Btn>
        )}
        <div className="flex-1" />
        {agreed ? (
          <Btn onClick={props.onReopen} title="Unlock the brief to keep editing">
            <RotateCcw className="size-4" /> Reopen
          </Btn>
        ) : (
          <>
            <Btn
              variant={r.ready ? "whatsapp" : "ghost"}
              onClick={props.onAskApproval}
              title="The client checks each line in their language and approves it, or marks what to change. Open decisions are listed under 'Still to decide'."
            >
              <Link2 className="size-4" /> Ask client to approve
            </Btn>
            <Btn onClick={props.onAgree} title="Lock this brief; later messages get checked by Scope Shield">
              {r.ready ? <ShieldCheck className="size-4" /> : <Lock className="size-4" />} Mark as agreed
            </Btn>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * What a decision was over time. One value (a budget): "15k 1 Dec → 20k 8 Dec", and the brief uses the latest.
 * A list (features): what was added on each day.
 */
function History({ entries, label, single }: { entries: TimelineEntry[]; label: string; single: boolean }) {
  if (!entries.length) return null;
  const cut = (v: string) => (v.length > 48 ? `${v.slice(0, 46)}…` : v);
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 px-1.5 text-[11px] text-ink-500" aria-label={`${label}: history`}>
      {single && entries.length > 1 && <span className="rounded-full bg-sun-200 px-1.5 py-px text-[10px] font-bold text-sun-900">Changed</span>}
      {!single && entries.length > 1 && <span className="rounded-full bg-ink-100 px-1.5 py-px text-[10px] font-bold text-ink-700">Added over time</span>}
      {entries.map((h, i) => (
        <span key={i} className="inline-flex items-center gap-1" title={`“${h.quote}”`}>
          {i > 0 && <span aria-hidden>{single ? "→" : "+"}</span>}
          <span className={!single || i === entries.length - 1 ? "font-semibold text-ink-800" : "text-ink-500 line-through decoration-ink-300"}>{cut(h.value)}</span>
          <span className="text-ink-400">{dayLabel(h.at)}</span>
        </span>
      ))}
    </p>
  );
}
