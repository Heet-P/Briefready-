"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, CircleDashed, HelpCircle, Loader2, Mic, PhoneCall, PhoneOff, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { checklistOf } from "@/lib/checklist";
import { RATE, startCapture, type Capture } from "@/lib/livecall";
import { checklistBody } from "@/lib/mychecklists";
import type { Word } from "@/lib/project";
import type { Checklist, Review, ReviewItem, Slot } from "@/lib/types";
import { encodeWav } from "@/lib/voice";
import { Btn } from "./ui";

export interface CallResult {
  text: string;
  words: Word[];
  seconds: number;
  audio: Blob;
  /** what the live checks took the project to be, for the title */
  typeLabel?: string;
  sample: boolean;
}

interface Seg {
  start: number;
  text: string;
  words: Word[];
}

/** time between live checks: often while the call gets going, then calmer (the review API allows 60 per 10 minutes) */
const reviewGap = (secs: number) => (secs < 120 ? 7_000 : 20_000);
const ORDER = { blocking: 0, cost: 1, polish: 2 } as const;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Splits text so the quoted parts can be highlighted. */
function marks(text: string, quotes: string[]): { t: string; on: boolean }[] {
  const lower = text.toLowerCase();
  const hits: [number, number][] = [];
  for (const q of quotes) {
    const i = q.trim() ? lower.indexOf(q.trim().toLowerCase()) : -1;
    if (i >= 0) hits.push([i, i + q.trim().length]);
  }
  hits.sort((a, b) => a[0] - b[0]);
  const out: { t: string; on: boolean }[] = [];
  let at = 0;
  for (const [s, e] of hits) {
    if (s < at) continue;
    if (s > at) out.push({ t: text.slice(at, s), on: false });
    out.push({ t: text.slice(s, e), on: true });
    at = e;
  }
  if (at < text.length) out.push({ t: text.slice(at), on: false });
  return out;
}

/**
 * Live call: BriefReady listens on speakerphone, writes down what is said, and ticks off
 * each decision as it is settled. "Ask next" shows the most important open question.
 */
