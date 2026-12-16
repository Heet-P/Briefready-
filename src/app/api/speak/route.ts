import { isLang } from "@/lib/languages";
import { limiter } from "@/lib/ratelimit";
import { speak } from "@/lib/sarvam";

export const maxDuration = 30;
const limited = limiter(80);

/** Reads a question aloud in the client's language (Sarvam Bulbul). Nothing is stored. */
export async function POST(request: Request) {
  if (limited(request)) return Response.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  if (!process.env.SARVAM_API_KEY) return Response.json({ error: "Read-aloud isn't set up on this server." }, { status: 503 });
  const b = (await request.json().catch(() => null)) as { text?: unknown; lang?: unknown } | null;
  const text = typeof b?.text === "string" ? b.text.trim().slice(0, 500) : "";
  if (!text || !isLang(b?.lang)) return Response.json({ error: "Send text and lang." }, { status: 400 });
  try {
    const wav = Buffer.from(await speak(text, b.lang), "base64");
    return new Response(wav, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/speak]", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't read that aloud right now." }, { status: 502 });
  }
}
