// Marshmemos Web works offline once loaded: the app and the speech model are
// kept in the browser's cache. Network first for the app, so updates show up;
// cache first for model files, which never change at a given URL.
const CACHE = "marshmemos-web-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const model = url.hostname === "huggingface.co" || url.hostname.endsWith(".hf.co");
  if (url.origin !== self.location.origin && !model) return;
  if (model) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || caches.match(self.registration.scope)),
      ),
  );
});
