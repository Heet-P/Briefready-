// Minimal service worker so BriefReady can be installed and receive shares.
// It does not cache request text or API responses.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
