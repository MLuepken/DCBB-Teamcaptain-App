/* Service Worker: App offline nutzbar.
   - App-Dateien: aus dem Cache, im Hintergrund aktualisiert (nächster Start hat die neue Version).
   - data/*.json: zuerst Netz (max. 5 s), sonst letzter gespeicherter Stand (Header X-DCBB-Cache: 1).
   Bei Änderungen an App-Dateien VERSION erhöhen. */
const VERSION = 'v10';
const SHELL = 'dcbb-shell-' + VERSION, DATA = 'dcbb-data';
const FILES = ['./', 'index.html', 'css/app.css', 'js/checkout.js', 'js/board.js', 'js/trainer.js', 'js/rechnen.js', 'js/stelldich.js', 'js/training.js', 'js/app.js', 'manifest.webmanifest',
  'img/logo_w.png', 'img/logo.png', 'img/icon-192.png', 'img/icon-512.png', 'img/icon-maskable-512.png', 'img/apple-touch-icon.png',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2',
  'fonts/inter-latin-700-normal.woff2', 'fonts/oswald-latin-500-normal.woff2', 'fonts/oswald-latin-600-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dcbb-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function dataKey(url) { const u = new URL(url); u.search = ''; return u.href; }
async function fromData(req) {
  const cache = await caches.open(DATA), key = dataKey(req.url);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000))]);
    if (res.ok) await cache.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (!hit) throw err;
    const h = new Headers(hit.headers); h.set('X-DCBB-Cache', '1');
    return new Response(await hit.blob(), { status: 200, headers: h });
  }
}
async function fromShell(req, ev) {
  const cache = await caches.open(SHELL), hit = await cache.match(req, { ignoreSearch: true });
  const net = fetch(req).then(res => { if (res.ok && res.type === 'basic') cache.put(req, res.clone()); return res; });
  if (hit) { ev.waitUntil(net.catch(() => {})); return hit; }
  try { return await net; }
  catch (e) { if (req.mode === 'navigate') { const idx = await cache.match('index.html'); if (idx) return idx; } throw e; }
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/\/data\/[^/]+\.json$/.test(url.pathname)) e.respondWith(fromData(req));
  else e.respondWith(fromShell(req, e));
});
