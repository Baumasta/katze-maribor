// Service Worker: Spielen ohne Internet. Liste LIST und Kennung VERSION setzt der Bau ein (vite.config.ts).
// index.html kommt immer zuerst aus dem Netz, damit neue Versionen beim nächsten Start sicher da sind; alles andere trägt eine Prüfsumme.
const VERSION = '__VERSION__', LIST = __LIST__, PRE = 'katze-', NAME = PRE + VERSION, BASE = new URL('./', self.location.href).href;
const url = (p) => new URL(p, BASE).href, REV = new Map(LIST.map(([p, h]) => [url(p), h])), key = (u, h) => u + '?v=' + h;
const all = async () => (await caches.keys()).filter((k) => k.startsWith(PRE));
/** gespeicherte Datei suchen: erst diese Version, dann die vorige (offene Seiten laden noch deren Kacheln nach) */
const find = async (u) => { const h = REV.get(u); if (h) { const c = await caches.open(NAME), r = await c.match(key(u, h)); if (r) return r; } for (const n of await all()) if (n !== NAME) { const c = await caches.open(n); for (const q of await c.keys()) if (q.url.split('?')[0] === u) return c.match(q); } };
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(NAME), old = (await all()).filter((n) => n !== NAME), todo = LIST.slice(); let bad = 0;
  const work = async () => { for (let f; (f = todo.shift()); ) { const u = url(f[0]), k = key(u, f[1]); if (await c.match(k)) continue; let r; for (const n of old) if ((r = await (await caches.open(n)).match(k))) break; if (!r) { r = await fetch(k, { cache: 'no-cache' }).catch(() => null); if (!r || !r.ok) { bad++; continue; } } await c.put(k, r); } };
  await Promise.all([work(), work(), work()]); if (bad) throw new Error(bad + ' Dateien fehlen'); /* unvollständig: beim nächsten Start weiter, alte Fassung bleibt */ await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // nur vollständige Fassungen werden aktiv; die vorige bleibt für noch offene Seiten, ältere weg
  const old = (await all()).filter((n) => n !== NAME); for (const n of old.slice(0, -1)) await caches.delete(n);
  await self.clients.claim(); for (const w of await self.clients.matchAll()) w.postMessage({ katze: old.length ? 'neu' : 'bereit' });
})()));
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(BASE)) return; const u = q.url.split(/[?#]/)[0];
  if (q.mode === 'navigate') { const stored = () => find(url('index.html')); e.respondWith((async () => {
    const net = fetch(BASE, { cache: 'no-store' }).then((r) => (r.ok ? r : null)).catch(() => null), slow = new Promise((r) => setTimeout(r, 6000));
    return (await Promise.race([net, slow])) || (await stored()) || (await net) || Response.error(); })()); return; }
  e.respondWith((async () => (await find(u)) || fetch(q))());
});
