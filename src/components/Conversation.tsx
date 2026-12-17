"use client";

import { Check, Copy, FileAudio, Languages, Link2, Loader2, Mail, Mic, PhoneCall, Plus, Send, ShieldCheck, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { questionsForEmail, questionsForWhatsApp } from "@/lib/format";
import { messageOffsets, readiness, type Msg, type Project } from "@/lib/project";
import type { ScopeAsk, ScopeResult } from "@/lib/scope";
import type { Conflict, ReviewItem } from "@/lib/types";
import { timeAtOffset } from "@/lib/voice";
import { langName } from "@/lib/languages";
import { dayLabel } from "@/lib/chatimport";
import { Btn, KIND, timeAgo, type Kind } from "./ui";

export interface ConversationProps {
  project: Project;
  audioUrls: Record<string, string>;
  selected: string | null;
  onSelect: (id: string) => void;
  busy: string | null;
  onAddClient: (text: string) => void;
  onAddVoice: (file: File) => void;
  /** open the live call screen for this project */
  onCall: () => void;
  onSendQuestions: (channel: "link" | "whatsapp" | "email" | "copy") => void;
  /** send the brief through the answer link for the client to approve */
  onAskApproval: () => void;
  onEditQuestion: (id: string, text: string) => void;
  onRemoveQuestion: (id: string) => void;
  onAddQuestion: (text: string) => void;
  onSendReply: (msgId: string, text: string, channel: "whatsapp" | "copy") => void;
  onRename: (title: string) => void;
  /** demo helper: a scripted client message for sample projects */
  suggestion?: { label: string; text: string };
  onSendBrief: (channel: "whatsapp" | "copy") => void;
  onAgree: () => void;
}

/* ---------- what to do now ---------- */

function NextStep({
  stage,
  openCount,
  optionalCount,
  showOptional,
  onToggleOptional,
  onSendBrief,
  onAskApproval,
  onAgree,
  approvedBy,
}: {
  stage: "ask" | "waiting" | "ready" | "agreed";
  onAskApproval: () => void;
  approvedBy?: Project["approvedBy"];
  openCount: number;
  optionalCount: number;
  showOptional: boolean;
  onToggleOptional: () => void;
  onSendBrief: ConversationProps["onSendBrief"];
  onAgree: () => void;
}) {
  const box = "w-full rounded-2xl p-3.5 ring-1";
  if (stage === "ask") return null; // the "Ask the client" card below is the next step
  if (stage === "waiting")
    return (
      <div className={`${box} bg-white ring-ink-200`} role="status">
        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-500">Next step</p>
        <p className="mt-0.5 text-sm font-semibold">Waiting for the client to answer.</p>
        <p className="mt-0.5 text-xs text-ink-600">When they reply, paste it in the box below (or share it here from WhatsApp). The brief fills in from their answers.</p>
      </div>
    );
  if (stage === "ready")
    return (
      <div className={`${box} bg-mint-50 ring-mint-200`}>
        <p className="text-[11px] font-bold uppercase tracking-wide text-mint-800">Next step</p>
        <p className="mt-0.5 text-sm font-semibold">
          The brief is ready to quote. Send it to the client to approve.
        </p>
        <p className="mt-0.5 text-xs text-ink-600">
          They check each line in their own language and tap &ldquo;This is right&rdquo;, or mark what to change. Their approval is what protects you later.
          {openCount > 0 && ` ${openCount} small detail${openCount > 1 ? "s are" : " is"} still open; they can be settled while you work.`}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Btn variant="whatsapp" onClick={onAskApproval}>
            <Link2 className="size-4" /> Ask client to approve
          </Btn>
          <Btn onClick={() => onSendBrief("whatsapp")} title="The brief as a plain WhatsApp message">
            <Send className="size-4" /> Send as text
          </Btn>
          <Btn onClick={() => onSendBrief("copy")}>
            <Copy className="size-4" /> Copy
          </Btn>
          <Btn variant="dark" onClick={onAgree}>
            <ShieldCheck className="size-4" /> Client said OK: mark as agreed
          </Btn>
        </div>
        {optionalCount > 0 && (
          <button onClick={onToggleOptional} className="mt-2 text-xs font-semibold text-ink-600 underline underline-offset-2 hover:text-ink-900">
            {showOptional ? "Hide" : "Show"} {optionalCount} optional question{optionalCount > 1 ? "s" : ""}
          </button>
        )}
      </div>
    );
  return (
    <div className={`${box} bg-ink-900 text-white ring-ink-900`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-white/60">You&apos;re set</p>
      <p className="mt-0.5 text-sm font-semibold">
        {approvedBy
          ? `The client approved the brief on ${new Date(approvedBy.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}. Go build it.`
          : "The brief is agreed. Go build it."}
      </p>
      <p className="mt-0.5 text-xs text-white/75">
        Come back when the client messages again: paste it below and Scope Shield tells you if it&apos;s already agreed, a change, or new work you can charge for.
      </p>
    </div>
  );
}

/* ---------- highlighted text for one message ---------- */

function useSegments(text: string, offset: number | undefined, items: ReviewItem[], conflicts: Conflict[], selected: string | null) {
  return useMemo(() => {
    if (offset === undefined) return [{ text, id: null as string | null, kind: null as Kind | null, start: 0 }];
    const n = text.length;
    const owner: (string | null)[] = new Array(n).fill(null);
    const kind: (Kind | null)[] = new Array(n).fill(null);
    const prio: number[] = new Array(n).fill(0);
    const paint = (s: number, e: number, id: string, k: Kind, p: number) => {
      for (let i = Math.max(0, s - offset); i < Math.min(n, e - offset); i++) {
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
    const segs: { text: string; id: string | null; kind: Kind | null; start: number }[] = [];
    for (let i = 0; i < n; i++) {
      const last = segs[segs.length - 1];
      if (last && last.id === owner[i] && last.kind === kind[i]) last.text += text[i];
      else segs.push({ text: text[i], id: owner[i], kind: kind[i], start: i });
    }
    return segs;
  }, [text, offset, items, conflicts, selected]);
}

function scopeSegments(text: string, asks: ScopeAsk[]) {
  const segs: { text: string; ask: ScopeAsk | null }[] = [];
  let pos = 0;
  for (const a of asks) {
    if (a.span.start < pos) continue;
    if (a.span.start > pos) segs.push({ text: text.slice(pos, a.span.start), ask: null });
    segs.push({ text: text.slice(a.span.start, a.span.end), ask: a });
    pos = a.span.end;
  }
  if (pos < text.length) segs.push({ text: text.slice(pos), ask: null });
  return segs;
}

const SCOPE_META = {
  agreed: { label: "Already agreed", cls: "bg-mint-50 text-mint-800 ring-mint-200", mark: "bg-mint-200/70" },
  change: { label: "Changes the agreement", cls: "bg-sun-50 text-sun-900 ring-sun-200", mark: "bg-sun-200/80" },
  new: { label: "New work", cls: "bg-rose-50 text-rose-800 ring-rose-200", mark: "bg-rose-200/70" },
} as const;

/* ---------- bubbles ---------- */

function ClientBubble({
  msg,
  offset,
  project,
  audioUrl,
  selected,
  onSelect,
  onSendReply,
}: {
  msg: Msg;
  offset?: number;
  project: Project;
  audioUrl?: string;
  selected: string | null;
  onSelect: (id: string) => void;
  onSendReply: ConversationProps["onSendReply"];
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const segs = useSegments(msg.text, offset, project.items, project.conflicts, selected);

  const clickMark = (id: string, start: number) => {
    onSelect(id);
    if (msg.voice && audioRef.current) {
      const t = timeAtOffset(msg.text, msg.voice.words, start);
      if (t !== null) {
        audioRef.current.currentTime = Math.max(0, t - 0.3);
        void audioRef.current.play();
      }
    }
  };

  return (
    <div className="flex max-w-[88%] flex-col items-start gap-1.5 self-start">
      <div data-tour="message" className="rounded-2xl rounded-tl-md bg-white px-4 py-3 shadow-[0_1px_1px_rgba(0,0,0,0.06)] ring-1 ring-ink-100">
        <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold text-ink-500">
          <span>Client</span>
          <span aria-hidden>·</span>
          <span>{timeAgo(msg.at)}</span>
          {msg.kind === "later" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink-900 px-1.5 py-px text-[10px] text-white">
              <ShieldCheck className="size-3" /> After agreement
            </span>
          )}
          {msg.via === "call" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink-900 px-1.5 py-px text-[10px] text-white">
              <PhoneCall className="size-3" /> Phone call{msg.voice ? ` · ${Math.floor(msg.voice.seconds / 60)}:${String(Math.round(msg.voice.seconds % 60)).padStart(2, "0")}` : ""} · both voices
            </span>
          )}
          {msg.via === "link" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-wa-100 px-1.5 py-px text-[10px] text-wa-700">
              <Link2 className="size-3" /> Answer link{msg.lang && msg.lang !== "en-IN" ? ` · ${langName(msg.lang)}` : ""}
            </span>
          )}
        </div>
        {msg.voice && (
          <div className="mb-2 flex items-center gap-2">
            {audioUrl ? (
              <audio ref={audioRef} controls src={audioUrl} className="h-9 w-64 max-w-full" />
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-50 px-2 py-1 text-xs text-ink-600">
                <FileAudio className="size-3.5" /> {msg.via === "call" ? "Call" : "Voice note"} · {Math.round(msg.voice.seconds)} s (audio isn&apos;t saved, transcript is)
              </span>
            )}
          </div>
        )}
        {msg.scope ? (
          <p className="whitespace-pre-wrap text-[15px] leading-7 text-ink-900">
            {scopeSegments(msg.text, msg.scope.asks).map((s, i) =>
              s.ask ? (
                <mark key={i} className={`rounded px-0.5 text-inherit ${SCOPE_META[s.ask.kind].mark}`}>
                  {s.text}
                </mark>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )}
          </p>
        ) : (
          <p className="whitespace-pre-wrap text-[15px] leading-7 text-ink-900">
            {segs.map((s, i) =>
              s.id && s.kind ? (
                <mark
                  key={i}
                  id={`src-${s.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => clickMark(s.id!, s.start)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && clickMark(s.id!, s.start)}
                  aria-label={`${KIND[s.kind].label}: ${s.text}`}
                  className={`cursor-pointer rounded-[3px] px-0.5 text-inherit underline decoration-2 underline-offset-[5px] transition ${KIND[s.kind].mark} ${
                    s.id === selected ? `ring-2 ring-offset-1 ${KIND[s.kind].ring}` : ""
                  }`}
                >
                  {s.text}
                </mark>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )}
          </p>
        )}
        {msg.english && (
          <div className="mt-2 border-t border-ink-100 pt-2">
            <p className="mb-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-ink-500">
              <Languages className="size-3.5" /> In English (translation; quotes are checked against the original)
            </p>
            <p className="whitespace-pre-wrap text-sm leading-6 text-ink-700">{msg.english}</p>
          </div>
        )}
      </div>

      {msg.settled && msg.settled.length > 0 && (
        <div className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-mint-50 px-2.5 py-1 text-xs font-semibold text-mint-800 ring-1 ring-mint-200">
          <Check className="size-3.5" strokeWidth={3} /> This reply settled: {msg.settled.join(", ")}
        </div>
      )}

      {msg.scope && (
        <ScopeCard key={msg.id} msgId={msg.id} scope={msg.scope} onSendReply={onSendReply} />
      )}
    </div>
  );
}

function ScopeCard({ msgId, scope, onSendReply }: { msgId: string; scope: ScopeResult; onSendReply: ConversationProps["onSendReply"] }) {
  const [replyText, setReplyText] = useState(scope.reply);
  return (
    <div className="w-full rounded-2xl bg-white p-3 ring-1 ring-ink-200">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-600">
        <ShieldCheck className="size-4" /> Scope Shield
        <span className="font-normal normal-case tracking-normal text-ink-500">· checked against what the client agreed</span>
      </div>
      {scope.asks.length === 0 && <p className="text-sm text-ink-600">No new asks found in this message.</p>}
      <ul className="space-y-2">
        {scope.asks.map((a, i) => (
          <li key={i} className="rounded-xl bg-ink-50 p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${SCOPE_META[a.kind].cls}`}>{SCOPE_META[a.kind].label}</span>
              <span className="text-sm font-medium">{a.summary}</span>
            </div>
            <p className="mt-1 text-xs text-ink-600">{a.impact}</p>
            {a.briefQuote && (
              <p className="mt-1 text-xs text-ink-500">
                Agreed earlier: <span className="font-mono text-ink-700">&ldquo;{a.briefQuote}&rdquo;</span>
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-xl border border-dashed border-ink-300 p-2.5">
        <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-ink-500">
          <Sparkles className="size-3.5" /> Suggested reply (edit before sending)
        </div>
        <textarea
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          rows={3}
          className="field-sizing-content w-full resize-none rounded-lg bg-transparent text-sm outline-none"
          aria-label="Suggested reply"
        />
        <div className="mt-2 flex gap-2">
          <Btn variant="whatsapp" onClick={() => onSendReply(msgId, replyText, "whatsapp")}>
            <Send className="size-4" /> Send on WhatsApp
          </Btn>
          <Btn onClick={() => onSendReply(msgId, replyText, "copy")}>
            <Copy className="size-4" /> Copy
          </Btn>
        </div>
      </div>
    </div>
  );
}

function MeBubble({ msg }: { msg: Msg }) {
  return (
    <div className="max-w-[85%] self-end rounded-2xl rounded-tr-md bg-wa-100 px-4 py-3 shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
      <div className="mb-1 flex items-center justify-end gap-1.5 text-[11px] font-semibold text-wa-700">
        {msg.kind === "questions" ? "Questions sent" : "You"} · {timeAgo(msg.at)}
        <Check className="size-3.5" strokeWidth={3} />
      </div>
      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink-900">{msg.text.replace(/https?:\/\/\S+\/answer#\S+/g, "🔗 answer link")}</p>
    </div>
  );
}

/* ---------- main ---------- */

export default function Conversation(props: ConversationProps) {
  const { project, busy } = props;
  const [draft, setDraft] = useState("");
  const [newQ, setNewQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const offsets = useMemo(() => messageOffsets(project), [project]);
  const agreed = !!project.agreedAt;
  const lastQuestionsAt = [...project.messages].reverse().find((m) => m.kind === "questions")?.at ?? 0;
  const lastClientAt = [...project.messages].reverse().find((m) => m.from === "client")?.at ?? 0;
  const r = readiness(project);
  const [showOptional, setShowOptional] = useState(false);
  const askPending = !agreed && !!project.review && project.questions.length > 0 && lastClientAt > lastQuestionsAt;
  // Once the brief is ready, remaining questions are optional: the next step is to confirm the brief.
  const showAsk = askPending && (!r.ready || showOptional);
  const waiting = !agreed && !r.ready && !!project.review && lastQuestionsAt > lastClientAt;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [project.messages.length, busy]);

  const submit = () => {
    if (!draft.trim() || busy) return;
    props.onAddClient(draft.trim());
    setDraft("");
  };

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-ink-200">
      <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-2.5">
        <input
          value={project.title}
          onChange={(e) => props.onRename(e.target.value)}
          aria-label="Project name"
          className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-[15px] font-bold outline-none hover:bg-ink-50 focus:bg-ink-50"
        />
        {agreed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-ink-900 px-2.5 py-1 text-[11px] font-semibold text-white">
            <ShieldCheck className="size-3.5" />{" "}
            {project.approvedBy
              ? `Approved by client · ${new Date(project.approvedBy.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
              : "Agreed · Scope Shield on"}
          </span>
        ) : (
          <span className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-semibold text-ink-700">Gathering details</span>
        )}
      </header>

      <div className="chat-bg flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-4 sm:px-5">
        {project.messages.map((m, i) => [
          project.imported && (i === 0 || dayLabel(project.messages[i - 1].at) !== dayLabel(m.at)) && (
            <div key={`d-${m.id}`} className="self-center rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-ink-600 shadow-sm ring-1 ring-ink-100">
              {new Date(m.at).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
            </div>
          ),
          m.from === "client" ? (
            <ClientBubble
              key={m.id}
              msg={m}
              offset={offsets[m.id]}
              project={project}
              audioUrl={props.audioUrls[m.id]}
              selected={props.selected}
              onSelect={props.onSelect}
              onSendReply={props.onSendReply}
            />
          ) : (
            <MeBubble key={m.id} msg={m} />
          ),
        ])}

        {busy && (
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-white px-3 py-1.5 text-sm text-ink-600 ring-1 ring-ink-200" role="status">
            <Loader2 className="size-4 animate-spin" /> {busy}
          </div>
        )}

        {!busy && project.review && (
          <NextStep
            stage={agreed ? "agreed" : r.ready ? "ready" : waiting ? "waiting" : "ask"}
            openCount={r.total - r.settled}
            optionalCount={askPending ? project.questions.length : 0}
            showOptional={showOptional}
            onToggleOptional={() => setShowOptional((v) => !v)}
            onSendBrief={props.onSendBrief}
            onAskApproval={props.onAskApproval}
            onAgree={props.onAgree}
            approvedBy={project.approvedBy}
          />
        )}

        {showAsk && !busy && (
          <div className="self-end w-full max-w-[92%] rounded-2xl bg-white p-3 ring-2 ring-wa-600/30 sm:max-w-[85%]">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold">{r.ready ? "Optional questions" : "Ask the client"}</h2>
              <span className="text-[11px] text-ink-500">most important first · edit freely</span>
            </div>
            <ol className="space-y-2">
              {project.questions.map((q, i) => (
                <li key={q.id} className="group flex items-start gap-2">
                  <span className="mt-1 w-4 text-right text-xs font-bold text-ink-500">{i + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <textarea
                      value={q.text}
                      rows={1}
                      onChange={(e) => props.onEditQuestion(q.id, e.target.value)}
                      aria-label={`Question ${i + 1}`}
                      className="field-sizing-content w-full resize-none rounded-md px-1 py-0.5 text-sm outline-none hover:bg-ink-50 focus:bg-ink-50"
                    />
                    {q.options.length > 0 && (
                      <div className="flex flex-wrap gap-1 px-1">
                        {q.options.map((o, j) => (
                          <span key={j} className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] text-ink-700">
                            ({"abcd"[j]}) {o}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => props.onRemoveQuestion(q.id)}
                    className="rounded p-0.5 text-ink-500 opacity-0 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                    aria-label={`Remove question ${i + 1}`}
                  >
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (newQ.trim()) props.onAddQuestion(newQ.trim());
                setNewQ("");
              }}
            >
              <input
                value={newQ}
                onChange={(e) => setNewQ(e.target.value)}
                placeholder="Add your own question"
                className="min-w-0 flex-1 rounded-lg border border-ink-200 px-2 py-1 text-sm outline-none focus:border-ink-400"
              />
              <button className="rounded-lg bg-ink-100 px-2 text-ink-700 hover:bg-ink-200" aria-label="Add question">
                <Plus className="size-4" />
              </button>
            </form>
            <div data-tour="answer-link" className="mt-3 rounded-xl bg-wa-50 p-2.5 ring-1 ring-wa-600/20">
              <Btn variant="whatsapp" onClick={() => props.onSendQuestions("link")}>
                <Link2 className="size-4" /> Send answer link
              </Btn>
              <p className="mt-1.5 text-xs text-ink-600">
                The client answers on their phone, one question at a time, in Hindi, Gujarati or 9 other languages. They tap an option or speak. Their answers come straight back into this project.
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs text-ink-500">Or send as text:</span>
              <Btn onClick={() => props.onSendQuestions("whatsapp")} title={questionsForWhatsApp(project.questions)}>
                <Send className="size-4" /> WhatsApp
              </Btn>
              <Btn onClick={() => props.onSendQuestions("email")} title={questionsForEmail(project.questions, project.review?.projectTypeLabel ?? "project")}>
                <Mail className="size-4" /> Email
              </Btn>
              <Btn onClick={() => props.onSendQuestions("copy")}>
                <Copy className="size-4" /> Copy
              </Btn>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="border-t border-ink-100 bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {props.suggestion && !busy && (
          <button
            type="button"
            onClick={() => setDraft(props.suggestion!.text)}
            className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sun-200 px-3 py-1 text-xs font-semibold text-ink-900 hover:bg-sun-300"
          >
            <Sparkles className="size-3.5" /> {props.suggestion.label}
          </button>
        )}
        <label htmlFor="composer" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
          {agreed ? "New message from the client? Scope Shield will check it against the agreement." : "Got the client's reply? Paste it to fill in the brief."}
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="composer"
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 6000))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
            }}
            rows={2}
            placeholder={agreed ? 'e.g. "Can we also add a blog and a Hindi version?"' : 'e.g. "1b, pay on pickup, just live status updates is fine"'}
            className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-ink-200 bg-ink-50 px-3 py-2.5 text-[15px] outline-none focus:border-ink-400 focus:bg-white"
          />
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav,.aac"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) props.onAddVoice(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={!!busy}
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-ink-200 text-ink-700 hover:bg-ink-50 disabled:opacity-50"
            aria-label="Add a voice note"
            title="Add a voice note (WhatsApp .opus, .m4a, .mp3)"
          >
            <Mic className="size-5" />
          </button>
          <button
            type="button"
            onClick={props.onCall}
            disabled={!!busy}
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-ink-200 text-ink-700 hover:bg-ink-50 disabled:opacity-50"
            aria-label="Live call with the client"
            title="On a call with the client? BriefReady listens and ticks off decisions as they're said."
          >
            <PhoneCall className="size-5" />
          </button>
          <button
            type="submit"
            disabled={!draft.trim() || !!busy}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink-900 text-white hover:bg-ink-800 disabled:opacity-40"
            aria-label={agreed ? "Check with Scope Shield" : "Add client reply"}
          >
            {agreed ? <ShieldCheck className="size-5" /> : <Send className="size-5" />}
          </button>
        </div>
      </form>
    </section>
  );
}

