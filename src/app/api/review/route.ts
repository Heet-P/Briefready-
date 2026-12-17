import { MAX_INPUT, review } from "@/lib/review";
import { checklistFromBody } from "@/lib/schema";

export const maxDuration = 60;

// Best-effort per-IP rate limit (per server instance).
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 60; // a live call checks every 7–20 s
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
  const b = body as { text?: unknown; messages?: unknown; asked?: unknown; type?: unknown; checklist?: unknown; picked?: unknown };
  const messages = Array.isArray(b?.messages)
    ? b.messages.filter((m): m is string => typeof m === "string" && !!m.trim()).slice(-40) // the latest messages matter most
    : typeof b?.text === "string" && b.text.trim()
      ? [b.text.trim()]
      : [];
  if (!messages.length) return Response.json({ error: "Paste a project request first." }, { status: 400 });
  if (messages[0].length > MAX_INPUT) {
    return Response.json({ error: `That's too long. Keep it under ${MAX_INPUT.toLocaleString()} characters.` }, { status: 413 });
  }

  try {
    const asked = Array.isArray(b?.asked) ? b.asked.filter((q): q is string => typeof q === "string").slice(0, 12).map((q) => q.slice(0, 300)) : [];
    const picked = Array.isArray(b?.picked)
      ? b.picked
          .filter((p): p is { slot: string; quote: string; statement: string } => !!p && typeof p.slot === "string" && typeof p.quote === "string" && typeof p.statement === "string")
          .slice(0, 20)
          .map((p) => ({ slot: p.slot.slice(0, 60), quote: p.quote.slice(0, 300), statement: p.statement.slice(0, 200) }))
      : [];
    const result = await review(messages, { asked, checklist: checklistFromBody(b), picked });
    // Request text is not logged or stored.
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/review] failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Something went wrong while reviewing. Please try again." }, { status: 500 });
  }
}
