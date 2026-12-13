// Kunimiz offline support. The app has no server data: once its files are
// cached, it opens and works without internet. Pages are fetched fresh when
// online (so updates arrive) and fall back to the cached copy when offline.
// URLs are relative to the worker's scope, so the site can live under a sub-path.
const CACHE = 'kunimiz-v2';
const SCOPE = self.registration.scope; // e.g. https://user.github.io/kunimiz-app/
const at = (p) => new URL(p, SCOPE).href;
const CORE = ['', 'welcome/', 'tasks/', 'habits/', 'notes/', 'notifications/', 'settings/', 'manifest.webmanifest', 'icon.svg'].map(at);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const save = (req, res) => {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  const path = new URL(req.url).pathname;

  // Built files have content hashes in their names: the cached copy never goes stale.
  if (path.includes('/_next/static/') || /\.(png|svg|webp|woff2)$/.test(path)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => save(req, res))));
    return;
  }

  // Pages and everything else: network first, cache when offline.
  e.respondWith(
    fetch(req)
      .then((res) => save(req, res))
      .catch(() => caches.match(req).then((hit) => hit || caches.match(at('')))),
  );
});
