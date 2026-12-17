"use client";

import type { Word } from "./project";

const RATE = 16000;
const CHUNK_SECONDS = 25; // Sarvam's REST limit is 30 s per request

export function encodeWav(samples: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/** Decodes any browser-playable audio (WhatsApp .opus/.ogg, .m4a, .mp3) to 16 kHz mono. */
async function toMono16k(file: Blob): Promise<Float32Array> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    const frames = Math.ceil(decoded.duration * RATE);
    const off = new OfflineAudioContext(1, frames, RATE);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    return rendered.getChannelData(0);
  } finally {
    void ctx.close();
  }
}

export interface Transcript {
  text: string;
  words: Word[];
  seconds: number;
}

/**
 * Transcribes a voice note of any length: decode in the browser, split into 25 s
 * WAV chunks, send each to /api/transcribe, then stitch text and word timings.
 */
export async function transcribe(
  file: Blob,
  onProgress?: (done: number, total: number) => void,
  /** "transcribe" keeps the speaker's own script (the client answer page); default is Roman-script Hinglish */
  mode: "translit" | "transcribe" = "translit",
): Promise<Transcript> {
  let samples: Float32Array;
  try {
    samples = await toMono16k(file);
  } catch {
    // Some browsers (e.g. Safari on older iPhones) can't decode WhatsApp's .opus.
    // Send the file as it is: Sarvam reads OGG/OPUS itself (up to 30 s per request).
    return transcribeRaw(file, onProgress, mode);
  }
  const seconds = samples.length / RATE;
  if (seconds > 600) throw new Error("Voice notes up to 10 minutes, please.");
  const per = CHUNK_SECONDS * RATE;
  const total = Math.max(1, Math.ceil(samples.length / per));
  const texts: string[] = [];
  const words: Word[] = [];
  for (let i = 0; i < total; i++) {
    onProgress?.(i, total);
    const chunk = samples.subarray(i * per, Math.min((i + 1) * per, samples.length));
    const form = new FormData();
    form.append("file", encodeWav(chunk, RATE), `chunk-${i}.wav`);
    form.append("mode", mode);
    const res = await fetch("/api/transcribe", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Couldn't transcribe the voice note.");
    if (data.transcript) texts.push(data.transcript);
    for (const wd of (data.words ?? []) as Word[]) {
      words.push({ text: wd.text, start: wd.start + i * CHUNK_SECONDS, end: wd.end + i * CHUNK_SECONDS });
    }
  }
  onProgress?.(total, total);
  const text = texts.join(" ").replace(/\s+/g, " ").trim();
  if (!text) throw new Error("I couldn't hear any words in that voice note.");
  return { text, words, seconds };
}

async function transcribeRaw(file: Blob, onProgress: ((done: number, total: number) => void) | undefined, mode: string): Promise<Transcript> {
  if (file.size > 4 * 1024 * 1024) throw new Error("This browser can't split long voice notes. Try one under 30 seconds, or use Chrome.");
  onProgress?.(0, 1);
  const form = new FormData();
  form.append("file", file, (file as File).name || "voice-note.ogg");
  form.append("mode", mode);
  const res = await fetch("/api/transcribe", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ? `${data.error} On this browser, voice notes must be under 30 seconds.` : "Couldn't transcribe the voice note.");
  onProgress?.(1, 1);
  const words = (data.words ?? []) as Word[];
  const text = String(data.transcript ?? "").trim();
  if (!text) throw new Error("I couldn't hear any words in that voice note.");
  return { text, words, seconds: words.length ? words[words.length - 1].end : 0 };
}

/** Second in the audio where the character at `offset` of the transcript was spoken. */
export function timeAtOffset(text: string, words: Word[], offset: number): number | null {
  if (!words.length) return null;
  const lower = text.toLowerCase();
  let cursor = 0;
  let best: Word | null = null;
  for (const wd of words) {
    const idx = lower.indexOf(wd.text.toLowerCase().trim(), cursor);
    if (idx < 0) continue;
    if (idx > offset) break;
    best = wd;
    cursor = idx + wd.text.length;
  }
  return (best ?? words[0]).start;
}
