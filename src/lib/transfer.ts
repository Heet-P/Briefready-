import type { Msg, Project } from "./project";
import type { Priority } from "./types";

/**
 * "Open on another device": the project travels inside the link's #fragment,
 * which browsers never send to the server. Only the essentials are packed
 * (messages, your edits, your questions, agreed state); the other device
 * rebuilds the review from the messages.
 */
interface Packed {
  v: 1;
  t: string;
  m: [Msg["from"], Msg["kind"], string, number][];
  e: Record<string, string>;
  n: string[];
  h: string[];
  q: [string, string[], Priority][];
  a?: number;
  ab?: string;
  s?: string;
}

const toB64Url = (bytes: Uint8Array) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const blob = new Blob([data as BlobPart]);
  const res = new Response(blob.stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

/** Any JSON -> deflate-raw -> base64url, for a link's #fragment. */
export async function packJson(value: unknown): Promise<string> {
  return toB64Url(await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream("deflate-raw")));
}

export async function unpackJson<T>(code: string): Promise<T> {
  const bytes = await pipe(fromB64Url(code.trim()), new DecompressionStream("deflate-raw"));
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export async function packProject(p: Project): Promise<string> {
  const packed: Packed = {
    v: 1,
    t: p.title,
    m: p.messages.map((m) => [m.from, m.kind, m.text, m.at]),
    e: p.briefEdits,
    n: p.userNotes,
    h: p.hidden,
    q: p.questions.map((q) => [q.text, q.options, q.priority]),
    a: p.agreedAt,
    ab: p.agreedBrief,
    s: p.sampleId,
  };
  const json = new TextEncoder().encode(JSON.stringify(packed));
  return toB64Url(await pipe(json, new CompressionStream("deflate-raw")));
}

export async function unpackProject(code: string): Promise<Packed> {
  const bytes = await pipe(fromB64Url(code), new DecompressionStream("deflate-raw"));
  const data = JSON.parse(new TextDecoder().decode(bytes)) as Packed;
  if (data.v !== 1 || !Array.isArray(data.m) || !data.m.length) throw new Error("That link doesn't contain a BriefReady project.");
  return data;
}

export function transferUrl(code: string): string {
  return `${window.location.origin}/#p=${code}`;
}

export type { Packed };
