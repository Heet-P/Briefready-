"use client";

import { encodeWav } from "./voice";

export const RATE = 16000;
/** cut a chunk at the first pause after this many seconds… */
const MIN_CHUNK = 8;
/** …or here at the latest (Sarvam takes up to 30 s per request) */
const MAX_CHUNK = 20;
const PAUSE_RMS = 0.012;
const SILENT_RMS = 0.006;

export interface Capture {
  /** 0–1, for the level meter */
  level(): number;
  /** Stops listening, sends the last chunk, and returns the whole call as 16 kHz samples. */
  stop(): Float32Array;
}

/**
 * Listens to the microphone (or an <audio> element, for the sample call) and hands over
 * WAV chunks of speech, cut at natural pauses, while the call goes on.
 */
export async function startCapture(
  source: MediaStream | HTMLAudioElement,
  onChunk: (wav: Blob, startSec: number) => void,
): Promise<Capture> {
  const ctx = new AudioContext();
  await ctx.resume();
  const input = source instanceof MediaStream ? ctx.createMediaStreamSource(source) : ctx.createMediaElementSource(source);
  // the sample call should be heard too; the microphone must not be (echo)
  if (!(source instanceof MediaStream)) input.connect(ctx.destination);

  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const step = ctx.sampleRate / RATE;
  const all: Float32Array[] = [];
  let chunk: number[] = [];
  let chunkStart = 0;
  let total = 0;
  let loudest = 0;
  let level = 0;
  let pos = 0; // fractional read position for resampling

  const flush = () => {
    if (!chunk.length) return;
    const samples = Float32Array.from(chunk);
    all.push(samples);
    if (loudest > SILENT_RMS && samples.length > RATE / 2) onChunk(encodeWav(samples, RATE), chunkStart);
    chunkStart = total / RATE;
    chunk = [];
    loudest = 0;
  };

  proc.onaudioprocess = (e) => {
    const data = e.inputBuffer.getChannelData(0);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);
    level = Math.min(1, rms * 8);
    loudest = Math.max(loudest, rms);
    // average the samples that fall into each 16 kHz slot
    for (; pos < data.length; pos += step) {
      const from = Math.floor(pos);
      const to = Math.min(data.length, Math.floor(pos + step));
      let s = 0;
      for (let i = from; i < to; i++) s += data[i];
      chunk.push(to > from ? s / (to - from) : data[from]);
      total++;
    }
    pos -= data.length;
    const secs = chunk.length / RATE;
    if (secs >= MAX_CHUNK || (secs >= MIN_CHUNK && rms < PAUSE_RMS)) flush();
  };
  input.connect(proc);
  proc.connect(ctx.destination); // the processor only runs while connected; it outputs silence

  return {
    level: () => level,
    stop() {
      proc.onaudioprocess = null;
      input.disconnect();
      proc.disconnect();
      if (source instanceof MediaStream) source.getTracks().forEach((t) => t.stop());
      flush();
      void ctx.close();
      const out = new Float32Array(all.reduce((n, a) => n + a.length, 0));
      let o = 0;
      for (const a of all) {
        out.set(a, o);
        o += a.length;
      }
      return out;
    },
  };
}
