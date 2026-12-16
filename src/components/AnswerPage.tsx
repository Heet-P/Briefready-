"use client";

import { ArrowLeft, ArrowRight, Check, Flag, Loader2, Mic, Pencil, Send, Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { packReply, unpackAsk, type Answer, type AskLink } from "@/lib/answerlink";
import { LANGUAGES, type LangCode } from "@/lib/languages";
import { transcribe } from "@/lib/voice";
import { Logo } from "./ui";

/** Interface text, translated together with the questions once the client picks a language. */
const UI = {
  intro: "Your freelancer has a few quick questions about",
  choose: "Which language do you want to answer in?",
  start: "Start",
  listen: "Listen",
  else: "Something else",
  type: "Type your answer here",
  hold: "Hold to speak, or tap once",
  tapStop: "Recording… release or tap to stop",
  hearing: "Writing down what you said…",
  next: "Next",
  back: "Back",
  skip: "I don't know yet",
  review: "Your answers",
  change: "Change",
  none: "Not answered",
  briefTitle: "Is this right?",
  briefIntro: "This is what your freelancer understood. Check each line.",
  right: "Yes, this is right",
  wrong: "This line is wrong",
  whatWrong: "What should it say?",
  open: "Still to decide",
  send: "Send to my freelancer",
  sendChanges: "Send my changes",
  sending: "Getting your answers ready…",
  done: "Done! Press send in WhatsApp to deliver your answers.",
  again: "Open WhatsApp again",
  privacy: "Your answers go straight to your freelancer on WhatsApp. Nothing is stored on any server.",
  micError: "The microphone isn't available. Please type your answer.",
};
type UiKey = keyof typeof UI;
const letters = "abcd";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data as T;
}

/** Translates many strings, 40 at a time. Falls back to the English text if translation fails. */
async function translateAll(texts: string[], to: LangCode): Promise<string[]> {
  if (to === "en-IN") return texts;
  const out: string[] = [];
  for (let i = 0; i < texts.length; i += 40) {
    const part = texts.slice(i, i + 40);
    try {
      const r = await postJson<{ texts: string[] }>("/api/translate", { texts: part, from: "en-IN", to });
      out.push(...part.map((t, j) => r.texts[j] || t));
    } catch {
      out.push(...part);
    }
  }
  return out;
}

type Step = { k: "lang" } | { k: "q"; i: number } | { k: "review" } | { k: "brief" } | { k: "done"; wa: string };

