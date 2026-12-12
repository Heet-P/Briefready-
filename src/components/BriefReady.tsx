"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildBrief } from "@/lib/brief";
import { briefToText, questionsForEmail, questionsForWhatsApp } from "@/lib/format";
import { SAMPLES } from "@/lib/samples";
import type { Conflict, Label, Question, Review, ReviewItem } from "@/lib/types";

const STORE_KEY = "briefready:v1";
const MAX_INPUT = 8000;

interface Saved {
  text: string;
  review: Review | null;
  items: ReviewItem[];
  questions: Question[];
  conflicts: Conflict[];
  briefEdits: Record<string, string>;
  userNotes: string[];
  hidden: string[];
}

const LABEL_META: Record<Label | "conflict", { tag: string; icon: string; chip: string; mark: string; ring: string }> = {
  confirmed: { tag: "CONFIRMED", icon: "✓", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200", mark: "bg-emerald-100 border-b-2 border-emerald-600", ring: "ring-emerald-500" },
  unclear: { tag: "UNCLEAR", icon: "?", chip: "bg-amber-50 text-amber-800 ring-amber-200", mark: "bg-amber-100 border-b-2 border-amber-600", ring: "ring-amber-500" },
  missing: { tag: "MISSING", icon: "○", chip: "bg-rose-50 text-rose-700 ring-rose-200", mark: "", ring: "ring-rose-500" },
  conflict: { tag: "CONFLICT", icon: "⚡", chip: "bg-violet-50 text-violet-700 ring-violet-200", mark: "bg-violet-100 border-b-2 border-violet-600", ring: "ring-violet-500" },
};

const PRIORITY_LABEL = { blocking: "Blocks start", cost: "Changes price", polish: "Polish" } as const;

function Tag({ kind }: { kind: Label | "conflict" }) {
  const m = LABEL_META[kind];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ring-1 ${m.chip}`}>
      <span aria-hidden>{m.icon}</span>
      {m.tag}
    </span>
  );
}

function Card({ title, right, children, className = "" }: { title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</h2>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

/* ---------- highlighted source text ---------- */

function Highlighted({
  text,
  items,
  conflicts,
  selected,
  onSelect,
}: {
  text: string;
  items: ReviewItem[];
  conflicts: Conflict[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const segments = useMemo(() => {
    const owner: (string | null)[] = new Array(text.length).fill(null);
    const kind: (Label | "conflict" | null)[] = new Array(text.length).fill(null);
    const prio: number[] = new Array(text.length).fill(0);
    const paint = (start: number, end: number, id: string, k: Label | "conflict", p: number) => {
      for (let i = start; i < end && i < text.length; i++) {
        const pp = id === selected ? 10 : p;
        if (pp >= prio[i]) {
          prio[i] = pp;
          owner[i] = id;
          kind[i] = k;
        }
      }
    };
    for (const it of items) if (it.span && it.label !== "missing") paint(it.span.start, it.span.end, it.id, it.label, it.label === "unclear" ? 2 : 1);
    for (const c of conflicts) {
      paint(c.a.span.start, c.a.span.end, c.id, "conflict", 3);
      paint(c.b.span.start, c.b.span.end, c.id, "conflict", 3);
    }
    const segs: { text: string; id: string | null; kind: Label | "conflict" | null }[] = [];
    for (let i = 0; i < text.length; i++) {
      const last = segs[segs.length - 1];
      if (last && last.id === owner[i] && last.kind === kind[i]) last.text += text[i];
      else segs.push({ text: text[i], id: owner[i], kind: kind[i] });
    }
    return segs;
  }, [text, items, conflicts, selected]);

  return (
    <p className="whitespace-pre-wrap text-[15px] leading-8 text-slate-800">
      {segments.map((s, i) =>
        s.id && s.kind ? (
          <mark
            key={i}
            id={`src-${s.id}`}
            onClick={() => onSelect(s.id!)}
            title={`${LABEL_META[s.kind].tag}: click to see why`}
            aria-label={`${LABEL_META[s.kind].tag}: ${s.text}`}
            className={`cursor-pointer rounded-sm px-0.5 text-inherit transition ${LABEL_META[s.kind].mark} ${
              s.id === selected ? `ring-2 ring-offset-1 ${LABEL_META[s.kind].ring}` : ""
            }`}
          >
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </p>
  );
}

/* ---------- main component ---------- */

export default function BriefReady() {
  const [text, setText] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [briefEdits, setBriefEdits] = useState<Record<string, string>>({});
  const [userNotes, setUserNotes] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [promote, setPromote] = useState<{ id: string; note: string } | null>(null);
  const [newNote, setNewNote] = useState("");
  const [newQuestion, setNewQuestion] = useState("");
  const restored = useRef(false);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const applyReview = (r: Review) => {
    setReview(r);
    setItems(r.items);
    setQuestions(r.questions);
    setConflicts(r.conflicts);
    setBriefEdits({});
    setUserNotes([]);
    setHidden([]);
    setSelected(null);
  };

  const runReview = useCallback(async (input: string) => {
    const t = input.trim();
    if (!t) return;
    setLoading(true);
    setError(null);
    setLoadingStep(0);
    const timer = setInterval(() => setLoadingStep((s) => Math.min(s + 1, 2)), 2500);
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      applyReview(data as Review);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  }, []);

  // restore draft, or pick up text shared from WhatsApp (Web Share Target).
  // localStorage and the share URL only exist in the browser after hydration, so this
  // has to run in an effect.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const params = new URLSearchParams(window.location.search);
    const shared = [params.get("title"), params.get("text"), params.get("url")].filter(Boolean).join("\n").trim();
    if (shared) {
      window.history.replaceState(null, "", "/");
      setText(shared);
      void runReview(shared);
    } else {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          const s = JSON.parse(raw) as Saved;
          setText(s.text || "");
          if (s.review) {
            setReview(s.review);
            setItems(s.items);
            setQuestions(s.questions);
            setConflicts(s.conflicts);
            setBriefEdits(s.briefEdits || {});
            setUserNotes(s.userNotes || []);
            setHidden(s.hidden || []);
          }
        }
      } catch {
        /* ignore broken drafts */
      }
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [runReview]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // drafts stay in this browser only
  useEffect(() => {
    if (!restored.current) return;
    const s: Saved = { text, review, items, questions, conflicts, briefEdits, userNotes, hidden };
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(s));
    } catch {
      /* storage full or blocked */
    }
  }, [text, review, items, questions, conflicts, briefEdits, userNotes, hidden]);

  const derived = useMemo(() => (review ? buildBrief(items, review.projectType) : null), [items, review]);

  const fields = useMemo(
    () =>
      derived?.brief.map((f) => {
        const edit = briefEdits[f.slot];
        const display = edit !== undefined ? edit.trim() || null : f.value;
        const userEdited = edit !== undefined && edit.trim() !== (f.value ?? "");
        return { ...f, display, addedByUser: f.addedByUser || (userEdited && !!edit.trim()) };
      }) ?? [],
    [derived, briefEdits],
  );

  const deliverables = (derived?.deliverables ?? []).filter((d) => !hidden.includes(d.text));
  const notes = [...(derived?.notes ?? []), ...userNotes.map((t) => ({ text: t, addedByUser: true, quote: undefined }))];

  const select = (id: string) => {
    setSelected((cur) => (cur === id ? null : id));
    document.getElementById(`item-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    document.getElementById(`src-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const relabel = (id: string, label: Label) => {
    const it = items.find((i) => i.id === id);
    if (!it || it.label === label) return;
    if (label === "confirmed") {
      setPromote({ id, note: "" });
      return;
    }
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, label } : x)));
  };

  const confirmPromote = () => {
    if (!promote) return;
    const note = promote.note.trim() || "confirmed by you";
    setItems((xs) =>
      xs.map((x) => (x.id === promote.id ? { ...x, label: "confirmed", source: "user", reason: `Confirmed by you: ${note}` } : x)),
    );
    setPromote(null);
  };

  const copy = async (value: string, what: string) => {
    try {
      await navigator.clipboard.writeText(value);
      flash(`${what} copied`);
    } catch {
      flash("Couldn't copy. Select the text and copy it manually.");
    }
  };

  const exportBrief = (markdown: boolean) =>
    briefToText(
      {
        projectLabel: review?.projectTypeLabel ?? "Project",
        fields,
        deliverables: deliverables.map((d) => d.text),
        notes,
        questions,
        conflicts,
      },
      markdown,
    );

  const reset = () => {
    setReview(null);
    setItems([]);
    setQuestions([]);
    setConflicts([]);
    setSelected(null);
    setError(null);
  };

  const clearAll = () => {
    reset();
    setText("");
    localStorage.removeItem(STORE_KEY);
    flash("Everything cleared from this browser");
  };

  const counts = {
    confirmed: items.filter((i) => i.label === "confirmed").length,
    unclear: items.filter((i) => i.label === "unclear").length,
    missing: items.filter((i) => i.label === "missing").length,
  };
  const readiness = derived?.readiness;
  const pct = readiness ? Math.round((readiness.settled / Math.max(readiness.total, 1)) * 100) : 0;

  return (
    <div className="flex min-h-full flex-col bg-slate-50">
      {/* top bar */}
      <header className="sticky top-0 z-20 bg-[#1d2030] text-white shadow">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <button onClick={reset} className="flex items-baseline gap-2" aria-label="BriefReady home">
            <span className="text-lg font-extrabold tracking-tight">
              Brief<span className="text-indigo-300">Ready</span>
            </span>
            <span className="hidden text-xs text-slate-400 sm:inline">No quote, no claim.</span>
          </button>
          {review && readiness && (
            <div className="flex items-center gap-2 text-xs" aria-label={`Brief readiness: ${readiness.settled} of ${readiness.total} decisions settled`}>
              <span className="text-slate-300">Readiness</span>
              <span className="h-2 w-28 overflow-hidden rounded-full bg-slate-600">
                <span className="block h-full rounded-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
              </span>
              <span className="font-semibold">
                {readiness.settled} / {readiness.total}
              </span>
              <span className="hidden text-slate-400 md:inline">{pct >= 80 ? "· Ready to quote" : "· Not ready to quote"}</span>
            </div>
          )}
          <div className="flex gap-2 text-xs">
            {review && (
              <button onClick={reset} className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">
                New request
              </button>
            )}
            <button onClick={clearAll} className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/10">
              Clear all
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6">
        {!review ? (
          /* ---------- input view ---------- */
          <div className="mx-auto max-w-3xl">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Paste a client request.</h1>
            <p className="mt-2 text-slate-600">
              See what was actually said, what&apos;s vague and what&apos;s missing. Every confirmed point links to the client&apos;s own words, and the brief only uses those.
            </p>
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <label htmlFor="req" className="sr-only">
                Client request
              </label>
              <textarea
                id="req"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_INPUT))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void runReview(text);
                }}
                rows={8}
                placeholder={'e.g. "Need a modern website for my bakery ASAP, keep it simple, with online orders. I\'ll send photos."'}
                className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-[15px] leading-relaxed outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-500">Try:</span>
                  {SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      onClick={() => setText(s.text)}
                      className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">
                    {text.length.toLocaleString()} / {MAX_INPUT.toLocaleString()}
                  </span>
                  <button
                    onClick={() => void runReview(text)}
                    disabled={loading || !text.trim()}
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? "Reviewing…" : "Review request"}
                  </button>
                </div>
              </div>
              {loading && (
                <p className="mt-3 text-sm text-indigo-700" role="status">
                  {["Reading the request…", "Checking every quote against your text…", "Building the brief and questions…"][loadingStep]}
                </p>
              )}
              {error && (
                <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
                  {error}
                </p>
              )}
            </div>
            <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
              <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
                <b className="block text-slate-800">Nothing stored</b>
                No account. Text is sent to an AI for review, then discarded. Phone numbers and emails are hidden first.
              </div>
              <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
                <b className="block text-slate-800">Every quote is checked</b>
                If the client&apos;s words aren&apos;t in the request, a point can&apos;t be marked confirmed.
              </div>
              <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
                <b className="block text-slate-800">Share from WhatsApp</b>
                On Android, install BriefReady from the browser menu, then long-press a message and tap Share.
              </div>
            </div>
          </div>
        ) : (
          /* ---------- review view ---------- */
          <div className="space-y-4">
            {review.notice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900" role="status">
                <b>Rule-based review.</b> {review.notice}
              </div>
            )}
            <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr_1.15fr]">
              {/* original */}
              <div className="space-y-4 lg:sticky lg:top-16 lg:self-start">
                <Card
                  title="Original request"
                  right={
                    <button onClick={reset} className="text-xs font-semibold text-indigo-600 hover:underline">
                      Edit
                    </button>
                  }
                >
                  <Highlighted text={review.text} items={items} conflicts={conflicts} selected={selected} onSelect={select} />
                  <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-200 align-middle" />confirmed</span>
                    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-200 align-middle" />unclear</span>
                    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-violet-200 align-middle" />conflict</span>
                    <span>· click a highlight to see why</span>
                  </div>
                </Card>
                <p className="px-1 text-[11px] text-slate-400">
                  {review.projectTypeLabel} · {review.mode === "ai" ? `${review.model ?? "AI"} review, quotes checked by code` : "Rule-based review"}
                  {review.stats.rejectedQuotes > 0 && ` · ${review.stats.rejectedQuotes} unverifiable quote${review.stats.rejectedQuotes > 1 ? "s" : ""} rejected`}
                  {review.stats.ms > 0 && ` · ${(review.stats.ms / 1000).toFixed(1)} s`}
                </p>
              </div>

              {/* review list */}
              <Card
                title={`Review · ${counts.confirmed} confirmed · ${counts.unclear} unclear · ${counts.missing} missing${conflicts.length ? ` · ${conflicts.length} conflict` : ""}`}
              >
                <div className="space-y-2">
                  {conflicts.map((c) => (
                    <div
                      key={c.id}
                      id={`item-${c.id}`}
                      onClick={() => select(c.id)}
                      className={`cursor-pointer rounded-xl border border-violet-200 bg-violet-50/50 p-3 transition ${selected === c.id ? "ring-2 ring-violet-500" : ""}`}
                    >
                      <div className="flex items-start gap-2">
                        <Tag kind="conflict" />
                        <p className="text-sm font-medium text-slate-800">
                          &ldquo;{c.a.quote}&rdquo; vs &ldquo;{c.b.quote}&rdquo;
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{c.explanation}</p>
                    </div>
                  ))}
                  {items.map((it) => (
                    <ItemRow
                      key={it.id}
                      item={it}
                      selected={selected === it.id}
                      onSelect={() => it.span && select(it.id)}
                      onRelabel={(l) => relabel(it.id, l)}
                      onRemove={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}
                      promote={promote?.id === it.id ? promote : null}
                      onPromoteNote={(note) => setPromote({ id: it.id, note })}
                      onPromoteSave={confirmPromote}
                      onPromoteCancel={() => setPromote(null)}
                    />
                  ))}
                </div>
              </Card>

              {/* brief + questions */}
              <div className="space-y-4">
                <Card
                  title="Draft brief (editable)"
                  right={
                    <div className="flex gap-1.5">
                      <button onClick={() => copy(exportBrief(false), "Brief")} className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50">
                        Copy
                      </button>
                      <button onClick={() => copy(exportBrief(true), "Markdown brief")} className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50">
                        Copy Markdown
                      </button>
                    </div>
                  }
                >
                  <div className="divide-y divide-dashed divide-slate-200">
                    {fields.map((f) => (
                      <div key={f.slot} className="grid grid-cols-[7.5rem_1fr] items-start gap-2 py-1.5">
                        <label htmlFor={`f-${f.slot}`} className="pt-1.5 text-xs text-slate-500">
                          {f.label}
                        </label>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <input
                              id={`f-${f.slot}`}
                              value={briefEdits[f.slot] ?? f.value ?? ""}
                              onChange={(e) => setBriefEdits((b) => ({ ...b, [f.slot]: e.target.value }))}
                              placeholder="To be confirmed"
                              className={`w-full rounded-md border border-transparent px-1.5 py-1 text-sm outline-none hover:border-slate-200 focus:border-indigo-300 ${
                                f.display ? "text-slate-800" : "italic placeholder:text-rose-600"
                              }`}
                            />
                            {f.addedByUser && f.display && (
                              <span className="shrink-0 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 ring-1 ring-indigo-200">ADDED BY YOU</span>
                            )}
                          </div>
                          {f.quotes.length > 0 && briefEdits[f.slot] === undefined && (
                            <p className="px-1.5 text-[11px] text-slate-400">client: &ldquo;{f.quotes.join("”, “")}&rdquo;</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <h3 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Deliverables checklist</h3>
                  {deliverables.length ? (
                    <ul className="mt-1.5 space-y-1">
                      {deliverables.map((d) => (
                        <li key={d.text} className="group flex items-start gap-2 text-sm">
                          <span aria-hidden className="mt-0.5 text-slate-400">☐</span>
                          <span className="flex-1">{d.text}</span>
                          <button onClick={() => setHidden((h) => [...h, d.text])} className="text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100" aria-label={`Remove ${d.text}`}>
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm italic text-rose-600">To be confirmed</p>
                  )}

                  <h3 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Notes</h3>
                  <ul className="mt-1.5 space-y-1">
                    {notes.map((n, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="flex-1">{n.text}</span>
                        {n.addedByUser && <span className="shrink-0 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 ring-1 ring-indigo-200">ADDED BY YOU</span>}
                      </li>
                    ))}
                  </ul>
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newNote.trim()) return;
                      setUserNotes((n) => [...n, newNote.trim()]);
                      setNewNote("");
                    }}
                  >
                    <input
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder='Add a note, e.g. "Budget discussed on call: ₹25k"'
                      className="flex-1 rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-indigo-300"
                    />
                    <button className="rounded-md bg-slate-800 px-3 text-xs font-semibold text-white">Add</button>
                  </form>
                </Card>

                <Card
                  title="Questions for the client"
                  right={
                    <div className="flex gap-1.5">
                      <button onClick={() => copy(questionsForWhatsApp(questions), "WhatsApp message")} className="rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700">
                        Copy for WhatsApp
                      </button>
                      <button onClick={() => copy(questionsForEmail(questions, review.projectTypeLabel), "Email")} className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50">
                        Copy as email
                      </button>
                    </div>
                  }
                >
                  <ol className="space-y-2.5">
                    {questions.map((q, i) => (
                      <li key={q.id} className="group">
                        <div className="flex items-start gap-2">
                          <span className="mt-1 text-xs font-bold text-slate-400">{i + 1}.</span>
                          <div className="flex-1">
                            <textarea
                              value={q.text}
                              rows={1}
                              onChange={(e) => setQuestions((qs) => qs.map((x) => (x.id === q.id ? { ...x, text: e.target.value } : x)))}
                              className="field-sizing-content w-full resize-none rounded-md border border-transparent px-1 py-0.5 text-sm text-slate-800 outline-none hover:border-slate-200 focus:border-indigo-300"
                              aria-label={`Question ${i + 1}`}
                            />
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 px-1">
                              {q.options.map((o, j) => (
                                <span key={j} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                  ({"abcd"[j]}) {o}
                                </span>
                              ))}
                              <span className={`text-[10px] font-semibold ${q.priority === "blocking" ? "text-rose-600" : q.priority === "cost" ? "text-amber-700" : "text-slate-400"}`}>
                                {PRIORITY_LABEL[q.priority]}
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => setQuestions((qs) => qs.filter((x) => x.id !== q.id))}
                            className="text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100"
                            aria-label={`Remove question ${i + 1}`}
                          >
                            ✕
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newQuestion.trim()) return;
                      setQuestions((qs) => [...qs, { id: `uq${Date.now()}`, text: newQuestion.trim(), options: [], priority: "cost" }]);
                      setNewQuestion("");
                    }}
                  >
                    <input
                      value={newQuestion}
                      onChange={(e) => setNewQuestion(e.target.value)}
                      placeholder="Add your own question"
                      className="flex-1 rounded-md border border-slate-200 px-2 py-1 text-sm outline-none focus:border-indigo-300"
                    />
                    <button className="rounded-md bg-slate-800 px-3 text-xs font-semibold text-white">Add</button>
                  </form>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 py-3 text-center text-[11px] text-slate-400">
        BriefReady · drafts are saved only in this browser · AI suggestions are marked and every quote is checked against your text
      </footer>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

function ItemRow({
  item,
  selected,
  onSelect,
  onRelabel,
  onRemove,
  promote,
  onPromoteNote,
  onPromoteSave,
  onPromoteCancel,
}: {
  item: ReviewItem;
  selected: boolean;
  onSelect: () => void;
  onRelabel: (l: Label) => void;
  onRemove: () => void;
  promote: { note: string } | null;
  onPromoteNote: (n: string) => void;
  onPromoteSave: () => void;
  onPromoteCancel: () => void;
}) {
  const m = LABEL_META[item.label];
  return (
    <div
      id={`item-${item.id}`}
      onClick={onSelect}
      className={`group rounded-xl border border-slate-200 bg-white p-3 transition ${item.span ? "cursor-pointer hover:border-slate-300" : ""} ${selected ? `ring-2 ${m.ring}` : ""}`}
    >
      <div className="flex items-start gap-2">
        <Tag kind={item.label} />
        <p className="flex-1 text-sm font-medium text-slate-800">{item.statement}</p>
        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <select
            value={item.label}
            onChange={(e) => onRelabel(e.target.value as Label)}
            aria-label="Change label"
            className="rounded-md border border-slate-200 bg-white px-1 py-0.5 text-[11px] text-slate-600 opacity-60 group-hover:opacity-100"
          >
            <option value="confirmed">Confirmed</option>
            <option value="unclear">Unclear</option>
            <option value="missing">Missing</option>
          </select>
          <button onClick={onRemove} className="px-1 text-xs text-slate-300 hover:text-rose-600" aria-label="Remove point">
            ✕
          </button>
        </div>
      </div>
      {item.quote && <p className="mt-1 font-mono text-[12px] text-slate-500">&ldquo;{item.quote}&rdquo;</p>}
      {item.needsReview && <p className="mt-1 text-[11px] font-semibold text-amber-700">Quote not found in the request. Check this one yourself.</p>}
      {item.reason && <p className="mt-1 text-xs text-slate-600">{item.reason}</p>}
      {item.readings && item.readings.length === 2 && (
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
          <span className="rounded-md bg-slate-50 px-2 py-1 text-slate-600 ring-1 ring-slate-200">
            <b className="text-slate-500">Reading A:</b> {item.readings[0]}
          </span>
          <span className="rounded-md bg-slate-50 px-2 py-1 text-slate-600 ring-1 ring-slate-200">
            <b className="text-slate-500">Reading B:</b> {item.readings[1]}
          </span>
        </div>
      )}
      {item.source === "user" && <p className="mt-1 text-[10px] font-bold text-indigo-700">ADDED BY YOU</p>}
      {promote && (
        <div className="mt-2 rounded-lg bg-indigo-50 p-2" onClick={(e) => e.stopPropagation()}>
          <label className="text-[11px] font-semibold text-indigo-900">Where was this confirmed?</label>
          <div className="mt-1 flex gap-1.5">
            <input
              autoFocus
              value={promote.note}
              onChange={(e) => onPromoteNote(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onPromoteSave()}
              placeholder='e.g. "client said on call"'
              className="flex-1 rounded-md border border-indigo-200 px-2 py-1 text-xs outline-none"
            />
            <button onClick={onPromoteSave} className="rounded-md bg-indigo-600 px-2 text-xs font-semibold text-white">
              Confirm
            </button>
            <button onClick={onPromoteCancel} className="px-1 text-xs text-slate-500">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
