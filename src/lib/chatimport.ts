/**
 * WhatsApp "Export chat" parser. Handles:
 * - Android:  "03/12/2024, 10:15 - Asha: Hi"      "3/12/24, 10:15 pm - Asha: Hi"
 * - iPhone:   "[03/12/2024, 10:15:32] Asha: Hi"   "[3/12/24, 10:15:32 PM] Asha: Hi"
 * - 12- and 24-hour times, day-first or month-first dates (worked out from the whole file),
 *   multi-line messages, system lines, "<Media omitted>" / "audio omitted",
 *   and attached media ("PTT-….opus (file attached)", "<attached: …-AUDIO-….opus>").
 */

export type MediaKind = "audio" | "image" | "video" | "other";

export interface ChatMessage {
  at: number;
  sender: string;
  text: string;
  /** a file in the export (when exported with media), or a placeholder when it was left out */
  media?: { kind: MediaKind; file?: string };
}

export interface ParsedChat {
  format: "android" | "iphone";
  dateOrder: "dmy" | "mdy";
  messages: ChatMessage[];
  senders: { name: string; count: number }[];
  /** system lines skipped (encryption notice, "X added Y", deleted messages…) */
  skipped: number;
}

const ANDROID = /^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?)?\s+[-–]\s+([\s\S]*)$/i;
const IPHONE = /^\[(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?)?\]\s+([\s\S]*)$/i;

const SYSTEM =
  /end-to-end encrypted|created (?:this )?group|added you|changed (?:the subject|this group|the group|their phone number)|security code (?:changed|with)|joined using|^\S.* left$|removed you|^This message was deleted\.?$|^You deleted this message\.?$|disappearing messages|is a contact\.?$|missed (?:voice|video) call|^Waiting for this message|message timer|pinned a message|^null$/i;

const OMITTED = /^<?(audio|image|video|sticker|document|gif|contact card|media|voice message)\s+omitted>?$/i;
const ATTACHED_IOS = /<attached:\s*([^>]+)>/i;
const ATTACHED_ANDROID = /^(\S+\.(?:opus|ogg|m4a|mp3|aac|wav|amr|jpe?g|png|webp|gif|mp4|3gp|mov|pdf|docx?|vcf))\s+\(file attached\)\s*/i;

function kindOf(name: string): MediaKind {
  if (/\.(opus|ogg|m4a|mp3|aac|wav|amr)$/i.test(name) || /AUDIO|PTT|AUD-/i.test(name)) return "audio";
  if (/\.(jpe?g|png|webp|gif)$/i.test(name)) return "image";
  if (/\.(mp4|3gp|mov)$/i.test(name)) return "video";
  return "other";
}

const clean = (line: string) =>
  line
    .replace(/[‎‏‪-‮﻿]/g, "")
    .replace(/[  ]/g, " ")
    .replace(/\r$/, "");

interface Raw {
  a: number;
  b: number;
  y: number;
  h: number;
  min: number;
  s: number;
  ampm?: string;
  rest: string;
}

