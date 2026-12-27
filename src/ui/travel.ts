import { hyp } from '../util';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import { START } from '../cat/cat';
import { Key, onLang, t } from '../i18n';
/** Schnellreise: Ziele mit Blickrichtung, dazu eine kleine Karte aus den Spieldaten */
export interface Place { id: Key; x: number; z: number; yaw: number }
/** Standort auf der Karte, solange die Katze in einem Innenraum ist */
export const inner = { at: [-22, -56.4] };
export const PLACES: Place[] = [
  { id: 'pHome', x: START.x, z: START.z, yaw: START.yaw }, { id: 'pSchool', x: -12.4, z: -56.4, yaw: -Math.PI / 2 }, { id: 'pPark', x: -146, z: 12, yaw: -1.9 }, { id: 'pPonds', x: -254, z: -668, yaw: -1.85 },
  { id: 'pSquare', x: -470, z: 688, yaw: -2.96 }, { id: 'pLent', x: -556, z: 779, yaw: -2.5 }, { id: 'pPyramid', x: 48, z: -496, yaw: -0.25 },
];
const $ = (id: string) => document.getElementById(id)!;
/** Kartenbild eines Ausschnitts ab (X0, Z0), K Bildpunkte je Meter */
export function paintMap(city: City, c: CanvasRenderingContext2D, X0: number, Z0: number, K: number, W: number, H: number) {
  const B = city.base as any, px = (x: number) => (x - X0) * K, pz = (z: number) => (z - Z0) * K, ring = (r: number[], s: number) => { c.beginPath(); for (let i = 0; i < r.length; i += 2) c.lineTo(px(r[i] / s), pz(r[i + 1] / s)); c.closePath(); }, near = (x: number, z: number, m: number) => x > X0 - m && z > Z0 - m && x < X0 + W / K + m && z < Z0 + H / K + m, wide = Math.max(1, K * 1.1);
  c.fillStyle = '#e9e2d2'; c.fillRect(0, 0, W, H); const R = B.relief, n = Math.floor((R.w - 1) / 2) + 1; [...(B.kinds as string)].forEach((k, i) => { const q = { f: '#b9cfa0', g: '#d5dfb8', v: '#d3d69e' }[k], x = R.x0 + (i % n) * 16, z = R.z0 + Math.floor(i / n) * 16; if (q && near(x, z, 16)) { c.fillStyle = q; c.fillRect(px(x - 8), pz(z - 8), 16 * K + 1, 16 * K + 1); } });
  c.fillStyle = '#c3d9a2'; for (const p of B.park) for (const r of p) { ring(r, 100); c.fill(); } c.fillStyle = '#86b6d4'; for (const p of B.ponds) for (const r of p) { ring(r, 100); c.fill(); }
  c.lineCap = c.lineJoin = 'round'; for (const [w, q] of [[4.2, '#c9bfab'], [2.8, '#fffdf6']] as [number, string][]) { c.strokeStyle = q; c.lineWidth = w * wide; for (const s of city.streets) { c.beginPath(); for (let i = 0; i < s.p.length; i += 2) c.lineTo(px(s.p[i]), pz(s.p[i + 1])); c.stroke(); } }
  c.strokeStyle = '#fffdf6'; for (const d of B.decks) { c.lineWidth = d.half * 2 * K; c.beginPath(); c.moveTo(px(d.a[0]), pz(d.a[1])); c.lineTo(px(d.b[0]), pz(d.b[1])); c.stroke(); }
  c.fillStyle = '#c0a58c'; for (const b of B.far) if (near(b[2] / 10, b[3] / 10, 90)) { ring(b.slice(2), 10); c.fill(); } c.fillStyle = '#a4502f'; for (const l of B.lands) { ring(l.p, 100); c.fill(); }
}
export function initTravel(city: City, cat: Cat, go: (p: Place) => void, marks: () => { paws: number[][] | [number, number, number?][] }) {
  const cv = $('map') as HTMLCanvasElement, [X0, Z0, X1, Z1] = city.base.box, K = 0.42, W = Math.round((X1 - X0) * K), H = Math.round((Z1 - Z0) * K), px = (x: number) => (x - X0) * K, pz = (z: number) => (z - Z0) * K; cv.width = W; cv.height = H; let back: HTMLCanvasElement | null = null;
  const base = () => { back = document.createElement('canvas'); back.width = W; back.height = H; paintMap(city, back.getContext('2d')!, X0, Z0, K, W, H); };
  const list = $('places'), draw = () => { if (!back) base(); const c = cv.getContext('2d')!; c.drawImage(back!, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 19px system-ui,Roboto,sans-serif';
    c.fillStyle = '#e8a41c'; c.strokeStyle = '#6b4300'; c.lineWidth = 1.5; for (const p of marks().paws) { c.beginPath(); c.arc(px(p[0]), pz(p[1]!), 7, 0, 7); c.fill(); c.stroke(); } // gefundene Pfoten
    PLACES.forEach((p, i) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(px(p.x), pz(p.z), 17, 0, 7); c.fill(); c.fillStyle = '#9c4f12'; c.beginPath(); c.arc(px(p.x), pz(p.z), 14, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(String(i + 1), px(p.x), pz(p.z) + 1); });
    c.save(); { const [x, z] = cat.x > 2000 ? inner.at : [cat.x, cat.z]; c.translate(px(x), pz(z)); } c.rotate(Math.PI - cat.yaw); c.fillStyle = '#1f5fa8'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -17); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath(); c.stroke(); c.fill(); c.restore(); };
  const fill = () => { list.replaceChildren(...PLACES.map((p, i) => { const b = document.createElement('button'), n = document.createElement('i'); n.textContent = String(i + 1); b.append(n, t(p.id)); b.onclick = () => go(p); return b; })); }; onLang(fill); fill();
  cv.onclick = (e) => { const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H; let b = 60, q: Place | null = null; for (const p of PLACES) { const d = hyp(px(p.x) - x, pz(p.z) - y); if (d < b) { b = d; q = p; } } if (q) go(q); };
  return draw;
}
