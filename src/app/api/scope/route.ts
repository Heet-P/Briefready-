import { checkScope } from "@/lib/scope";

export const maxDuration = 60;

export async function POST(request: Request) {
  let body: { agreedText?: unknown; brief?: unknown; message?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON." }, { status: 400 });
  }
  const agreedText = typeof body.agreedText === "string" ? body.agreedText : "";
  const brief = typeof body.brief === "string" ? body.brief : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return Response.json({ error: "Paste the client's new message first." }, { status: 400 });
  if (!agreedText.trim()) return Response.json({ error: "There's no agreed brief to check against yet." }, { status: 400 });
  try {
    return Response.json(await checkScope(agreedText, brief, message), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/scope]", e instanceof Error ? e.message : e);
    return Response.json({ error: "Couldn't check that message. Please try again." }, { status: 500 });
  }
}
