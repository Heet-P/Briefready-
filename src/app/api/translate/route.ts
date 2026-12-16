import { isLang } from "@/lib/languages";
import { limiter } from "@/lib/ratelimit";
import { translateMany } from "@/lib/sarvam";

export const maxDuration = 30;
const limited = limiter(60);

/** Translates the questions for the client's answer page, and the client's answers back to English. */
export async function POST(request: Request) {
  if (limited(request)) return Response.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  if (!process.env.SARVAM_API_KEY) return Response.json({ error: "Translation isn't set up on this server." }, { status: 503 });
  const b = (await request.json().catch(() => null)) as { texts?: unknown; from?: unknown; to?: unknown } | null;
  const texts = Array.isArray(b?.texts) ? b.texts.filter((t): t is string => typeof t === "string").slice(0, 60).map((t) => t.slice(0, 600)) : [];
  if (!texts.length || !isLang(b?.from) || !isLang(b?.to)) return Response.json({ error: "Send texts, from and to." }, { status: 400 });
  try {
    return Response.json({ texts: await translateMany(texts, b.from, b.to) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/translate]", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't translate right now." }, { status: 502 });
  }
}
