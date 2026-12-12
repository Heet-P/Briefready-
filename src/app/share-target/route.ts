// Fallback for a share that arrives before the service worker is active:
// keep the text (audio needs the service worker) and open the app with it.
export async function POST(request: Request) {
  let text = "";
  try {
    const form = await request.formData();
    text = [form.get("title"), form.get("text"), form.get("url")].filter((v) => typeof v === "string" && v).join("\n");
  } catch {
    /* empty share */
  }
  const url = new URL(request.url);
  const target = new URL("/", url.origin);
  if (text) target.searchParams.set("text", text.slice(0, 6000));
  return Response.redirect(target, 303);
}
