// Caches the app shell (this site's own files) so the page opens offline.
// Library data is NOT cached here; the app caches it in localStorage after each sync.
// Same-origin GETs: network first (revalidated, so a new push shows on the next load), cached copy only when offline.
// (Cache-first made each file update one load late, so the version label could be new while other files were old.)
const CACHE = 'mlp-shell-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      try {
        const res = await fetch(new Request(e.request, { cache: 'no-cache' })); // revalidate, skip the 10-minute HTTP cache
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      } catch {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        throw new Error('offline and not cached');
      }
    }));
});
