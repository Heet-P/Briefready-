import { MAX_INPUT, review } from "@/lib/review";

export const maxDuration = 60;

// Best-effort per-IP rate limit (per server instance).
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 30;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return Response.json({ error: "Too many reviews in a short time. Please wait a few minutes." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON like {\"text\": \"...\"}." }, { status: 400 });
  }
  const text = typeof (body as { text?: unknown })?.text === "string" ? (body as { text: string }).text.trim() : "";
  if (!text) return Response.json({ error: "Paste a project request first." }, { status: 400 });
  if (text.length > MAX_INPUT) {
    return Response.json({ error: `That's too long. Keep it under ${MAX_INPUT.toLocaleString()} characters.` }, { status: 413 });
  }

  try {
    const result = await review(text);
    // Request text is not logged or stored.
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/review] failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Something went wrong while reviewing. Please try again." }, { status: 500 });
  }
}
