"use client";

import { Compass, FileText, MessagesSquare, MonitorSmartphone, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { briefForClient, questionsForEmail, questionsForWhatsApp } from "@/lib/format";
import {
  briefMessages,
  combinedText,
  loadProjects,
  mailLink,
  newProject,
  readiness,
  titleFrom,
  saveProjects,
  settledSlots,
  uid,
  whatsappLink,
  type Msg,
  type Project,
} from "@/lib/project";
import { checklistOf } from "@/lib/checklist";
import { checklistBody, loadChecklists, saveChecklists, type SavedChecklist } from "@/lib/mychecklists";
import { SAMPLES, type Sample } from "@/lib/samples";
import type { ScopeResult } from "@/lib/scope";
import type { Checklist, Label, Review } from "@/lib/types";
import { transcribe } from "@/lib/voice";
import BriefPanel, { useBriefView } from "./BriefPanel";
import type { ChatImportChoice } from "./ChatImport";
import { dayKey, dayLabel, parseChat, readExport, type ParsedChat } from "@/lib/chatimport";
import { addToTimeline, chatToMessages, dateConflicts, reviewSteps } from "@/lib/chatproject";
import type { Transcript } from "@/lib/voice";
import Conversation from "./Conversation";
import Home from "./Home";
import type { CallResult } from "./CallMode";
import dynamic from "next/dynamic";

// Opened on a click by some visitors only: loaded then, not with the first page
const ChecklistBuilder = dynamic(() => import("./ChecklistBuilder"));
const ChatImport = dynamic(() => import("./ChatImport"));
const CallMode = dynamic(() => import("./CallMode"));
const SendToDevice = dynamic(() => import("./SendToDevice"));
const tour = () => import("./tour");
import { unpackProject } from "@/lib/transfer";
import { findReplyCode, packAsk, replyToMessage, unpackReply, type ReplyLink } from "@/lib/answerlink";
import type { Picked } from "@/lib/review";
import { Logo, copyText } from "./ui";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong. Please try again.");
  return data as T;
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [justSettled, setJustSettled] = useState<string[]>([]);
  const [tab, setTab] = useState<"chat" | "brief">("chat");
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [myChecklists, setMyChecklists] = useState<SavedChecklist[]>([]);
  /** where a new checklist goes once saved: the Home picker, or the open project */
  const [building, setBuilding] = useState<null | "home" | "project">(null);
  /** a WhatsApp export waiting for "who is the client?" */
  const [importing, setImporting] = useState<{ chat: ParsedChat; files: Record<string, File>; fileName: string } | null>(null);
  const [homeChecklist, setHomeChecklist] = useState<Checklist | undefined>();
  /** live call screen: for a new project (null) or the open one */
  const [calling, setCalling] = useState<null | { projectId: string | null }>(null);
  const loaded = useRef(false);
  /** latest projects, for callbacks that run after an await */
  const projectsRef = useRef<Project[]>([]);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  const active = projects.find((p) => p.id === activeId) ?? null;
  const sample = useMemo(() => SAMPLES.find((s) => s.id === active?.sampleId), [active?.sampleId]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2200);
  };

  const update = useCallback((id: string, fn: (p: Project) => Project) => {
    setProjects((ps) => ps.map((p) => (p.id === id ? { ...fn(p), updatedAt: Date.now() } : p)));
  }, []);

  /* ---------- review loop ---------- */

  const runReview = useCallback(
    async (project: Project, replyMsgId?: string, keepQuestions?: Project["questions"], link?: { picked: Picked[]; asked: string[] }) => {
      setBusy(replyMsgId ? "Reading the reply and updating the brief…" : "Reading the message…");
      setError(null);
      try {
        const review = await postJson<Review>("/api/review", {
          messages: briefMessages(project).map((m) => m.text),
          asked: link?.asked ?? project.questions.map((q) => q.text),
          picked: link?.picked,
          ...checklistBody(project.checklist),
        });
        const before = settledSlots(project.items);
        const after = settledSlots(review.items);
        const labels = Object.fromEntries(checklistOf(review).slots.map((s) => [s.id, s.label]));
        const newly = [...after].filter((s) => !before.has(s)).map((s) => labels[s]).filter(Boolean);
        update(project.id, (p) => ({
          ...p,
          review,
          items: review.items,
          // a conflict between messages from different days names the dates
          ...(() => {
            const dated = dateConflicts(review, project.messages);
            return { questions: keepQuestions?.length ? keepQuestions : dated.questions, conflicts: dated.conflicts };
          })(),
          ...(project.imported ? { timeline: addToTimeline(project.timeline ?? [], review, project.messages) } : {}),
          messages: replyMsgId ? p.messages.map((m) => (m.id === replyMsgId ? { ...m, settled: newly } : m)) : p.messages,
        }));
        if (replyMsgId && newly.length) {
          setJustSettled(newly);
          setTimeout(() => setJustSettled([]), 2600);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
        flash(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setBusy(null);
      }
    },
    [update],
  );

  /** Opens a project that arrived in an "Open on another device" link. */
  const importPacked = useCallback(
    async (code: string) => {
      try {
        const d = await unpackProject(code);
        const now = Date.now();
        const p: Project = {
          id: uid("p"),
          title: d.t,
          createdAt: now,
          updatedAt: now,
          messages: d.m.map(([from, kind, text, at]) => ({ id: uid("m"), from, kind, text, at })),
          review: null,
          items: [],
          questions: [],
          conflicts: [],
          briefEdits: d.e ?? {},
          userNotes: d.n ?? [],
          hidden: d.h ?? [],
          agreedAt: d.a,
          agreedBrief: d.ab,
          sampleId: d.s,
        };
        setProjects((ps) => [p, ...ps]);
        setActiveId(p.id);
        setTab("chat");
        flash("Project opened from your other device");
        const keep = d.q.map(([text, options, priority]) => ({ id: uid("q"), text, options, priority }));
        await runReview(p, undefined, keep);
        // re-check later messages with Scope Shield
        for (const m of p.messages.filter((x) => x.kind === "later")) {
          setBusy("Re-checking later messages with Scope Shield…");
          try {
            const scope = await postJson<ScopeResult>("/api/scope", { agreedText: combinedText(p), brief: p.agreedBrief ?? "", message: m.text });
            update(p.id, (q) => ({ ...q, messages: q.messages.map((x) => (x.id === m.id ? { ...x, scope } : x)) }));
          } catch {
            /* keep the message without the check */
          } finally {
            setBusy(null);
          }
        }
      } catch (e) {
        flash(e instanceof Error ? e.message : "Couldn't open that link.");
      }
    },
    [runReview, update],
  );

  const start = useCallback(
    (text: string, s?: Sample, voice?: Msg["voice"], audioUrl?: string, extra?: { via?: Msg["via"]; title?: string; checklist?: Checklist }) => {
      const first: Msg = { id: uid("m"), from: "client", kind: "request", text, at: Date.now(), voice, ...(extra?.via ? { via: extra.via } : {}) };
      const base = newProject(first);
      const p = { ...base, title: extra?.title ?? base.title, sampleId: s?.id, checklist: extra?.checklist ?? homeChecklist };
      setProjects((ps) => [p, ...ps]);
      setActiveId(p.id);
      setTab("chat");
      setSelected(null);
      if (audioUrl) setAudioUrls((a) => ({ ...a, [first.id]: audioUrl }));
      void runReview(p);
    },
    [runReview, homeChecklist],
  );

  /** Re-check the open project against another checklist. */
  const changeChecklist = useCallback(
    (cl: Checklist | undefined) => {
      if (!active) return;
      const next = { ...active, checklist: cl, briefEdits: {} };
      update(active.id, () => next);
      void runReview(next);
    },
    [active, runReview, update],
  );

  const saveChecklist = useCallback(
    (c: SavedChecklist) => {
      setMyChecklists((list) => {
        const next = [c, ...list];
        saveChecklists(next);
        return next;
      });
      if (building === "project") changeChecklist(c);
      else setHomeChecklist(c);
      flash(`Checklist "${c.label}" saved in this browser`);
    },
    [building, changeChecklist],
  );

  const transcribeFile = useCallback(async (file: File) => {
    setBusy("Listening to the voice note…");
    setError(null);
    try {
      const t = await transcribe(file, (done, total) => total > 1 && setBusy(`Listening to the voice note… ${Math.min(done + 1, total)}/${total}`));
      return { t, url: URL.createObjectURL(file) };
    } catch (e) {
      const m = e instanceof Error ? e.message : "Couldn't read that voice note.";
      setError(m);
      flash(m);
      setBusy(null);
      return null;
    }
  }, []);

  const startVoice = useCallback(
    async (file: File) => {
      const r = await transcribeFile(file);
      if (r) start(r.t.text, undefined, { words: r.t.words, seconds: r.t.seconds, fileName: file.name }, r.url);
    },
    [start, transcribeFile],
  );

  /** Reads a WhatsApp export (.txt, or .zip with voice notes) and asks who the client is. */
  const openExport = useCallback(async (file: File, extra: Record<string, File> = {}) => {
    setError(null);
    try {
      const read = await readExport(file);
      const { text } = read;
      const files = { ...extra, ...read.files };
      const chat = parseChat(text);
      if (chat.messages.length < 2) throw new Error("This doesn't look like a WhatsApp chat export. In WhatsApp, open the chat, tap ⋮ › More › Export chat.");
      setImporting({ chat, files, fileName: file.name });
    } catch (e) {
      const m = e instanceof Error ? e.message : "Couldn't read that file.";
      setError(m);
      flash(m);
    }
  }, []);

  /**
   * Imports the chat as a project. The whole chat is reviewed first (this fixes the checklist), then
   * each earlier day on its own, so every decision gets a dated history: "Budget: 15k (1 Dec) → 20k (8 Dec)".
   */
  const runImport = useCallback(
    async ({ client, startKey }: ChatImportChoice) => {
      if (!importing) return;
      const { chat, files } = importing;
      setImporting(null);
      setError(null);

      // 1. the client's voice notes in the export
      const notes = chat.messages.filter((m) => m.sender === client && dayKey(m.at) >= startKey && m.media?.kind === "audio" && m.media.file && files[m.media.file]);
      const transcripts: Record<string, Transcript> = {};
      const urls: Record<string, string> = {};
      for (const [i, m] of notes.entries()) {
        setBusy(`Listening to voice note ${i + 1} of ${notes.length}…`);
        const f = files[m.media!.file!];
        try {
          transcripts[f.name] = await transcribe(f);
          urls[f.name] = URL.createObjectURL(f);
        } catch {
          /* keep going without this one */
        }
      }

      // 2. the project
      const msgs = chatToMessages(chat, client, startKey, transcripts);
      const first = msgs.find((m) => m.from === "client");
      if (!first) {
        setBusy(null);
        flash(`No messages from ${client} after that date.`);
        return;
      }
      const p: Project = {
        ...newProject(first),
        title: `${titleFrom(first.text)} · ${client}`,
        messages: msgs,
        checklist: homeChecklist,
        imported: { client, from: msgs[0].at, to: msgs[msgs.length - 1].at, format: chat.format },
        timeline: [],
      };
      setAudioUrls((a) => ({ ...a, ...Object.fromEntries(msgs.filter((m) => m.voice?.fileName && urls[m.voice.fileName]).map((m) => [m.id, urls[m.voice!.fileName!]])) }));
      setProjects((ps) => [p, ...ps]);
      setActiveId(p.id);
      setTab("chat");
      setSelected(null);

      // 3. day by day
      const steps = reviewSteps(msgs);
      const call = (i: number, body: object) =>
        postJson<Review>("/api/review", { messages: steps[i].messages.map((m) => m.text), asked: steps[i].asked, ...body });
      try {
        setBusy(`Reading the whole chat (${steps.length} day${steps.length > 1 ? "s" : ""})…`);
        const last = await call(steps.length - 1, checklistBody(p.checklist));
        const body = p.checklist ? checklistBody(p.checklist) : { type: last.projectType };
        const results: (Review | null)[] = new Array(steps.length).fill(null);
        results[steps.length - 1] = last;
        let done = 0;
        const queue = steps.slice(0, -1).map((_, i) => i);
        const worker = async () => {
          for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
            setBusy(`Building the decision timeline: ${dayLabel(steps[i].at)} (${++done} of ${steps.length - 1})…`);
            results[i] = await call(i, body).catch(() => null);
          }
        };
        await Promise.all([worker(), worker(), worker()]);
        let timeline = p.timeline ?? [];
        for (const [i, r] of results.entries()) if (r) timeline = addToTimeline(timeline, r, msgs.filter((m) => m.from !== "client" || dayKey(m.at) <= steps[i].day));
        const dated = dateConflicts(last, msgs);
        update(p.id, (x) => ({ ...x, review: last, items: last.items, questions: dated.questions, conflicts: dated.conflicts, timeline }));
        const changed = new Set(timeline.map((t) => t.slot)).size < timeline.length;
        flash(`Chat imported: ${steps.length} day${steps.length > 1 ? "s" : ""} reviewed${changed ? ", with decisions that changed over time" : ""}.`);
      } catch (e) {
        const m = e instanceof Error ? e.message : "Couldn't review the chat.";
        setError(m);
        flash(m);
      } finally {
        setBusy(null);
      }
    },
    [importing, homeChecklist, update],
  );

  /** Scope Shield: checks a message sent after agreement against what was agreed. */
  const checkScope = useCallback(
    async (project: Project, msg: Msg) => {
      setBusy("Scope Shield is checking this against the agreement…");
      try {
        const scope = await postJson<ScopeResult>("/api/scope", {
          agreedText: combinedText(project),
          brief: project.agreedBrief ?? "",
          message: msg.english ?? msg.text,
        });
        update(project.id, (p) => ({ ...p, messages: p.messages.map((m) => (m.id === msg.id ? { ...m, scope } : m)) }));
      } catch (e) {
        flash(e instanceof Error ? e.message : "Couldn't check that message.");
      } finally {
        setBusy(null);
      }
    },
    [update],
  );

  /** The client's answers from the answer link: a tapped return link, or the WhatsApp message pasted in. */
  const applyReply = useCallback(
    async (code: string, list?: Project[]) => {
      let r: ReplyLink;
      try {
        r = await unpackReply(code);
      } catch (e) {
        flash(e instanceof Error ? e.message : "Couldn't read those answers.");
        return;
      }
      const p = (list ?? projectsRef.current).find((x) => x.id === r.pid);
      if (!p) {
        flash("These answers are for a project that isn't saved in this browser. Open the link on the device you sent the questions from.");
        return;
      }
      setActiveId(p.id);
      setTab("chat");
      if (p.messages.some((m) => m.replyAt === r.at)) {
        flash("These answers are already in the project.");
        return;
      }
      const asked = p.linkQuestions ?? p.questions;
      const { text, english, picked } = replyToMessage(r, asked);
      const now = Date.now();
      let next: Project = p;
      let msg: Msg | null = null;
      if (text) {
        msg = {
          id: uid("m"),
          from: "client",
          kind: p.agreedAt ? "later" : "reply",
          text,
          at: now,
          via: "link",
          lang: r.lang,
          english: english || undefined,
          replyAt: r.at,
        };
        next = { ...next, messages: [...next.messages, msg] };
      }
      const approved = !!r.approval?.ok;
      if (approved) {
        next = {
          ...next,
          agreedAt: next.agreedAt ?? now,
          agreedBrief: next.approvalBrief ?? next.agreedBrief,
          approvedBy: { at: r.at, lang: r.lang },
          messages: [...next.messages, { id: uid("m"), from: "client", kind: "note", text: "✅ Approved the brief.", at: now, via: "link", lang: r.lang, replyAt: r.at }],
        };
      }
      update(p.id, () => next);
      if (approved) flash("The client approved the brief. Scope Shield is on.");
      else if (r.approval) flash("The client asked for changes to the brief.");
      if (!msg) return;
      if (p.agreedAt) await checkScope(next, msg);
      else await runReview(next, msg.id, undefined, { picked, asked: asked.map((q) => q.text) });
    },
    [checkScope, runReview, update],
  );

  const addClient = useCallback(
    async (text: string, voice?: Msg["voice"], audioUrl?: string, via?: Msg["via"]) => {
      if (!active) return;
      const code = findReplyCode(text);
      if (code) {
        await applyReply(code);
        return;
      }
      const msg: Msg = { id: uid("m"), from: "client", kind: active.agreedAt ? "later" : "reply", text, at: Date.now(), voice, ...(via ? { via } : {}) };
      if (audioUrl) setAudioUrls((a) => ({ ...a, [msg.id]: audioUrl }));
      const next: Project = { ...active, messages: [...active.messages, msg] };
      update(active.id, () => next);
      if (!active.agreedAt) {
        void runReview(next, msg.id);
        return;
      }
      await checkScope(active, msg);
    },
    [active, applyReply, checkScope, runReview, update],
  );

  const addVoice = useCallback(
    async (file: File) => {
      const r = await transcribeFile(file);
      if (r) void addClient(r.t.text, { words: r.t.words, seconds: r.t.seconds, fileName: file.name }, r.url);
    },
    [addClient, transcribeFile],
  );

  /** The call becomes a client message: on a new project, or added to the open one. */
  const endCall = useCallback(
    (r: CallResult) => {
      const forProject = calling?.projectId;
      setCalling(null);
      const voice = { words: r.words, seconds: r.seconds, fileName: "call.wav" };
      const url = URL.createObjectURL(r.audio);
      if (forProject) {
        void addClient(r.text, voice, url, "call");
        return;
      }
      const day = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const what = r.typeLabel && r.typeLabel !== "Other" ? r.typeLabel.split(" / ")[0] : "Client";
      start(r.text, undefined, voice, url, { via: "call", title: `${what} call · ${day}`});
    },
    [addClient, calling, start],
  );

  /* ---------- sending ---------- */

  const appendMe = (kind: Msg["kind"], text: string) => {
    if (!active) return;
    update(active.id, (p) => ({ ...p, messages: [...p.messages, { id: uid("m"), from: "me", kind, text, at: Date.now() }] }));
  };

  const sendQuestions = async (channel: "whatsapp" | "email" | "copy") => {
    if (!active?.review) return;
    const wa = questionsForWhatsApp(active.questions);
    if (channel === "whatsapp") window.open(whatsappLink(wa), "_blank", "noopener");
    if (channel === "email") {
      const body = questionsForEmail(active.questions, active.review.projectTypeLabel).replace(/^Subject:.*\n\n/, "");
      window.location.href = mailLink("A few questions before we start", body);
    }
    if (channel === "copy") flash((await copyText(wa)) ? "Questions copied" : "Couldn't copy");
    appendMe("questions", wa);
  };

  /** One WhatsApp message with a link: the client answers on their phone, in their language. */
  const sendAnswerLink = async () => {
    if (!active?.review || !active.questions.length) return;
    const qs = active.questions;
    const code = await packAsk({
      v: 1,
      k: "ask",
      pid: active.id,
      t: active.title,
      l: active.review.projectTypeLabel,
      q: qs.map((q) => ({ id: q.id, text: q.text, options: q.options })),
      at: Date.now(),
    });
    const n = qs.length;
    const text = `Hi! I have ${n} quick question${n > 1 ? "s" : ""} about "${active.title}" before I start. Tap to answer in your language. You can tap an option or answer by voice, it takes 2 minutes:\n${window.location.origin}/answer#${code}`;
    window.open(whatsappLink(text), "_blank", "noopener");
    update(active.id, (p) => ({ ...p, linkQuestions: qs, messages: [...p.messages, { id: uid("m"), from: "me", kind: "questions", text, at: Date.now() }] }));
  };

  /** Sends the brief through the answer link: the client checks each line and approves it, or flags a line. */
  const askApproval = async () => {
    if (!active?.review || !briefView) return;
    const lines: [string, string][] = briefView.fields.filter((f) => f.display).map((f) => [f.label, f.display!]);
    const code = await packAsk({
      v: 1,
      k: "ask",
      pid: active.id,
      t: active.title,
      l: active.review.projectTypeLabel,
      q: [],
      b: lines,
      o: briefView.fields.filter((f) => !f.display).map((f) => f.label),
      // eslint-disable-next-line react-hooks/purity -- runs on click, not during render
      at: Date.now(),
    });
    const text = `Here's the brief for "${active.title}". Please check each line and tap "Yes, this is right", or mark what needs changing:\n${window.location.origin}/answer#${code}`;
    window.open(whatsappLink(text), "_blank", "noopener");
    update(active.id, (p) => ({ ...p, approvalBrief: briefView.exportText(false), messages: [...p.messages, { id: uid("m"), from: "me", kind: "note", text, at: Date.now() }] }));
  };

  const sendReply = async (msgId: string, text: string, channel: "whatsapp" | "copy") => {
    if (channel === "whatsapp") window.open(whatsappLink(text), "_blank", "noopener");
    else flash((await copyText(text)) ? "Reply copied" : "Couldn't copy");
    appendMe("note", text);
    void msgId;
  };

  /* ---------- brief actions ---------- */

  const briefView = useBriefView(active ?? ({ review: null } as unknown as Project));

  const sendBrief = async (channel: "whatsapp" | "copy") => {
    if (!active?.review || !briefView) return;
    const text = briefForClient(active.review.projectTypeLabel, briefView.fields);
    if (channel === "whatsapp") window.open(whatsappLink(text), "_blank", "noopener");
    else flash((await copyText(text)) ? "Brief copied" : "Couldn't copy");
    appendMe("note", text);
  };

  const agree = () => {
    if (!active || !briefView) return;
    const r = readiness(active);
    if (!r.ready && !window.confirm(`These are still open: ${r.blockingOpen.join(", ")}. Mark the brief as agreed anyway?`)) return;
    update(active.id, (p) => ({ ...p, agreedAt: Date.now(), agreedBrief: briefView.exportText(false) }));
    flash("Brief agreed. Scope Shield now checks new client messages.");
    setTab("chat");
  };

  const relabel = (id: string, label: Label, note?: string) =>
    active &&
    update(active.id, (p) => ({
      ...p,
      items: p.items.map((i) =>
        i.id === id ? { ...i, label, ...(label === "confirmed" && note ? { source: "user" as const, reason: `Confirmed by you: ${note}` } : {}) } : i,
      ),
    }));

  /* ---------- load, persist, share target ---------- */

  /* eslint-disable react-hooks/set-state-in-effect -- localStorage and share params only exist after hydration */
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const ps = loadProjects();
    setProjects(ps);
    setMyChecklists(loadChecklists());
    const hash = window.location.hash;
    if (hash.startsWith("#p=")) {
      window.history.replaceState(null, "", "/");
      void importPacked(hash.slice(3));
    }
    if (hash.startsWith("#r=")) {
      window.history.replaceState(null, "", "/");
      void applyReply(hash.slice(3), ps);
    }
    const params = new URLSearchParams(window.location.search);
    const shared = [params.get("title"), params.get("text"), params.get("url")].filter(Boolean).join("\n").trim();
    if (params.has("shared")) {
      window.history.replaceState(null, "", "/");
      void (async () => {
        try {
          const cache = await caches.open("briefready-share");
          const chatRes = await cache.match("/shared/chat");
          if (chatRes) {
            // an exported chat shared from WhatsApp, with its voice notes
            const n = Number((await (await cache.match("/shared/chat-audio-count"))?.text()) || 0);
            const extra: Record<string, File> = {};
            for (let i = 0; i < n; i++) {
              const r = await cache.match(`/shared/chat-audio/${i}`);
              if (!r) continue;
              const name = r.headers.get("x-name") || `voice-${i}.opus`;
              extra[name] = new File([await r.blob()], name, { type: r.headers.get("content-type") || "audio/ogg" });
              await cache.delete(`/shared/chat-audio/${i}`);
            }
            const name = chatRes.headers.get("x-name") || "WhatsApp Chat.txt";
            const chatFile = new File([await chatRes.blob()], name, { type: chatRes.headers.get("content-type") || "text/plain" });
            await cache.delete("/shared/chat");
            await cache.delete("/shared/chat-audio-count");
            await cache.delete("/shared/text");
            void openExport(chatFile, extra);
            return;
          }
          const textRes = await cache.match("/shared/text");
          const audioRes = await cache.match("/shared/audio");
          const sharedText = textRes ? await textRes.text() : "";
          await cache.delete("/shared/text");
          await cache.delete("/shared/audio");
          if (audioRes) {
            const blob = await audioRes.blob();
            const name = audioRes.headers.get("x-name") || "voice-note.ogg";
            void startVoice(new File([blob], name, { type: blob.type }));
          } else if (sharedText.trim()) start(sharedText.trim());
        } catch {
          flash("Couldn't open the shared item.");
        }
      })();
    } else if (shared) {
      window.history.replaceState(null, "", "/");
      start(shared);
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (loaded.current) saveProjects(projects);
  }, [projects]);

  // A return link opened while BriefReady is already open in this tab only changes the hash.
  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash;
      if (!hash.startsWith("#r=")) return;
      window.history.replaceState(null, "", "/");
      void applyReply(hash.slice(3));
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [applyReply]);

  const selectItem = (id: string) => {
    setSelected((cur) => (cur === id ? null : id));
    document.getElementById(`src-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  /* ---------- render ---------- */

  const suggestion =
    active && sample
      ? !active.agreedAt && sample.reply && !active.messages.some((m) => m.kind === "reply")
        ? { label: "Use the sample client reply", text: sample.reply }
        : active.agreedAt && sample.later && !active.messages.some((m) => m.kind === "later")
          ? { label: "Use a sample “can we also…” message", text: sample.later }
          : undefined
      : undefined;

  // The first review this browser opens: a 3-stop tour of the marks, the brief and the answer link
  const reviewed = !!active?.review && !busy;
  useEffect(() => {
    if (!reviewed) return;
    const t = setTimeout(() => void tour().then((m) => m.autoTour("project", '[data-tour="answer-link"]')), 900);
    return () => clearTimeout(t);
  }, [reviewed, active?.id]);

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-ink-200 bg-white/90 px-4 py-2.5 backdrop-blur">
        <button onClick={() => setActiveId(null)} className="flex items-baseline gap-2">
          <Logo className="text-xl" />
          <span className="hidden text-xs text-ink-500 sm:inline">No quote, no claim.</span>
          <span className="sr-only">, home</span>
        </button>
        <div className="flex items-center gap-2">
          {active && (
            <select
              value={active.id}
              onChange={(e) => setActiveId(e.target.value)}
              aria-label="Switch project"
              className="hidden max-w-56 truncate rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-sm md:block"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => void tour().then((t) => t.startTour(active ? "project" : "home"))}
            aria-label="Take the 60-second tour"
            title="Take the 60-second tour"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-ink-700 hover:bg-ink-100"
          >
            <Compass className="size-4" /> <span className="hidden sm:inline">Tour</span>
          </button>
          {active && (
            <button
              onClick={() => setSending(true)}
              aria-label="Send to device"
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-semibold text-ink-800 hover:bg-ink-50"
              title="Open this project on another device"
            >
              <MonitorSmartphone className="size-4" /> <span className="hidden sm:inline">Send to device</span>
            </button>
          )}
          <button
            onClick={() => {
              setActiveId(null);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-ink-800"
          >
            <Plus className="size-4" /> New
          </button>
        </div>
      </header>

      {!active ? (
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Home
            projects={projects}
            busy={busy}
            error={error}
            onStart={(t, s) => start(t, s)}
            onStartVoice={startVoice}
            onCall={() => setCalling({ projectId: null })}
            onImportChat={(fs) => {
              const chat = fs.find((f) => /\.(txt|zip)$/i.test(f.name)) ?? fs[0];
              const voice = Object.fromEntries(fs.filter((f) => f !== chat).map((f) => [f.name, f]));
              void openExport(chat, voice);
            }}
            checklist={homeChecklist}
            myChecklists={myChecklists}
            onChecklist={setHomeChecklist}
            onNewChecklist={() => setBuilding("home")}
            onOpen={(id) => {
              setActiveId(id);
              setTab("chat");
            }}
            onDelete={(id) => {
              if (!window.confirm("Delete this project from this browser?")) return;
              setProjects((ps) => ps.filter((p) => p.id !== id));
            }}
          />
          <footer className="px-4 pb-6 text-center text-xs text-ink-500">
            No account, nothing stored on a server. Projects stay in this browser. Phone numbers and emails are hidden before the AI reads anything.
          </footer>
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-4 lg:p-4">
          <h1 className="sr-only">{active.title || "Project"}</h1>
          <div className={`min-h-0 flex-1 ${tab === "chat" ? "flex" : "hidden"} flex-col lg:flex`}>
            <Conversation
              project={active}
              audioUrls={audioUrls}
              selected={selected}
              onSelect={(id) => {
                setSelected((cur) => (cur === id ? null : id));
              }}
              busy={busy}
              suggestion={suggestion}
              onAddClient={(t) => void addClient(t)}
              onAddVoice={(f) => void addVoice(f)}
              onCall={() => setCalling({ projectId: active.id })}
              onSendQuestions={(c) => void (c === "link" ? sendAnswerLink() : sendQuestions(c))}
              onAskApproval={() => void askApproval()}
              onEditQuestion={(id, text) => update(active.id, (p) => ({ ...p, questions: p.questions.map((q) => (q.id === id ? { ...q, text } : q)) }))}
              onRemoveQuestion={(id) => update(active.id, (p) => ({ ...p, questions: p.questions.filter((q) => q.id !== id) }))}
              onAddQuestion={(text) => update(active.id, (p) => ({ ...p, questions: [...p.questions, { id: uid("q"), text, options: [], priority: "cost" }] }))}
              onSendReply={(id, t, c) => void sendReply(id, t, c)}
              onSendBrief={(c) => void sendBrief(c)}
              onAgree={agree}
              onRename={(title) => update(active.id, (p) => ({ ...p, title }))}
            />
          </div>
          <div className={`min-h-0 flex-1 ${tab === "brief" ? "flex" : "hidden"} flex-col lg:flex`}>
            {active.review ? (
              <BriefPanel
                project={active}
                myChecklists={myChecklists}
                onChecklist={changeChecklist}
                onNewChecklist={() => setBuilding("project")}
                selected={selected}
                onSelect={(id) => {
                  setTab("chat");
                  selectItem(id);
                }}
                justSettled={justSettled}
                onEditField={(slot, value) => update(active.id, (p) => ({ ...p, briefEdits: { ...p.briefEdits, [slot]: value } }))}
                onAddNote={(t) => update(active.id, (p) => ({ ...p, userNotes: [...p.userNotes, t] }))}
                onHideDeliverable={(t) => update(active.id, (p) => ({ ...p, hidden: [...p.hidden, t] }))}
                onRelabel={relabel}
                onRemoveItem={(id) => update(active.id, (p) => ({ ...p, items: p.items.filter((i) => i.id !== id) }))}
                onAddQuestion={(text, options) => {
                  update(active.id, (p) => ({ ...p, questions: [...p.questions, { id: uid("q"), text, options, priority: "blocking" }] }));
                  flash("Added to your questions");
                }}
                onAgree={agree}
                onReopen={() => update(active.id, (p) => ({ ...p, agreedAt: undefined, agreedBrief: undefined, approvedBy: undefined }))}
                onAskApproval={() => void askApproval()}
                onCopy={async (t, what) => flash((await copyText(t)) ? `${what} copied` : "Couldn't copy")}
              />
            ) : (
              <div className="grid h-full place-items-center rounded-2xl bg-white p-6 text-sm text-ink-500 ring-1 ring-ink-200">
                {busy ? "Building the brief…" : error ? error : "The brief appears here."}
              </div>
            )}
          </div>

          {/* phone tabs */}
          <nav className="grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-1 ring-ink-200 lg:hidden" aria-label="Switch view">
            {([
              ["chat", "Chat", MessagesSquare],
              ["brief", active.review ? `Brief · ${readiness(active).settled}/${readiness(active).total}` : "Brief", FileText],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                aria-pressed={tab === id}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold ${tab === id ? "bg-ink-900 text-white" : "text-ink-600"}`}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </nav>
        </main>
      )}

      {sending && active && <SendToDevice project={active} onClose={() => setSending(false)} />}
      {building && <ChecklistBuilder onSave={saveChecklist} onClose={() => setBuilding(null)} />}
      {calling && (
        <CallMode
          checklist={calling.projectId ? (active?.checklist ?? (active?.review ? checklistOf(active.review) : undefined)) : homeChecklist}
          baseMessages={calling.projectId && active ? briefMessages(active).map((m) => m.text) : []}
          onEnd={endCall}
          onClose={() => setCalling(null)}
        />
      )}
      {importing && (
        <ChatImport
          chat={importing.chat}
          fileName={importing.fileName}
          voiceFiles={Object.keys(importing.files).length}
          onImport={(c) => void runImport(c)}
          onClose={() => setImporting(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-30 -translate-x-1/2 rounded-full bg-ink-900 px-4 py-2 text-sm text-white shadow-lg lg:bottom-6" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
