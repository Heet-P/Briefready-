import { SINGLE, buildBrief, stripPrefix } from "./brief";
import { checklistOf } from "./checklist";
import { dayKey, dayLabel, type ChatMessage, type ParsedChat } from "./chatimport";
import { SEP, uid, type Msg } from "./project";
import type { Conflict, Question, Review } from "./types";
import type { Transcript } from "./voice";

/** One value a decision had, and when the client said it. */
export interface TimelineEntry {
  slot: string;
  value: string;
  quote: string;
  at: number;
}

export type { Transcript } from "./voice";

/** At most this many client messages go to a review; a long chat is merged per day instead. */
const MAX_CLIENT_MSGS = 36;

/**
 * Turns the chosen part of a chat into project messages. Runs of client messages become one
 * message (the first is the request, the rest are replies); each client voice note with a
 * transcript is a message of its own. The freelancer's messages stay as context.
 */
export function chatToMessages(chat: ParsedChat, client: string, startKey: string, transcripts: Record<string, Transcript> = {}): Msg[] {
  // each chat message as text (or a voice note with its transcript), with who said it
  const items: { from: "client" | "me"; m: ChatMessage; text: string; voice?: Transcript }[] = [];
  for (const m of chat.messages) {
    if (dayKey(m.at) < startKey) continue;
    const from = m.sender === client ? "client" : "me";
    const voice = m.media?.kind === "audio" && m.media.file ? transcripts[m.media.file] : undefined;
    if (from === "client" && voice?.text.trim()) items.push({ from, m, text: voice.text.trim(), voice });
    else {
      const text = m.text || (from === "me" ? mediaNote(m) : "");
      if (text) items.push({ from, m, text }); // a client photo, or a voice note left out of the export: nothing to quote
    }
  }

  // Consecutive messages from the same person on the same day become one message.
  // A chat with very many client messages is merged per day instead.
  const group = (byDay: boolean) => {
    const groups: (typeof items)[] = [];
    for (const it of items) {
      const g = byDay
        ? groups.find((x) => x[0].from === it.from && !x[0].voice && !it.voice && dayKey(x[0].m.at) === dayKey(it.m.at))
        : (() => {
            const last = groups[groups.length - 1];
            return last && last[0].from === it.from && !last[0].voice && !it.voice && dayKey(last[0].m.at) === dayKey(it.m.at) ? last : undefined;
          })();
      if (g) g.push(it);
      else groups.push([it]);
    }
    return groups;
  };
  let groups = group(false);
  if (groups.filter((g) => g[0].from === "client").length > MAX_CLIENT_MSGS) groups = group(true);

  const msgs: Msg[] = groups.map((g) => {
    const first = g[0];
    const text = g.map((x) => x.text).join("\n");
    if (first.from === "me") return { id: uid("m"), from: "me", kind: "note", text, at: first.m.at };
    return {
      id: uid("m"),
      from: "client",
      kind: "reply",
      text,
      at: first.m.at,
      ...(first.voice ? { voice: { words: first.voice.words, seconds: first.voice.seconds, fileName: first.m.media!.file } } : {}),
    };
  });
  msgs.sort((a, b) => a.at - b.at);
  const firstClient = msgs.find((m) => m.from === "client");
  if (firstClient) firstClient.kind = "request";
  return msgs;
}

const mediaNote = (m: ChatMessage) =>
  m.media ? (m.media.kind === "audio" ? "[voice note]" : m.media.kind === "image" ? "[photo]" : m.media.kind === "video" ? "[video]" : "[file]") : "";

/**
 * The review steps: one per day with client messages (merged when there are more than `max`
 * days, so a long chat stays within the rate limit). Each step reviews everything up to that day.
 * `asked` = the freelancer's questions since the client last wrote, so replies are read as answers.
 */
export function reviewSteps(msgs: Msg[], max = 12) {
  const client = msgs.filter((m) => m.from === "client");
  const days = [...new Set(client.map((m) => dayKey(m.at)))];
  const every = Math.ceil(days.length / max);
  const ends = days.filter((_, i) => (i + 1) % every === 0 || i === days.length - 1);
  let since = -Infinity;
  return ends.map((end) => {
    const upto = client.filter((m) => dayKey(m.at) <= end);
    const until = upto[upto.length - 1].at;
    // what the freelancer asked since the client last wrote in the previous step
    const asked = msgs
      .filter((m) => m.from === "me" && m.at > since && m.at < until)
      .flatMap((m) => m.text.split("\n"))
      .filter((l) => l.includes("?"))
      .slice(-12);
    since = until;
    return { day: end, at: until, messages: upto, asked };
  });
}

