// BriefReady service worker.
// Receives shares from Android's Share menu (WhatsApp messages, voice notes and exported chats),
// keeps them only in this device's Cache Storage until the page reads them, then
// deletes them. It does not cache pages, request text or API responses.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(
      (async () => {
        const form = await event.request.formData();
        const cache = await caches.open("briefready-share");
        const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
        await cache.put("/shared/text", new Response(text));
        // A whole exported chat: the .txt or .zip, plus any voice notes shared with it
        const chat = form.getAll("chat").find((f) => f && typeof f !== "string");
        if (chat) {
          await cache.put("/shared/chat", new Response(chat, { headers: { "content-type": chat.type || "text/plain", "x-name": chat.name || "WhatsApp Chat.txt" } }));
          const audios = form.getAll("audio").filter((f) => f && typeof f !== "string");
          for (const [i, a] of audios.entries()) {
            await cache.put(`/shared/chat-audio/${i}`, new Response(a, { headers: { "content-type": a.type || "audio/ogg", "x-name": a.name || `voice-${i}.opus` } }));
          }
          await cache.put("/shared/chat-audio-count", new Response(String(audios.length)));
          return Response.redirect("/?shared=1", 303);
        }
        const file = form.getAll("audio").find((f) => f && typeof f !== "string");
        if (file) {
          await cache.put("/shared/audio", new Response(file, { headers: { "content-type": file.type || "audio/ogg", "x-name": file.name || "voice-note.ogg" } }));
        }
        return Response.redirect("/?shared=1", 303);
      })(),
    );
  }
});
