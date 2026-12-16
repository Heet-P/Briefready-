export const maxDuration = 60;

const SARVAM_STT = "https://api.sarvam.ai/speech-to-text";
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Transcribes one audio chunk (up to 30 s; the browser splits longer voice notes)
 * with Sarvam Saaras v4. "translit" mode returns Hinglish in Roman script, and
 * word timestamps let a quote jump to the second it was said. Audio is not stored.
 */
export async function POST(request: Request) {
  if (!process.env.SARVAM_API_KEY) {
    return Response.json({ error: "Voice notes need the Sarvam API key on the server." }, { status: 503 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Send the audio as a file." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof Blob)) return Response.json({ error: "No audio file found." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "That audio chunk is too large." }, { status: 413 });

  const out = new FormData();
  out.append("file", file, (file as File).name || "voice.wav");
  out.append("model", "saaras:v4");
  // "translit": Hinglish in Roman script (freelancer's voice notes). "transcribe": the client's own
  // script, used by the answer page so the quote stays in the words the client spoke.
  out.append("mode", form.get("mode") === "transcribe" ? "transcribe" : "translit");
  out.append("timestamp_granularity", "word");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(SARVAM_STT, {
      method: "POST",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY },
      body: out,
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      transcript?: string;
      words?: { text: string; start: number; end: number }[];
      language_code?: string | null;
      error?: { message?: string };
    };
    if (!res.ok) {
      console.error("[api/transcribe] Sarvam", res.status, JSON.stringify(data).slice(0, 300));
      return Response.json({ error: "Couldn't transcribe that audio. Try a clearer or shorter clip." }, { status: 502 });
    }
    return Response.json(
      { transcript: (data.transcript ?? "").trim(), words: data.words ?? [], language: data.language_code ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[api/transcribe]", e instanceof Error ? e.message : e);
    return Response.json({ error: "Transcription timed out. Please try again." }, { status: 504 });
  } finally {
    clearTimeout(timer);
  }
}
