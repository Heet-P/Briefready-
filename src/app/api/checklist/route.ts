import { aiAvailable, callJson } from "@/lib/ai";
import { CHECKLIST_PROMPT } from "@/lib/prompt";
import { AiChecklist } from "@/lib/schema";
import { cleanDraft } from "@/lib/checklist";

export const maxDuration = 60;

const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

/** The AI drafts a checklist of decisions for a kind of work; the freelancer edits it before use. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (recent.length > 10) return Response.json({ error: "Too many drafts in a short time. Please wait a few minutes." }, { status: 429 });

  const b = (await request.json().catch(() => null)) as { work?: unknown } | null;
  const work = typeof b?.work === "string" ? b.work.trim().slice(0, 300) : "";
  if (work.length < 3) return Response.json({ error: "Describe the kind of work first, e.g. \"wedding photography\"." }, { status: 400 });
  if (!aiAvailable()) return Response.json({ error: "AI is not configured on this server. Build the checklist by hand." }, { status: 503 });

  try {
    const { out } = await callJson(AiChecklist, "checklist_draft", CHECKLIST_PROMPT, `<work>\n${work}\n</work>`, 2500);
    return Response.json(cleanDraft(out), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/checklist] failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't draft a checklist right now. Try again, or build it by hand." }, { status: 502 });
  }
}
