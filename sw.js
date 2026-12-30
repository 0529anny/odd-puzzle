/* Offline support. Raise V when you deploy a new version. User photos never pass through here: they live in IndexedDB. */
const V = 'odd-puzzle-4.1', CORE = ['./', 'index.html', 'css/app.css', 'css/fonts.css', 'manifest.webmanifest', ...['app', 'auto', 'editor', 'engine', 'export', 'finder', 'photo', 'save', 'state', 'store', 'themes', 'util'].map(f => `js/${f}.js`), 'fonts/pretendard-regular.woff2', 'fonts/pretendard-semibold.woff2', 'fonts/urbanist-latin-400-normal.woff2', 'assets/finder.json', 'fonts/urbanist-latin-500-normal.woff2', 'fonts/urbanist-latin-600-normal.woff2', 'assets/ui/hero.webp', 'assets/ui/room-ice.webp', 'assets/ui/caustic.webp', 'assets/ui/rays.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x.startsWith('odd-puzzle')).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; const put = r => { if (r.ok) { const c = r.clone(); caches.open(V).then(k => k.put(e.request, c)); } return r; };
  const still = /\/(assets|fonts|icons)\//.test(u.pathname); // pictures and fonts: cache first. Code: network first, so updates arrive.
  e.respondWith(still ? caches.match(e.request).then(r => r || fetch(e.request).then(put)) : fetch(e.request).then(put).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
