import { decodeReference } from "@/lib/likex";

export const maxDuration = 30;

export async function POST(request: Request) {
  let body: { reference?: unknown; context?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON." }, { status: 400 });
  }
  const reference = typeof body.reference === "string" ? body.reference.trim().slice(0, 300) : "";
  if (!reference) return Response.json({ error: "Which reference should I look at?" }, { status: 400 });
  try {
    const r = await decodeReference(reference, typeof body.context === "string" ? body.context : "");
    return Response.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Couldn't read that site.";
    return Response.json({ error: msg.length < 120 ? msg : "Couldn't read that site." }, { status: 422 });
  }
}