export default function AnswerPage() {
  const [ask, setAsk] = useState<AskLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<LangCode>("en-IN");
  const [loading, setLoading] = useState<string | null>(null);
  const [t, setT] = useState<Record<UiKey, string>>(UI);
  const [tq, setTq] = useState<{ text: string; options: string[] }[]>([]);
  const [tb, setTb] = useState<[string, string][]>([]);
  const [to, setTo] = useState<string[]>([]);
  const [step, setStep] = useState<Step>({ k: "lang" });
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [other, setOther] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftVoice, setDraftVoice] = useState(false);
  const [flags, setFlags] = useState<Record<number, string>>({});

  useEffect(() => {
    const code = window.location.hash.slice(1);
    (code ? unpackAsk(code) : Promise.reject(new Error("no code")))
      .then((a) => {
        setAsk(a);
        setTq(a.q.map((q) => ({ text: q.text, options: q.options })));
        setTb(a.b ?? []);
        setTo(a.o ?? []);
      })
      .catch(() => setError("This link is broken or incomplete. Ask your freelancer to send it again."));
    // a second link opened in the same tab only changes the hash
    const reload = () => window.location.reload();
    window.addEventListener("hashchange", reload);
    return () => window.removeEventListener("hashchange", reload);
  }, []);

  const chooseLang = async (code: LangCode) => {
    if (!ask) return;
    setLang(code);
    if (code !== "en-IN") {
      setLoading("…");
      const keys = Object.keys(UI) as UiKey[];
      const texts = [
        ...keys.map((k) => UI[k]),
        ...ask.q.flatMap((q) => [q.text, ...q.options]),
        ...(ask.b ?? []).flatMap(([l, v]) => [l, v]),
        ...(ask.o ?? []),
      ];
      const out = await translateAll(texts, code);
      let n = 0;
      setT(Object.fromEntries(keys.map((k) => [k, out[n++]])) as Record<UiKey, string>);
      setTq(ask.q.map((q) => ({ text: out[n++], options: q.options.map(() => out[n++]) })));
      setTb((ask.b ?? []).map(() => [out[n++], out[n++]] as [string, string]));
      setTo((ask.o ?? []).map(() => out[n++]));
      setLoading(null);
    } else {
      setT(UI);
      setTq(ask.q.map((q) => ({ text: q.text, options: q.options })));
      setTb(ask.b ?? []);
      setTo(ask.o ?? []);
    }
    setStep(ask.q.length ? { k: "q", i: 0 } : { k: "brief" });
  };

  const goto = useCallback(
    (i: number) => {
      if (!ask) return;
      const a = answers[ask.q[i]?.id];
      setOther(!!a && a.kind !== "option");
      setDraft(a && a.kind !== "option" ? (a.text ?? "") : "");
      setDraftVoice(a?.kind === "voice");
      setStep({ k: "q", i });
    },
    [ask, answers],
  );

  const next = (i: number) => {
    if (!ask) return;
    if (i + 1 < ask.q.length) goto(i + 1);
    else setStep({ k: "review" });
  };

  const send = async (approvalOk?: boolean) => {
    if (!ask) return;
    setLoading(t.sending);
    const list = ask.q.map((q) => answers[q.id]).filter((a): a is Answer => !!a);
    const flagList = Object.entries(flags)
      .filter(([, v]) => v.trim())
      .map(([i, v]) => ({ label: (ask.b ?? [])[Number(i)]?.[0] ?? "", text: v.trim() }));
    // the client's own words, translated for the freelancer
    const own = [...list.filter((a) => a.text).map((a) => a.text!), ...flagList.map((f) => f.text)];
    let en: string[] = own;
    if (lang !== "en-IN" && own.length) {
      try {
        en = (await postJson<{ texts: string[] }>("/api/translate", { texts: own, from: lang, to: "en-IN" })).texts;
      } catch {
        en = own.map(() => "");
      }
    }
    let n = 0;
    const a = list.map((x) => (x.text ? { ...x, en: lang === "en-IN" ? undefined : en[n++] || undefined } : x));
    const fl = flagList.map((f) => ({ ...f, en: lang === "en-IN" ? undefined : en[n++] || undefined }));
    const code = await packReply({
      v: 1,
      k: "reply",
      pid: ask.pid,
      lang,
      a,
      approval: ask.b ? { ok: approvalOk === true && fl.length === 0, flags: fl } : undefined,
      at: Date.now(),
    });
    const link = `${window.location.origin}/#r=${code}`;
    const lines = [`My answers for "${ask.t}" (sent with BriefReady):`, ""];
    ask.q.forEach((q, i) => {
      const x = a.find((y) => y.q === q.id);
      if (!x) return;
      const said = x.kind === "option" ? `(${letters[x.opt!]}) ${q.options[x.opt!]}` : `${x.text}${x.en && x.en !== x.text ? ` (${x.en})` : ""}`;
      lines.push(`${i + 1}. ${q.text}`, `→ ${said}`);
    });
    if (ask.b) {
      if (fl.length) {
        lines.push("", "Changes to the brief:");
        for (const f of fl) lines.push(`• ${f.label}: ${f.text}${f.en && f.en !== f.text ? ` (${f.en})` : ""}`);
      } else if (approvalOk) lines.push("", "✅ I approve the brief.");
    }
    lines.push("", `Open in BriefReady: ${link}`);
    const wa = `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    setLoading(null);
    setStep({ k: "done", wa });
    window.open(wa, "_blank", "noopener");
  };

  if (error)
    return (
      <Shell>
        <p className="rounded-2xl bg-rose-50 p-4 text-rose-800 ring-1 ring-rose-200">{error}</p>
      </Shell>
    );
  if (!ask)
    return (
      <Shell>
        <Loader2 className="mx-auto mt-16 size-8 animate-spin text-ink-400" />
      </Shell>
    );

  /* ---------- language ---------- */
  if (step.k === "lang")
    return (
      <Shell>
        <p className="text-lg text-ink-600">{UI.intro}</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{ask.t}</h1>
        <h2 className="mt-8 text-base font-semibold text-ink-800">{UI.choose}</h2>
        <p className="text-sm text-ink-500">अपनी भाषा चुनें · તમારી ભાષા પસંદ કરો</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => chooseLang(l.code)}
              disabled={!!loading}
              className="flex min-h-14 flex-col items-start justify-center rounded-2xl bg-white px-4 py-2 text-left ring-1 ring-ink-200 transition hover:ring-ink-900 focus-visible:outline-2 focus-visible:outline-ink-900 disabled:opacity-50"
            >
              <span className="text-lg font-bold leading-tight">{l.native}</span>
              {l.native !== l.name && <span className="text-xs text-ink-500">{l.name}</span>}
            </button>
          ))}
        </div>
        {loading && (
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-600" role="status">
            <Loader2 className="size-4 animate-spin" /> Translating… / अनुवाद हो रहा है…
          </p>
        )}
        <p className="mt-8 text-xs text-ink-500">{UI.privacy}</p>
      </Shell>
    );

  /* ---------- one question ---------- */
  if (step.k === "q") {
    const i = step.i;
    const q = ask.q[i];
    const tr = tq[i];
    const current = answers[q.id];
    const commitText = () => {
      if (!draft.trim()) return;
      setAnswers((s) => ({ ...s, [q.id]: { q: q.id, kind: draftVoice ? "voice" : "text", text: draft.trim() } }));
      next(i);
    };
    return (
      <Shell progress={(i + 1) / (ask.q.length + 1)} lang={lang}>
        <p className="text-sm font-semibold text-ink-500">
          {i + 1} / {ask.q.length}
        </p>
        <h1 className="mt-1 text-2xl font-bold leading-snug">{tr.text}</h1>
        <Speak text={[tr.text, ...tr.options.map((o, j) => `${letters[j]}. ${o}`)].join(". ")} lang={lang} label={t.listen} />

        <div className="mt-5 space-y-2.5">
          {tr.options.map((o, j) => {
            const on = current?.kind === "option" && current.opt === j;
            return (
              <button
                key={j}
                data-testid="option"
                onClick={() => {
                  setAnswers((s) => ({ ...s, [q.id]: { q: q.id, kind: "option", opt: j } }));
                  setOther(false);
                  setTimeout(() => next(i), 180);
                }}
                aria-pressed={on}
                className={`flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[17px] font-semibold ring-1 transition focus-visible:outline-2 focus-visible:outline-ink-900 ${
                  on ? "bg-ink-900 text-white ring-ink-900" : "bg-white ring-ink-200 hover:ring-ink-900"
                }`}
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${on ? "bg-sun-300 text-ink-900" : "bg-ink-100 text-ink-700"}`}>{letters[j]}</span>
                <span className="flex-1">{o}</span>
                {on && <Check className="size-5" />}
              </button>
            );
          })}
          {tr.options.length > 0 && !other && (
            <button data-testid="else" onClick={() => setOther(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-ink-200 px-4 py-3 text-left text-[17px] font-semibold text-ink-700 hover:border-ink-400">
              <Pencil className="size-5" /> {t.else}
            </button>
          )}
        </div>

        {(other || tr.options.length === 0) && (
          <div className="mt-4">
            <label htmlFor="ans" className="sr-only">
              {t.type}
            </label>
            <textarea
              id="ans"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value.slice(0, 1000));
              }}
              rows={3}
              placeholder={t.type}
              className="w-full rounded-2xl bg-white p-4 text-[17px] leading-relaxed ring-1 ring-ink-200 outline-none focus:ring-2 focus:ring-ink-900"
            />
            <Recorder
              t={t}
              onText={(said) => {
                setDraft((d) => (d.trim() ? `${d.trim()} ${said}` : said));
                setDraftVoice(true);
              }}
            />
          </div>
        )}

        <div className="mt-6 flex items-center gap-2">
          <button onClick={() => (i > 0 ? goto(i - 1) : setStep({ k: "lang" }))} className="inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 font-semibold text-ink-600 hover:bg-ink-100">
            <ArrowLeft className="size-5" /> {t.back}
          </button>
          <div className="flex-1" />
          {(other || tr.options.length === 0) && draft.trim() ? (
            <button data-testid="next" onClick={commitText} className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-ink-900 px-5 font-semibold text-white">
              {t.next} <ArrowRight className="size-5" />
            </button>
          ) : (
            <button
              data-testid="skip"
              onClick={() => {
                setAnswers((s) => {
                  const c = { ...s };
                  delete c[q.id];
                  return c;
                });
                next(i);
              }}
              className="inline-flex min-h-12 items-center rounded-xl px-3 font-semibold text-ink-600 underline underline-offset-4 hover:bg-ink-100"
            >
              {t.skip}
            </button>
          )}
        </div>
      </Shell>
    );
  }

  /* ---------- review ---------- */
  if (step.k === "review")
    return (
      <Shell progress={1} lang={lang}>
        <h1 className="text-2xl font-bold">{t.review}</h1>
        <ol className="mt-4 space-y-2">
          {ask.q.map((q, i) => {
            const a = answers[q.id];
            return (
              <li key={q.id} className="rounded-2xl bg-white p-4 ring-1 ring-ink-200">
                <p className="text-sm text-ink-600">
                  {i + 1}. {tq[i].text}
                </p>
                <div className="mt-1 flex items-start gap-2">
                  <p className={`flex-1 text-[17px] font-semibold ${a ? "" : "italic text-ink-400"}`}>
                    {a ? (a.kind === "option" ? `(${letters[a.opt!]}) ${tq[i].options[a.opt!]}` : a.text) : t.none}
                    {a?.kind === "voice" && <Mic aria-label="voice" className="ml-1 inline size-4 text-ink-400" />}
                  </p>
                  <button onClick={() => goto(i)} className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-ink-700 underline underline-offset-4">
                    {t.change}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <BottomBar>
          {ask.b ? (
            <button data-testid="to-brief" onClick={() => setStep({ k: "brief" })} className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink-900 text-lg font-bold text-white">
              {t.next} <ArrowRight className="size-5" />
            </button>
          ) : (
            <SendButton label={t.send} loading={loading} onClick={() => send()} />
          )}
        </BottomBar>
      </Shell>
    );

  /* ---------- brief approval ---------- */
  if (step.k === "brief") {
    const anyFlag = Object.values(flags).some((v) => v.trim());
    return (
      <Shell lang={lang}>
        <h1 className="text-2xl font-bold">{t.briefTitle}</h1>
        <p className="mt-1 text-ink-600">{t.briefIntro}</p>
        <p className="mt-1 text-sm font-semibold text-ink-500">{ask.t}</p>
        <ul className="mt-4 space-y-2">
          {tb.map(([label, value], i) => {
            const flagged = flags[i] !== undefined;
            return (
              <li key={i} className={`rounded-2xl bg-white p-4 ring-1 ${flagged ? "ring-2 ring-sun-600" : "ring-ink-200"}`}>
                <p className="text-sm text-ink-500">{label}</p>
                <p className="text-[17px] font-semibold">{value}</p>
                {flagged ? (
                  <>
                    <label htmlFor={`flag-${i}`} className="mt-2 block text-sm font-semibold text-sun-900">
                      {t.whatWrong}
                    </label>
                    <textarea
                      id={`flag-${i}`}
                      autoFocus
                      rows={2}
                      value={flags[i]}
                      onChange={(e) => setFlags((f) => ({ ...f, [i]: e.target.value.slice(0, 500) }))}
                      className="mt-1 w-full rounded-xl bg-sun-50 p-3 text-[16px] ring-1 ring-sun-200 outline-none focus:ring-2 focus:ring-sun-600"
                    />
                  </>
                ) : (
                  <button onClick={() => setFlags((f) => ({ ...f, [i]: "" }))} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-ink-600 ring-1 ring-ink-200 hover:bg-ink-50">
                    <Flag className="size-4" /> {t.wrong}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {to.length > 0 && (
          <div className="mt-4 rounded-2xl bg-ink-100 p-4">
            <p className="text-sm font-semibold text-ink-700">{t.open}</p>
            <p className="mt-1 text-[15px] text-ink-800">{to.join(", ")}</p>
          </div>
        )}
        <BottomBar>
          {anyFlag ? (
            <SendButton label={t.sendChanges} loading={loading} onClick={() => send(false)} />
          ) : (
            <button
              data-testid="approve"
              onClick={() => send(true)}
              disabled={!!loading}
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-wa-600 text-lg font-bold text-white shadow-sm hover:bg-wa-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-6" strokeWidth={3} />} {loading ?? t.right}
            </button>
          )}
        </BottomBar>
      </Shell>
    );
  }

  /* ---------- done ---------- */
  return (
    <Shell lang={lang}>
      <div className="mt-10 grid place-items-center text-center">
        <span className="grid size-16 place-items-center rounded-full bg-mint-600 text-white">
          <Check className="size-9" strokeWidth={3} />
        </span>
        <p className="mt-4 text-xl font-bold">{t.done}</p>
        <a href={step.wa} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-wa-600 px-5 font-bold text-white">
          <Send className="size-5" /> {t.again}
        </a>
      </div>
    </Shell>
  );
}

function Shell({ children, progress, lang }: { children: React.ReactNode; progress?: number; lang?: string }) {
  return (
    <div lang={lang?.slice(0, 2)} className="min-h-dvh bg-ink-50">
      <header className="sticky top-0 z-10 border-b border-ink-100 bg-ink-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          <Logo className="text-lg" />
          <span className="text-xs text-ink-500">No app, no login</span>
        </div>
        {progress !== undefined && (
          <div className="h-1 bg-ink-100" aria-hidden>
            <div className="h-1 bg-mint-600 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
      </header>
      <main className="mx-auto max-w-lg px-4 pb-36 pt-6">{children}</main>
    </div>
  );
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-ink-100 bg-ink-50/95 backdrop-blur">
      <div className="mx-auto max-w-lg px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">{children}</div>
    </div>
  );
}

function SendButton({ label, loading, onClick }: { label: string; loading: string | null; onClick: () => void }) {
  return (
    <button data-testid="send" onClick={onClick} disabled={!!loading} className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-wa-600 text-lg font-bold text-white shadow-sm hover:bg-wa-700 disabled:opacity-60">
      {loading ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />} {loading ?? label}
    </button>
  );
}

/** Reads the question and its options aloud in the client's language (Sarvam Bulbul). */
function Speak({ text, lang, label }: { text: string; lang: LangCode; label: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  useEffect(
    () => () => {
      audio.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );
  const play = async () => {
    if (state === "playing") {
      audio.current?.pause();
      setState("idle");
      return;
    }
    try {
      if (!url.current) {
        setState("loading");
        const res = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 500), lang }) });
        if (!res.ok) throw new Error();
        url.current = URL.createObjectURL(await res.blob());
      }
      audio.current = new Audio(url.current);
      audio.current.onended = () => setState("idle");
      await audio.current.play();
      setState("playing");
    } catch {
      setState("idle");
    }
  };
  return (
    <button data-testid="speak" onClick={play} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-[15px] font-semibold ring-1 ring-ink-200 hover:ring-ink-900" aria-label={label}>
      {state === "loading" ? <Loader2 className="size-5 animate-spin" /> : state === "playing" ? <Square className="size-4" /> : <Volume2 className="size-5" />} {label}
    </button>
  );
}

/** Hold to speak, or tap to start and tap to stop. The words come back in the client's own script. */
function Recorder({ t, onText }: { t: Record<UiKey, string>; onText: (s: string) => void }) {
  const [state, setState] = useState<"idle" | "opening" | "rec" | "busy">("idle");
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recStartedAt = useRef(0);

  const start = async () => {
    setErr(null);
    setState("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        if (blob.size < 2000) return setState("idle");
        setState("busy");
        try {
          const tr = await transcribe(blob, undefined, "transcribe");
          onText(tr.text);
        } catch (e) {
          setErr(e instanceof Error ? e.message : t.micError);
        } finally {
          setState("idle");
        }
      };
      r.start();
      rec.current = r;
      recStartedAt.current = Date.now();
      setState("rec");
      setTimeout(() => rec.current?.state === "recording" && rec.current.stop(), 60_000);
    } catch {
      setState("idle");
      setErr(t.micError);
    }
  };
  const recording = () => rec.current?.state === "recording";
  const stop = () => recording() && rec.current!.stop();
  // Hold to record and release to send, or tap once to start and tap again to stop.
  // Release only stops a recording that has run for a moment, so a tap (or the mic
  // permission prompt stealing the press) leaves it recording until the next tap.
  const down = () => {
    if (recording()) stop();
    else if (state === "idle") void start();
  };
  const up = () => {
    if (recording() && Date.now() - recStartedAt.current >= 600) stop();
  };

  return (
    <div className="mt-3">
      <button
        data-testid="mic"
        onPointerDown={(e) => {
          if (e.button === 0) down();
        }}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
            e.preventDefault();
            down();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        disabled={state === "busy" || state === "opening"}
        aria-pressed={state === "rec"}
        className={`flex min-h-16 w-full touch-none select-none items-center justify-center gap-2 rounded-2xl text-lg font-bold transition focus-visible:outline-2 focus-visible:outline-ink-900 ${
          state === "rec" ? "bg-rose-600 text-white" : "bg-white text-ink-900 ring-1 ring-ink-200 hover:ring-ink-900"
        }`}
      >
        {state === "busy" || state === "opening" ? <Loader2 className="size-6 animate-spin" /> : state === "rec" ? <Square className="size-5" /> : <Mic className="size-6" />}
        {state === "busy" ? t.hearing : state === "rec" ? t.tapStop : t.hold}
      </button>
      <p role="status" className="sr-only">
        {state === "rec" ? t.tapStop : ""}
      </p>
      {err && <p className="mt-1 text-sm text-rose-700">{err}</p>}
    </div>
  );
}
