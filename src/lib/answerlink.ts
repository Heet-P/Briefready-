import type { LangCode } from "./languages";
import { packJson, unpackJson } from "./transfer";

/**
 * Client answer link. The freelancer's questions (and, for approval, the brief) travel to the
 * client in the link's #fragment; the client's answers come back the same way. Fragments never
 * reach a server, so there is no database and nothing to log in to.
 */
export interface AskLink {
  v: 1;
  k: "ask";
  /** project id on the freelancer's device, so the answers land in the right project */
  pid: string;
  /** what the project is about, e.g. "Website for my bakery" */
  t: string;
  /** checklist label, e.g. "Website" */
  l: string;
  q: { id: string; text: string; options: string[] }[];
  /** brief lines for approval: [label, value] */
  b?: [string, string][];
  /** decisions still open, shown under the brief */
  o?: string[];
  at: number;
}

export interface Answer {
  /** question id */
  q: string;
  kind: "option" | "text" | "voice";
  /** chosen option index */
  opt?: number;
  /** the client's own words (typed, or transcribed in their own script) */
  text?: string;
  /** English translation of `text`, for the freelancer */
  en?: string;
}

export interface ReplyLink {
  v: 1;
  k: "reply";
  pid: string;
  lang: LangCode;
  a: Answer[];
  approval?: { ok: boolean; flags: { label: string; text: string; en?: string }[] };
  at: number;
}

const letters = "abcd";

export const packAsk = (a: AskLink) => packJson(a);
export const packReply = (r: ReplyLink) => packJson(r);

export async function unpackAsk(code: string): Promise<AskLink> {
  const a = await unpackJson<AskLink>(code);
  if (a?.v !== 1 || a.k !== "ask" || !Array.isArray(a.q)) throw new Error("This link is not a BriefReady question link.");
  return a;
}

export async function unpackReply(code: string): Promise<ReplyLink> {
  const r = await unpackJson<ReplyLink>(code);
  if (r?.v !== 1 || r.k !== "reply" || !Array.isArray(r.a)) throw new Error("This link doesn't contain a client's answers.");
  return r;
}

/** The return link inside a pasted WhatsApp message, if there is one. */
export function findReplyCode(text: string): string | null {
  return text.match(/[#&]r=([A-Za-z0-9_-]{20,})/)?.[1] ?? null;
}

/**
 * The answers as one client message, one line per answered question, numbered like the
 * questions that were asked. Tapped options read "Client chose (b): …"; typed and spoken
 * answers stay in the client's own words (the quote check runs on these). `english` holds only
 * the lines that were translated.
 */
export function replyToMessage(r: ReplyLink, questions: { id: string; text: string; options: string[]; slot?: string }[]) {
  const lines: string[] = [];
  const english: string[] = [];
  const picked: { slot: string; quote: string; statement: string }[] = [];
  questions.forEach((q, i) => {
    const a = r.a.find((x) => x.q === q.id);
    if (!a) return;
    if (a.kind === "option" && a.opt !== undefined && q.options[a.opt] !== undefined) {
      lines.push(`${i + 1}. Client chose (${letters[a.opt]}): ${q.options[a.opt]}`);
      if (q.slot) picked.push({ slot: q.slot, quote: `Client chose (${letters[a.opt]}): ${q.options[a.opt]}`, statement: q.options[a.opt] });
    } else if (a.text?.trim()) {
      lines.push(`${i + 1}. ${a.text.trim()}`);
      if (a.en?.trim() && a.en.trim() !== a.text.trim()) english.push(`${i + 1}. ${a.en.trim()}`);
    }
  });
  const flags = r.approval?.flags ?? [];
  for (const f of flags) {
    lines.push(`Change "${f.label}": ${f.text}`);
    if (f.en?.trim() && f.en.trim() !== f.text.trim()) english.push(`Change "${f.label}": ${f.en.trim()}`);
  }
  return { text: lines.join("\n"), english: english.join("\n"), picked, voice: r.a.some((a) => a.kind === "voice") };
}
