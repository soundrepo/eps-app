/*
 * Service worker — offline support with a strict, privacy-first cache policy.
 *
 * Cached:
 *   • eps-static-v1  the app's own build files (/_next/static/…, hashed, immutable), cache-first
 *   • eps-shell-v1   the offline fallback page (/offline), precached
 *   • eps-saved-v1   ONLY lessons (and their audio) the learner chose "save for offline" for —
 *                    written by the page on that explicit action, never by this worker
 * Never cached: pages in general, /studio (source PDFs, drafts), /api (data, backups, media),
 * Server Action and RSC requests, anything not GET or from another origin.
 *
 * Offline: a page navigation that fails is answered from the learner's saved lessons, otherwise
 * with the offline page. The page itself shows an "offline" banner, so a saved copy is never
 * mistaken for live data.
 */

const STATIC = "eps-static-v1";
const SHELL = "eps-shell-v1";
const SAVED = "eps-saved-v1";
const KEEP = [STATIC, SHELL, SAVED];
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("eps-") && !KEEP.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

function isRscRequest(request, url) {
  return request.headers.get("RSC") === "1" || request.headers.has("Next-Action") || url.searchParams.has("_rsc");
}

// caches.match with cacheName never creates the saved cache (only the learner's "save" does).
async function fromSaved(url) {
  return (await caches.match(url.pathname, { cacheName: SAVED, ignoreSearch: true })) || undefined;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // App build files: immutable (hashed names), safe to keep.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      }),
    );
    return;
  }

  // Audio the learner saved with a lesson: network first, saved copy when offline. Never stored here.
  if (url.pathname.startsWith("/api/media/")) {
    event.respondWith(fetch(request).catch(async () => (await fromSaved(url)) || Response.error()));
    return;
  }

  // Everything else under /api and all RSC/Server Action traffic: network only.
  if (url.pathname.startsWith("/api/") || isRscRequest(request, url)) return;

  // Page loads: always from the network; offline → a saved lesson, else the offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const saved = url.pathname.startsWith("/study/lessons/") ? await fromSaved(url) : undefined;
        if (saved) return saved;
        const offline = await caches.open(SHELL).then((c) => c.match(OFFLINE_URL));
        return offline || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }),
    );
  }
});
