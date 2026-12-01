/* Offline support for the source library: the app is cached on install, and each text as it is read. */
const VERSION = '__VERSION__';
const CACHE = 'srclib-' + VERSION;
const CORE = ['./', 'app.js', 'app.css', 'data/catalog.json', 'manifest.webmanifest'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('srclib-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  // the network first, so corrections arrive; the cache when offline
  ev.respondWith(caches.open(CACHE).then(async c => {
    try {
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch (_) {
      return (await c.match(req, { ignoreSearch: true })) ||
        (req.mode === 'navigate' && await c.match('./')) ||
        new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  }));
});
