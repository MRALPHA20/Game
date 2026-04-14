// ── Shadow Ronin Service Worker ─────────────────────────────────
// Offline-first shell: caches the built app on install, serves cached
// assets on fetch, and falls back to network for anything missed.
// Cache version bumps automatically invalidate old builds.

const CACHE_VERSION = 'shadow-ronin-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Only GETs; let POST/PUT/etc go to the network
  if (req.method !== 'GET') return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req).then((resp) => {
        // Opportunistically cache same-origin successful responses
        try {
          const url = new URL(req.url);
          if (resp && resp.status === 200 && url.origin === self.location.origin) {
            const clone = resp.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone));
          }
        } catch { /* no-op */ }
        return resp;
      }).catch(() => cached); // Network fail: fall back to cache

      // Prefer cache for faster startup, revalidate in background
      return cached || networkFetch;
    })
  );
});