export default function CallMode({
  checklist,
  baseMessages,
  onEnd,
  onClose,
}: {
  checklist?: Checklist;
  /** earlier client messages of the project, so the live checks know what is already settled */
  baseMessages: string[];
  onEnd: (r: CallResult) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<"intro" | "live" | "saving" | "done">("intro");
  const [segs, setSegs] = useState<Seg[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [fresh, setFresh] = useState<string[]>([]);
  const [isSample, setIsSample] = useState(false);
  /** decisions ticked off so far: a tick stays, even if a later live check words it differently */
  const [ticked, setTicked] = useState<Record<string, ReviewItem>>({});
  const tickedRef = useRef<Record<string, ReviewItem>>({});

  const cap = useRef<Capture | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const sample = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const segsRef = useRef<Seg[]>([]);
  const reviewRef = useRef<Review | null>(null);
  const dirty = useRef(false);
  const busy = useRef(false);
  const paused = useRef(false);
  const lastCheck = useRef(0);
  const startedAt = useRef(0);
  const ended = useRef(false);
  const result = useRef<CallResult | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    // a block body: newer browsers return a Promise from scrollIntoView, and an effect must not return one
    void endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [segs.length]);

  const check = useCallback(async () => {
    const text = segsRef.current.map((s) => s.text).join(" ").trim();
    if (!text || busy.current || paused.current) return;
    busy.current = true;
    dirty.current = false;
    lastCheck.current = Date.now();
    setChecking(true);
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...baseMessages, text], asked: [], ...checklistBody(checklist) }),
      });
      if (res.status === 429) {
        paused.current = true;
        setNotice("Live checks paused: too many in a short time. The full review still runs when the call ends.");
        return;
      }
      if (!res.ok) return;
      const r = (await res.json()) as Review;
      const next = { ...tickedRef.current };
      const newly: string[] = [];
      for (const i of r.items) {
        if (i.label !== "confirmed" || !i.slot) continue;
        if (!next[i.slot]) newly.push(i.slot);
        next[i.slot] = i;
      }
      tickedRef.current = next;
      setTicked(next);
      reviewRef.current = r;
      setReview(r);
      if (newly.length) {
        setFresh(newly);
        setTimeout(() => setFresh([]), 2400);
      }
    } catch {
      /* a missed live check is fine: the next one catches up */
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, [baseMessages, checklist]);

  // clock, level meter, and the next live check
  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(() => {
      setElapsed((Date.now() - startedAt.current) / 1000);
      setLevel(cap.current?.level() ?? 0);
      const secs = (Date.now() - startedAt.current) / 1000;
      if (dirty.current && Date.now() - lastCheck.current >= reviewGap(secs)) void check();
    }, 150);
    return () => clearInterval(t);
  }, [phase, check]);

  const onChunk = useCallback((wav: Blob, start: number) => {
    setPending((n) => n + 1);
    queue.current = queue.current.then(async () => {
      try {
        const form = new FormData();
        form.append("file", wav, "call.wav");
        form.append("mode", "translit");
        const res = await fetch("/api/transcribe", { method: "POST", body: form });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.transcript) {
          const words = ((data.words ?? []) as Word[]).map((w) => ({ text: w.text, start: w.start + start, end: w.end + start }));
          segsRef.current = [...segsRef.current, { start, text: String(data.transcript), words }];
          setSegs(segsRef.current);
          dirty.current = true;
        }
      } catch {
        /* skip a chunk that failed; the call goes on */
      } finally {
        setPending((n) => n - 1);
      }
    });
  }, []);

  const finish = useCallback(async () => {
    if (!cap.current || ended.current) return;
    ended.current = true;
    audio.current?.pause();
    const all = cap.current.stop();
    cap.current = null;
    setPhase("saving");
    await queue.current;
    const list = segsRef.current;
    const text = list.map((s) => s.text).join(" ").replace(/\s+/g, " ").trim();
    if (!text) {
      setError("I couldn't hear any words on the call. Check that the phone is on speaker, near this device.");
      ended.current = false;
      setPhase("intro");
      return;
    }
    // one last check, so the board shows everything that was said
    while (busy.current) await new Promise((r) => setTimeout(r, 200));
    if (dirty.current || !reviewRef.current) await check();
    result.current = {
      text,
      words: list.flatMap((s) => s.words),
      seconds: all.length / RATE,
      audio: encodeWav(all, RATE),
      typeLabel: reviewRef.current?.projectTypeLabel,
      sample: sample.current,
    };
    setPhase("done");
  }, [check]);

  const begin = async (useSample: boolean) => {
    setError(null);
    sample.current = useSample;
    setIsSample(useSample);
    try {
      let src: MediaStream | HTMLAudioElement;
      if (useSample) {
        const a = new Audio("/samples/sample-call.mp3");
        a.onended = () => void finish();
        audio.current = a;
        src = a;
      } else {
        src = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
      }
      cap.current = await startCapture(src, onChunk);
      if (audio.current) await audio.current.play();
      startedAt.current = Date.now();
      setPhase("live");
    } catch {
      setError(useSample ? "Couldn't play the sample call." : "BriefReady needs the microphone to listen to the call. Allow it in the browser and try again.");
    }
  };

  // leaving mid-call stops the microphone
  useEffect(
    () => () => {
      audio.current?.pause();
      cap.current?.stop();
    },
    [],
  );

  const cl = review ? checklistOf(review) : checklist;
  const slots = [...(cl?.slots ?? [])].sort((a, b) => ORDER[a.priority] - ORDER[b.priority]);
  const items = review?.items ?? [];
  const state = (s: Slot) => {
    const c = items.find((i) => i.slot === s.id && i.label === "confirmed") ?? ticked[s.id];
    if (c) return { kind: "confirmed" as const, quote: c.quote, text: c.statement };
    const u = items.find((i) => i.slot === s.id && i.label === "unclear");
    if (u) return { kind: "unclear" as const, quote: u.quote, text: u.reason ?? u.statement };
    return { kind: "missing" as const };
  };
  const done = slots.filter((s) => state(s).kind === "confirmed").length;
  const conflict = review?.conflicts[0];
  const nextSlot = slots.find((s) => state(s).kind !== "confirmed");
  const nextQ = nextSlot && (review?.questions.find((q) => q.slot === nextSlot.id) ?? { text: nextSlot.question, options: nextSlot.options });
  const quotes = [...items.filter((i) => i.label === "confirmed"), ...Object.values(ticked)].filter((i) => i.quote).map((i) => i.quote!);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        if (phase !== "intro") e.preventDefault();
      }}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink-50 p-0 backdrop:bg-ink-900/60"
      aria-labelledby="call-title"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-3 bg-ink-900 px-4 py-3 text-white">
          <PhoneCall className="size-5 shrink-0" />
          <h2 id="call-title" className="text-base font-bold">
            Live call
          </h2>
          {phase === "live" && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold tabular-nums">
                <span className="size-2 animate-pulse rounded-full bg-white" /> {clock(elapsed)}
              </span>
              <span className="flex h-5 items-end gap-0.5" aria-hidden>
                {[0.25, 0.5, 0.75, 1, 0.6].map((k, i) => (
                  <span key={i} className="w-1 rounded-sm bg-mint-200 transition-[height] duration-150" style={{ height: `${Math.max(12, Math.min(100, level * k * 160))}%` }} />
                ))}
              </span>
              {isSample && <span className="hidden text-xs text-ink-300 sm:inline">Sample call · an author and a ghostwriter</span>}
            </>
          )}
          <div className="flex-1" />
          {phase === "live" && (
            <button
              onClick={() => void finish()}
              data-testid="call-end"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-sm font-bold hover:bg-rose-500"
            >
              <PhoneOff className="size-4" /> End call
            </button>
          )}
          {phase === "saving" && (
            <span className="inline-flex items-center gap-1.5 text-sm">
              <Loader2 className="size-4 animate-spin" /> Writing up the call…
            </span>
          )}
          {phase === "done" && (
            <>
              <span className="hidden text-sm text-ink-300 sm:inline">Call ended · {clock(elapsed)}</span>
              <button
                onClick={() => result.current && onEnd(result.current)}
                data-testid="call-done"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sun-300 px-3.5 py-2 text-sm font-bold text-ink-900 hover:bg-sun-200"
              >
                Open the brief <ArrowRight className="size-4" />
              </button>
            </>
          )}
          {phase === "intro" && (
            <button onClick={() => ref.current?.close()} className="grid size-9 place-items-center rounded-xl hover:bg-white/10" aria-label="Close">
              <X className="size-5" />
            </button>
          )}
        </header>

        {phase === "intro" ? (
          <div className="grid flex-1 place-items-center overflow-y-auto p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink-200">
              <p className="text-lg font-bold">Talking to the client on the phone?</p>
              <ol className="mt-3 space-y-2 text-sm text-ink-700">
                <li>1. Put the call on speaker, next to this device.</li>
                <li>2. BriefReady writes down what&apos;s said and ticks off each decision as it&apos;s settled, with the exact words.</li>
                <li>3. The <b>Ask next</b> card shows what&apos;s still missing, so you can ask before you hang up.</li>
              </ol>
              <div className="mt-5 flex flex-wrap gap-2">
                <Btn variant="dark" onClick={() => void begin(false)} data-testid="call-start">
                  <Mic className="size-4" /> Start listening
                </Btn>
                <Btn onClick={() => void begin(true)} data-testid="call-sample">
                  <Play className="size-4" /> Play a sample call (48 s, Hinglish)
                </Btn>
              </div>
              {error && (
                <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
                  {error}
                </p>
              )}
              <p className="mt-4 text-xs text-ink-500">
                Tell the client you&apos;re taking notes. Audio is transcribed by Sarvam and isn&apos;t stored on the server. Both voices are written down, so check who said what before you
                send the brief.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[1fr_26rem]">
            <section className="chat-bg order-last min-h-0 flex-1 overflow-y-auto p-4 lg:order-none" aria-label="What was said" aria-live="polite" tabIndex={0}>
              <div className="mx-auto max-w-2xl space-y-2">
                {segs.map((s, i) => (
                  <p key={i} className="rounded-2xl bg-white px-3.5 py-2.5 text-[15px] leading-7 shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
                    <span className="mr-2 text-[11px] font-semibold tabular-nums text-ink-500">{clock(s.start)}</span>
                    {marks(s.text, quotes).map((m, j) =>
                      m.on ? (
                        <mark key={j} className="rounded bg-mint-200/70 px-0.5 text-inherit">
                          {m.t}
                        </mark>
                      ) : (
                        <span key={j}>{m.t}</span>
                      ),
                    )}
                  </p>
                ))}
                <p className="flex items-center gap-2 px-1 text-xs text-ink-500">
                  {phase === "done" ? <PhoneOff className="size-3.5" /> : pending > 0 || phase === "saving" ? <Loader2 className="size-3.5 animate-spin" /> : <Mic className="size-3.5" />}
                  {phase === "done" ? "Call ended." : phase === "saving" ? "Writing down the last few seconds…" : segs.length ? "Listening…" : "Listening… the first words appear after a pause in the conversation."}
                </p>
                <div ref={endRef} />
              </div>
            </section>

            <aside className="max-h-[55%] shrink-0 overflow-y-auto border-b border-ink-200 bg-white p-4 lg:max-h-none lg:border-b-0 lg:border-l" aria-label="Decisions" tabIndex={0}>
              {phase === "done" ? (
                <div className="rounded-2xl bg-ink-900 p-3.5 text-white" data-testid="call-summary">
                  <p className="text-lg font-bold">
                    {done} of {slots.length} decisions settled on the call
                  </p>
                  <p className="mt-1 text-sm text-ink-200">
                    {slots.length - done > 0
                      ? `${slots.length - done} still open. They become the questions to send the client, with a one-tap answer link.`
                      : "Nothing left to ask. Open the brief and send it for approval."}
                    {conflict ? " One thing was said two ways: it's asked first." : ""}
                  </p>
                </div>
              ) : conflict ? (
                <div className="rounded-2xl bg-berry-50 p-3.5 ring-1 ring-berry-200" data-testid="ask-next">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-berry-700">
                    <AlertTriangle className="size-4" /> Ask now: they said two things
                  </p>
                  <p className="mt-1.5 text-[15px] font-semibold text-ink-900">{conflict.question}</p>
                </div>
              ) : nextQ ? (
                <div className="rounded-2xl bg-sun-200 p-3.5" data-testid="ask-next">
                  <p className="text-xs font-bold uppercase tracking-wide text-sun-900">Ask next</p>
                  <p className="mt-1 text-[15px] font-semibold text-ink-900">{nextQ.text}</p>
                  {nextQ.options.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {nextQ.options.slice(0, 4).map((o) => (
                        <span key={o} className="rounded-full bg-white/70 px-2 py-0.5 text-xs text-ink-800">
                          {o}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : slots.length ? (
                <div className="rounded-2xl bg-mint-50 p-3.5 ring-1 ring-mint-200" data-testid="ask-next">
                  <p className="font-bold text-mint-800">Everything on the checklist is settled. You can wrap up the call.</p>
                </div>
              ) : null}

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm font-bold">{cl ? cl.label : "Decisions"}</p>
                <p className="flex items-center gap-1.5 text-xs text-ink-500">
                  {checking && <Loader2 className="size-3.5 animate-spin" />}
                  {slots.length ? `${done} of ${slots.length} settled` : ""}
                </p>
              </div>
              {!slots.length && <p className="mt-2 text-sm text-ink-500">The checklist appears once the client says what the project is.</p>}
              <ul className="mt-2 space-y-1.5">
                {slots.map((s) => {
                  const st = state(s);
                  const Icon = st.kind === "confirmed" ? CheckCircle2 : st.kind === "unclear" ? HelpCircle : CircleDashed;
                  return (
                    <li
                      key={s.id}
                      data-slot={s.id}
                      data-state={st.kind}
                      className={`flex gap-2.5 rounded-xl px-2.5 py-2 ring-1 transition-colors duration-500 ${
                        st.kind === "confirmed" ? "bg-mint-50 ring-mint-200" : st.kind === "unclear" ? "bg-sun-50 ring-sun-200" : "ring-ink-100"
                      } ${fresh.includes(s.id) ? "animate-[fill-in_1.2s_ease-out]" : ""}`}
                    >
                      <Icon
                        className={`mt-0.5 size-4 shrink-0 ${st.kind === "confirmed" ? "text-mint-700" : st.kind === "unclear" ? "text-sun-700" : "text-ink-300"}`}
                        aria-label={st.kind === "confirmed" ? "Settled" : st.kind === "unclear" ? "Unclear" : "Not discussed yet"}
                      />
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold ${st.kind === "missing" ? "text-ink-500" : "text-ink-900"}`}>
                          {s.label}
                          {s.priority === "blocking" && st.kind === "missing" && <span className="ml-1.5 text-[10px] font-bold uppercase text-rose-700">needed</span>}
                        </p>
                        {st.kind !== "missing" && st.quote && <p className="truncate text-xs text-ink-600">“{st.quote}”</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {notice && <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">{notice}</p>}
            </aside>
          </div>
        )}
      </div>
    </dialog>
  );
}
