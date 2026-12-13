/* Travel Planner Pro – Service Worker
 * Bei jeder Auslieferung neuer Dateien VERSION erhöhen, dann erscheint in der App „Neue Version verfügbar“. */
const VERSION = 'tp-v3';
const P = u => new URL(u, self.registration.scope).href;
const INDEX = P('index.html');
const SHELL = ['./', 'index.html', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png',
  'icon-maskable-512.png', 'apple-touch-icon.png'].map(P);

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('tp-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') return e.respondWith(navigation(r));
  if (new URL(r.url).origin === location.origin) return e.respondWith(asset(r));
  // Alles andere (z. B. Wechselkurs-API) geht direkt ins Netz; die App hat dafür einen eigenen Offline-Fallback.
});

// Seite: Netz zuerst (max. 4 s), sonst Cache – so sind Online-Nutzer immer aktuell, Offline-Nutzer trotzdem bedient.
async function navigation(r) {
  const c = await caches.open(VERSION);
  try {
    const n = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(no, 4000))]);
    if (n.ok) { c.put(INDEX, n.clone()); return n; }
  } catch { /* offline oder zu langsam */ }
  return (await c.match(INDEX)) || (await c.match(P('./'))) || Response.error();
}
// Eigene statische Dateien: Cache zuerst.
async function asset(r) {
  const c = await caches.open(VERSION);
  const m = await c.match(r, { ignoreSearch: true });
  if (m) return m;
  try { const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n; } catch { return Response.error(); }
}
