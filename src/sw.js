// Service Worker: Spielen ohne Internet. Liste LIST und Kennung VERSION setzt der Bau ein (vite.config.ts).
// index.html kommt zuerst aus dem Netz, damit neue Versionen beim nächsten Start da sind, aber nur zusammen mit ihrem Programm: Dauert das länger als 4 s, startet die gespeicherte Fassung
// (die neue lädt der Browser über install im Hintergrund fertig). Alles andere trägt eine Prüfsumme.
const VERSION = '__VERSION__', LIST = __LIST__, PRE = 'katze-', NAME = PRE + VERSION, BASE = new URL('./', self.location.href).href;
const url = (p) => new URL(p, BASE).href, REV = new Map(LIST.map(([p, h]) => [url(p), h])), key = (u, h) => u + '?v=' + h;
const all = async () => (await caches.keys()).filter((k) => k.startsWith(PRE));
/** gespeicherte Datei suchen: erst diese Version, dann die vorige (offene Seiten laden noch deren Kacheln nach) */
const find = async (u) => { const h = REV.get(u); if (h) { const c = await caches.open(NAME), r = await c.match(key(u, h)); if (r) return r; } for (const n of await all()) if (n !== NAME) { const c = await caches.open(n); for (const q of await c.keys()) if (q.url.split('?')[0] === u) return c.match(q); } };
/** Programmdateien einer neuen Startseite, bis die Seite sie abholt */
const hold = new Map();
const fresh = async () => { // neue Startseite samt Programm und Stil, sonst null
  const r = await fetch(BASE, { cache: 'no-store' }); if (!r.ok) return null; const text = await r.clone().text(), need = [...new Set([...text.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => new URL(m[1], BASE).href))].filter((u) => u.startsWith(BASE));
  const ok = await Promise.all(need.map(async (u) => { if (hold.has(u) || (await find(u))) return true; const f = await fetch(u); if (!f.ok) return false; const b = await f.blob(); hold.set(u, new Response(b, { status: 200, headers: f.headers })); return true; })); return ok.every(Boolean) ? r : null;
};
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(NAME), old = (await all()).filter((n) => n !== NAME), todo = LIST.slice(); let bad = 0;
  const work = async () => { for (let f; (f = todo.shift()); ) { const u = url(f[0]), k = key(u, f[1]); if (await c.match(k)) continue; let r; for (const n of old) if ((r = await (await caches.open(n)).match(k))) break; if (!r) { r = await fetch(k, { cache: 'no-cache' }).catch(() => null); if (!r || !r.ok) { bad++; continue; } } await c.put(k, r); } };
  await Promise.all([work(), work(), work()]); if (bad) throw new Error(bad + ' Dateien fehlen'); /* unvollständig: beim nächsten Start weiter, alte Fassung bleibt */ await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // nur vollständige Fassungen werden aktiv; die vorige bleibt für noch offene Seiten, ältere weg
  const old = (await all()).filter((n) => n !== NAME); for (const n of old.slice(0, -1)) await caches.delete(n);
  const APP = await find(url('index.html')).then((r) => r.text()).then((h) => { const m = h.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/); return m ? url(m[1]) : ''; }).catch(() => ''); // läuft auf der Seite schon dieses Programm, braucht es keine Meldung
  await self.clients.claim(); for (const w of await self.clients.matchAll()) w.postMessage({ katze: old.length ? 'neu' : 'bereit', app: APP });
})()));
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(BASE)) return; const u = q.url.split(/[?#]/)[0];
  if (q.mode === 'navigate') { const stored = () => find(url('index.html')); e.respondWith((async () => {
    const old = await stored(); if (!old) return fetch(BASE, { cache: 'no-store' }).catch(() => Response.error());
    const net = fresh().catch(() => null), slow = new Promise((r) => setTimeout(r, 4000)); e.waitUntil(net);
    return (await Promise.race([net, slow])) || old; })()); return; }
  e.respondWith((async () => (await find(u)) || hold.get(u)?.clone() || fetch(q))());
});