/** When the client said a quote: the message the review's span points into, else the latest message containing it. */
export function quoteDate(quote: string, msgs: Msg[], spanStart?: number, reviewText?: string): number | undefined {
  const client = msgs.filter((m) => m.from === "client");
  if (spanStart !== undefined && reviewText === client.map((m) => m.text).join(SEP)) {
    let pos = 0;
    for (const m of client) {
      if (spanStart < pos + m.text.length) return m.at;
      pos += m.text.length + SEP.length;
    }
  }
  const q = quote.toLowerCase();
  return [...client].reverse().find((m) => m.text.toLowerCase().includes(q))?.at;
}

/**
 * Adds the values a review settled to the timeline. A decision gets a new entry only when a
 * later day's message says something different, so the same answer read twice isn't a change.
 */
const AMOUNT = /(?:₹|rs\.?\s?|inr\s?)?\d[\d,]*(?:\.\d+)?\s?(?:k\b|lakhs?\b|lacs?\b|thousand\b|crores?\b|cr\b)?/gi;
/** "Budget is 15k. We can increase it to 20k" → "20k": the history of an amount shows the amount. */
function lastAmount(v: string): string {
  const m = v.match(AMOUNT);
  return m?.length ? m[m.length - 1].trim() : v;
}

export function addToTimeline(timeline: TimelineEntry[], review: Review, msgs: Msg[]): TimelineEntry[] {
  const out = [...timeline];
  const checklist = checklistOf(review);
  const { brief } = buildBrief(review.items, checklist);
  for (const f of brief) {
    if (!f.value || !f.quotes.length) continue;
    const kind = checklist.slots.find((s) => s.id === f.slot)?.kind ?? "";
    const single = SINGLE.has(kind);
    // the newest thing said about this decision, and when
    const dated = review.items
      .filter((i) => i.slot === f.slot && i.label === "confirmed" && i.quote && f.quotes.includes(i.quote))
      .map((i) => ({ i, at: quoteDate(i.quote!, msgs, i.span?.start, review.text) }))
      .filter((x): x is { i: (typeof review.items)[number]; at: number } => x.at !== undefined)
      .sort((a, b) => a.at - b.at || (a.i.span?.start ?? 0) - (b.i.span?.start ?? 0));
    const newest = dated[dated.length - 1];
    if (!newest) continue;
    const quote = newest.i.quote!;
    // one value (a budget): the value itself; a list (features): the newest addition
    const value = single ? (kind === "amount" ? lastAmount(f.value) : f.value) : stripPrefix(newest.i.statement) || quote;
    const history = out.filter((e) => e.slot === f.slot);
    const last = history[history.length - 1];
    if (last && (last.quote === quote || last.value === value)) continue;
    if (last && dayKey(last.at) >= dayKey(newest.at)) continue;
    out.push({ slot: f.slot, value, quote, at: newest.at });
  }
  return out.sort((a, b) => a.at - b.at);
}

/**
 * A conflict whose two quotes come from different days gets a question that names the dates:
 * "On 3 Dec you said "5 pages", and on 6 Dec "maybe 8". Which one should I go with?"
 */
export function dateConflicts(review: Review, msgs: Msg[]): { conflicts: Conflict[]; questions: Question[] } {
  const questions = [...review.questions];
  const conflicts = review.conflicts.map((c) => {
    const a = quoteDate(c.a.quote, msgs, c.a.span?.start, review.text);
    const b = quoteDate(c.b.quote, msgs, c.b.span?.start, review.text);
    if (a === undefined || b === undefined || dayKey(a) === dayKey(b)) return c;
    const [first, second] = a < b ? [{ q: c.a.quote, at: a }, { q: c.b.quote, at: b }] : [{ q: c.b.quote, at: b }, { q: c.a.quote, at: a }];
    const short = (q: string) => {
      const w = q.split("\n")[0].split(/\s+/);
      return w.length > 7 ? `${w.slice(0, 6).join(" ")}…` : w.join(" ");
    };
    const question = `On ${dayLabel(first.at)} you said "${short(first.q)}", and on ${dayLabel(second.at)} "${short(second.q)}". Which one should I go with?`;
    const qi = questions.findIndex((q) => q.text === c.question);
    if (qi >= 0) questions[qi] = { ...questions[qi], text: question };
    else questions.unshift({ id: `q${c.id}`, text: question, options: [], priority: "blocking" });
    return { ...c, question, explanation: `${c.explanation} (${dayLabel(first.at)} → ${dayLabel(second.at)})` };
  });
  return { conflicts, questions };
}
