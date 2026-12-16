import type { LangCode } from "./languages";

const BASE = "https://api.sarvam.ai";

async function post<T>(path: string, body: unknown, ms = 20_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      signal: controller.signal,
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Sarvam ${path} ${res.status}: ${JSON.stringify(data).slice(0, 200)}`);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

async function translateOne(input: string, from: LangCode, to: LangCode): Promise<string> {
  if (!input.trim() || from === to) return input;
  const r = await post<{ translated_text?: string }>("/translate", { input, source_language_code: from, target_language_code: to, model: "sarvam-translate:v1" });
  return r.translated_text ?? input;
}

/**
 * Translates several short texts. They go in one call, one per line, when that keeps the
 * line count; otherwise one call each. Empty strings stay empty.
 */
export async function translateMany(texts: string[], from: LangCode, to: LangCode): Promise<string[]> {
  if (from === to) return texts;
  const flat = texts.map((t) => t.replace(/\s*\n\s*/g, " ").trim());
  const joined = flat.join("\n");
  if (joined.length <= 1800) {
    const out = (await translateOne(joined, from, to)).split("\n");
    if (out.length === flat.length) return out.map((t, i) => (flat[i] ? t.trim() : ""));
  }
  return Promise.all(flat.map((t) => translateOne(t, from, to)));
}

/** Text to speech (Bulbul v3). Returns base64 WAV. */
export async function speak(text: string, lang: LangCode): Promise<string> {
  const r = await post<{ audios?: string[] }>("/text-to-speech", { text, target_language_code: lang, model: "bulbul:v3" });
  if (!r.audios?.[0]) throw new Error("No audio returned.");
  return r.audios[0];
}
