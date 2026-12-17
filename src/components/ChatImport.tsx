"use client";

import { FileAudio, MessagesSquare, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { chatDays, dayLabel, guessClient, type ParsedChat } from "@/lib/chatimport";
import { Btn } from "./ui";

export interface ChatImportChoice {
  client: string;
  startKey: string;
}

/** After a WhatsApp export is read: who is the client, and where does the project start? */
export default function ChatImport({
  chat,
  fileName,
  voiceFiles,
  onImport,
  onClose,
}: {
  chat: ParsedChat;
  fileName: string;
  /** voice notes found inside the export */
  voiceFiles: number;
  onImport: (c: ChatImportChoice) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [client, setClient] = useState(guessClient(chat) ?? chat.senders[0]?.name ?? "");
  const days = useMemo(() => chatDays(chat, client), [chat, client]);
  const [startKey, setStartKey] = useState(days[0]?.key ?? "");
  useEffect(() => ref.current?.showModal(), []);

  const from = chat.messages[0]?.at;
  const to = chat.messages[chat.messages.length - 1]?.at;
  const clientDays = new Set(chat.messages.filter((m) => m.sender === client).map((m) => dayLabel(m.at))).size;
  const voiceInChat = chat.messages.filter((m) => m.sender === client && m.media?.kind === "audio").length;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-ink-900/40"
      aria-labelledby="import-title"
    >
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          onImport({ client, startKey });
          ref.current?.close();
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="import-title" className="flex items-center gap-2 text-lg font-bold">
              <MessagesSquare className="size-5" /> Import WhatsApp chat
            </h2>
            <p className="mt-1 text-sm text-ink-600">
              {chat.messages.length} messages{from && to ? `, ${dayLabel(from)} to ${dayLabel(to)}` : ""} · {chat.format === "iphone" ? "iPhone" : "Android"} export
              <span className="block truncate text-xs text-ink-500">{fileName}</span>
            </p>
          </div>
          <button type="button" onClick={() => ref.current?.close()} className="rounded-lg p-1 text-ink-400 hover:bg-ink-50 hover:text-ink-900" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">Who is the client?</legend>
          <p className="text-xs text-ink-500">Their messages are reviewed. Yours are kept as context, so replies are read as answers.</p>
          <div className="mt-2 space-y-1.5">
            {chat.senders.map((s) => (
              <label key={s.name} className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ring-1 ${client === s.name ? "bg-ink-900 text-white ring-ink-900" : "ring-ink-200 hover:bg-ink-50"}`}>
                <input type="radio" name="client" value={s.name} checked={client === s.name} onChange={() => setClient(s.name)} className="sr-only" />
                <span className="flex-1 truncate font-semibold">{s.name}</span>
                <span className={`text-xs ${client === s.name ? "text-white/70" : "text-ink-500"}`}>{s.count} messages</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor="import-start" className="mt-4 block text-sm font-semibold">
          Start the project from
        </label>
        <select id="import-start" value={startKey} onChange={(e) => setStartKey(e.target.value)} className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm">
          {days.map((d) => (
            <option key={d.key} value={d.key}>
              {dayLabel(d.at)}
              {d.preview ? ` · “${d.preview}”` : ""}
            </option>
          ))}
        </select>

        <p className="mt-3 flex items-start gap-2 rounded-xl bg-ink-50 p-3 text-xs text-ink-600">
          <FileAudio className="mt-0.5 size-4 shrink-0" />
          <span>
            {clientDays} day{clientDays === 1 ? "" : "s"} with client messages are reviewed one day at a time, so every quote keeps its date.{" "}
            {voiceInChat > 0 &&
              (voiceFiles > 0
                ? `${Math.min(voiceInChat, voiceFiles)} voice note${voiceInChat === 1 ? "" : "s"} will be transcribed.`
                : `${voiceInChat} voice note${voiceInChat === 1 ? " was" : "s were"} left out of this export. Export "with media" (a .zip) to include them.`)}
          </span>
        </p>

        <div className="mt-4 flex justify-end gap-2">
          <Btn type="button" onClick={() => ref.current?.close()}>
            Cancel
          </Btn>
          <Btn type="submit" variant="dark" disabled={!client}>
            Import and review
          </Btn>
        </div>
      </form>
    </dialog>
  );
}
