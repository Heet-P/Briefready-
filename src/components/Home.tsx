"use client";

import { ArrowRight, ClipboardPaste, Loader2, MessageSquareText, Mic, PhoneCall, Send, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { readiness, type Project } from "@/lib/project";
import type { SavedChecklist } from "@/lib/mychecklists";
import { SAMPLES, type Sample } from "@/lib/samples";
import type { Checklist } from "@/lib/types";
import ChecklistPicker from "./ChecklistPicker";
import { Logo, timeAgo } from "./ui";

export default function Home({
  projects,
  busy,
  error,
  onStart,
  onStartVoice,
  onImportChat,
  onCall,
  onOpen,
  onDelete,
  checklist,
  myChecklists,
  onChecklist,
  onNewChecklist,
}: {
  checklist?: Checklist;
  myChecklists: SavedChecklist[];
  onChecklist: (c: Checklist | undefined) => void;
  onNewChecklist: () => void;
  projects: Project[];
  busy: string | null;
  error: string | null;
  onStart: (text: string, sample?: Sample) => void;
  onStartVoice: (file: File) => void;
  /** a WhatsApp "Export chat": the .txt (with its voice notes, if picked too), or a .zip */
  onImportChat: (files: File[]) => void;
  /** open the live call screen */
  onCall: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const [sample, setSample] = useState<Sample | undefined>();
  // First visit: the 60-second tour (once per browser, never in automated browsers)
  useEffect(() => {
    const t = setTimeout(() => void import("./tour").then((m) => m.autoTour("home", '[data-tour="paste"]')), 700);
    return () => clearTimeout(t);
  }, []);
  const fileRef = useRef<HTMLInputElement>(null);
  const chatRef = useRef<HTMLInputElement>(null);

  const start = () => text.trim() && !busy && onStart(text.trim(), sample?.text === text ? sample : undefined);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-ink-900 sm:text-5xl">
            Turn a vague client message into a <Logo className="text-[1em]" /> brief.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-600">
            BriefReady highlights what the client actually said, flags what&apos;s vague, and writes the questions to send back on WhatsApp. Every fact in the brief points to the client&apos;s own words.
          </p>
          <p className="mt-2 text-sm font-semibold text-ink-500">No sign-up and no login. Paste a message or try a sample below. Projects stay in this browser.</p>

          <div data-tour="paste" className="mt-6 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink-200">
            <label htmlFor="start" className="sr-only">
              Client message
            </label>
            <textarea
              id="start"
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, 8000));
                setSample(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) start();
              }}
              rows={5}
              placeholder="Paste the client's WhatsApp message or email here…"
              className="w-full resize-y rounded-xl bg-ink-50 p-3 text-[15px] leading-relaxed outline-none focus:bg-white focus:ring-2 focus:ring-ink-200"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav,.aac"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onStartVoice(f);
                  e.target.value = "";
                }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                disabled={!!busy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"
              >
                <Mic className="size-4" /> Voice note
              </button>
              <input
                ref={chatRef}
                type="file"
                accept=".txt,.zip,text/plain,application/zip,audio/*,.opus"
                multiple
                className="hidden"
                aria-label="WhatsApp chat export"
                onChange={(e) => {
                  const f = [...(e.target.files ?? [])];
                  if (f.length) onImportChat(f);
                  e.target.value = "";
                }}
              />
              <button
                onClick={() => chatRef.current?.click()}
                disabled={!!busy}
                title="In WhatsApp: open the chat › ⋮ › More › Export chat. Upload the .txt, or the .zip to include voice notes."
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"
              >
                <MessageSquareText className="size-4" /> Whole chat
              </button>
              <button
                onClick={onCall}
                disabled={!!busy}
                title="On a phone call with the client? Put it on speaker and BriefReady ticks off decisions as they're said."
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"
              >
                <PhoneCall className="size-4" /> Live call
              </button>
              <button
                onClick={async () => {
                  try {
                    const t = await navigator.clipboard.readText();
                    if (t.trim()) {
                      setText(t.slice(0, 8000));
                      setSample(undefined);
                    }
                  } catch {
                    /* clipboard permission denied: the textarea still accepts a normal paste */
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50"
              >
                <ClipboardPaste className="size-4" /> Paste
              </button>
              <ChecklistPicker value={checklist} saved={myChecklists} onChange={onChecklist} onNew={onNewChecklist} id="home-checklist" />
              <div className="flex-1" />
              <button
                onClick={start}
                disabled={!text.trim() || !!busy}
                className="inline-flex items-center gap-2 rounded-xl bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-ink-800 disabled:opacity-40"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                {busy ? busy : "Review message"}
              </button>
            </div>
            {error && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
                {error}
              </p>
            )}
          </div>
          <div data-tour="samples" className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-ink-500">Try a sample:</span>
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setText(s.text);
                  setSample(s);
                }}
                className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-ink-700 ring-1 ring-ink-200 hover:ring-ink-400"
              >
                {s.label}
              </button>
            ))}
            <button
              onClick={async () => {
                const res = await fetch("/samples/whatsapp-chat.zip");
                onImportChat([new File([await res.blob()], "WhatsApp Chat - Priya Mehta.zip", { type: "application/zip" })]);
              }}
              disabled={!!busy}
              data-tour="chat-sample"
              className="inline-flex items-center gap-1 rounded-full bg-wa-50 px-2.5 py-1 text-xs font-medium text-wa-700 ring-1 ring-wa-600/30 hover:ring-wa-600 disabled:opacity-50"
            >
              <MessageSquareText className="size-3.5" /> 2-week WhatsApp chat (2 voice notes)
            </button>
            <button
              onClick={onCall}
              disabled={!!busy}
              data-tour="call-sample"
              className="inline-flex items-center gap-1 rounded-full bg-ink-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-ink-800 disabled:opacity-50"
            >
              <PhoneCall className="size-3.5" /> Phone call with an author (live)
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <ol className="space-y-2">
            {[
              { Icon: MessageSquareText, t: "Paste or share the client's message", d: "Text, email, or a WhatsApp voice note (Hinglish works)." },
              { Icon: Send, t: "Ask on WhatsApp in one tap", d: "Ranked questions, with a/b/c options the client can just reply to." },
              { Icon: ArrowRight, t: "Paste the reply, watch the brief fill", d: "Each answer is quoted. Nothing is guessed." },
              { Icon: ShieldCheck, t: "Agree, then let Scope Shield watch", d: "“Can we also add…?” gets flagged as new work, with a polite reply." },
            ].map(({ Icon, t, d }, i) => (
              <li key={i} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-ink-200">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-sun-200 text-ink-900">
                  <Icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">{t}</p>
                  <p className="text-xs text-ink-600">{d}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="flex items-center gap-2 px-1 text-xs text-ink-500">
            <Smartphone className="size-4 shrink-0" /> Android: install BriefReady from the browser menu, then share WhatsApp messages and voice notes straight to it. iPhone: copy the message, then tap Paste.
          </p>
        </div>
      </div>

      {projects.length > 0 && (
        <div className="mt-10">
          <h2 className="text-sm font-bold text-ink-700">Your projects</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => {
              const r = readiness(p);
              return (
                <li key={p.id} className="group relative">
                  <button onClick={() => onOpen(p.id)} className="w-full rounded-2xl bg-white p-3 text-left ring-1 ring-ink-200 hover:ring-ink-400">
                    <p className="truncate pr-6 text-sm font-bold">{p.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {p.agreedAt ? "Agreed" : r.ready ? "Ready to quote" : `${r.settled}/${r.total} decided`} · {p.messages.length} messages · {timeAgo(p.updatedAt)}
                    </p>
                    <span className="mt-2 flex gap-0.5" aria-hidden>
                      {Array.from({ length: r.total }).map((_, i) => (
                        <span key={i} className={`h-1.5 flex-1 rounded-full ${i < r.settled ? "bg-mint-600" : "bg-ink-100"}`} />
                      ))}
                    </span>
                  </button>
                  <button
                    onClick={() => onDelete(p.id)}
                    className="absolute right-2 top-2 rounded-lg p-1 text-ink-500 opacity-0 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                    aria-label={`Delete ${p.title}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