export function parseChat(input: string): ParsedChat {
  const lines = input.split("\n").map(clean);
  const raws: Raw[] = [];
  let ios = 0;
  let android = 0;
  for (const line of lines) {
    const m = line.match(IPHONE) ?? line.match(ANDROID);
    if (m) {
      if (line.startsWith("[")) ios++;
      else android++;
      let [a, b, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (a > 31) [a, b, y] = [y, b, a]; // 2024-12-03: year first
      raws.push({ a, b, y, h: Number(m[4]), min: Number(m[5]), s: Number(m[6] ?? 0), ampm: m[7], rest: m[8] });
    } else if (raws.length) {
      raws[raws.length - 1].rest += `\n${line}`; // a message that runs over several lines
    }
  }

  // Day-first unless a date only makes sense month-first (India exports are day-first).
  const dateOrder: ParsedChat["dateOrder"] = raws.some((r) => r.a > 12) ? "dmy" : raws.some((r) => r.b > 12) ? "mdy" : "dmy";

  const messages: ChatMessage[] = [];
  let skipped = 0;
  for (const r of raws) {
    const [day, month] = dateOrder === "dmy" ? [r.a, r.b] : [r.b, r.a];
    const year = r.y < 100 ? 2000 + r.y : r.y;
    let hour = r.h;
    if (r.ampm) {
      const pm = /^p/i.test(r.ampm);
      if (pm && hour < 12) hour += 12;
      if (!pm && hour === 12) hour = 0;
    }
    const at = new Date(year, month - 1, day, hour, r.min, r.s).getTime();
    const colon = r.rest.indexOf(": ");
    // "Name: text"; a line with no sender is a system line ("Messages and calls are end-to-end encrypted")
    if (colon <= 0 || colon > 60) {
      skipped++;
      continue;
    }
    const sender = r.rest.slice(0, colon).trim();
    let text = r.rest.slice(colon + 2).trim();
    if (!text || SYSTEM.test(text)) {
      skipped++;
      continue;
    }
    let media: ChatMessage["media"];
    const onIphone = text.match(ATTACHED_IOS);
    const onAndroid = text.match(ATTACHED_ANDROID);
    if (onIphone) {
      media = { kind: kindOf(onIphone[1]), file: onIphone[1].trim() };
      text = text.replace(ATTACHED_IOS, "").trim();
    } else if (onAndroid) {
      media = { kind: kindOf(onAndroid[1]), file: onAndroid[1] };
      text = text.slice(onAndroid[0].length).trim();
    } else if (OMITTED.test(text)) {
      const k = text.match(OMITTED)![1].toLowerCase();
      media = { kind: k === "audio" || k === "voice message" ? "audio" : k === "image" || k === "sticker" || k === "gif" ? "image" : k === "video" ? "video" : "other" };
      text = "";
    }
    messages.push({ at, sender, text, media });
  }
  messages.sort((x, y) => x.at - y.at);

  const counts = new Map<string, number>();
  for (const m of messages) counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);
  const senders = [...counts].map(([name, count]) => ({ name, count }));

  return { format: ios > android ? "iphone" : "android", dateOrder, messages, senders, skipped };
}

/** The client is usually whoever wrote first: they messaged the freelancer with the request. */
export function guessClient(chat: ParsedChat): string | undefined {
  return chat.messages[0]?.sender;
}

export const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const dayLabel = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** The days that have messages, for "start from". */
export function chatDays(chat: ParsedChat, client?: string) {
  const days: { key: string; at: number; preview: string; count: number }[] = [];
  for (const m of chat.messages) {
    const key = dayKey(m.at);
    let d = days.find((x) => x.key === key);
    if (!d) days.push((d = { key, at: m.at, preview: "", count: 0 }));
    d.count++;
    if (!d.preview && (!client || m.sender === client) && m.text) d.preview = m.text.slice(0, 80);
  }
  return days;
}

/** Reads an exported .txt, or a .zip (iPhone, or "with media") holding the chat and its voice notes. */
export async function readExport(file: File): Promise<{ text: string; files: Record<string, File> }> {
  const isZip = /\.zip$/i.test(file.name) || file.type.includes("zip");
  if (!isZip) return { text: await file.text(), files: {} };
  const { unzipSync, strFromU8 } = await import("fflate");
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const names = Object.keys(entries).filter((n) => !n.startsWith("__MACOSX/"));
  const chatName = names.find((n) => /(^|\/)_chat\.txt$/i.test(n)) ?? names.find((n) => /\.txt$/i.test(n));
  if (!chatName) throw new Error("This zip has no WhatsApp chat in it (no .txt file).");
  const files: Record<string, File> = {};
  for (const n of names) {
    const base = n.split("/").pop()!;
    if (base && kindOf(base) === "audio") files[base] = new File([entries[n] as BlobPart], base, { type: /\.opus$|\.ogg$/i.test(base) ? "audio/ogg" : "" });
  }
  return { text: strFromU8(entries[chatName]), files };
}
