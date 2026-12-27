import * as THREE from 'three';
import { Geo, L, rgb, RGB, V3, WHITE } from './geo';
import { Collision, CURB } from '../collision';
import { smooth, hyp } from '../util';
import { relief } from './relief';
import { bridgeLamps } from './landfine';
export interface DeckData { k: string; a: number[]; b: number[]; half: number; road: number; /** Fahrbahnhöhe bei a und b */ y: number; y2: number }
/** Gerade Brückenplatte: s längs ab a, o quer (rechts in Laufrichtung a->b positiv) */
export class Deck {
  len: number; dx: number; dz: number; ang: number;
  constructor(public d: DeckData) { const x = d.b[0] - d.a[0], z = d.b[1] - d.a[1]; this.len = hyp(x, z); this.dx = x / this.len; this.dz = z / this.len; this.ang = Math.atan2(this.dx, this.dz); }
  pos(s: number, o: number): [number, number] { return [this.d.a[0] + this.dx * s - this.dz * o, this.d.a[1] + this.dz * s + this.dx * o]; }
  /** Höhe der Fahrbahn; der Steg steigt von den Ufern leicht an */
  top(s: number) { return this.d.k === 'brv' ? this.d.y + 0.16 + 2.4 * smooth(0, 34, Math.min(s, this.len - s)) : this.d.y + ((this.d.y2 - this.d.y) * Math.max(0, Math.min(this.len, s))) / this.len; }
  at(x: number, z: number) { const X = x - this.d.a[0], Z = z - this.d.a[1], s = X * this.dx + Z * this.dz, o = -X * this.dz + Z * this.dx; return s < 0 || s > this.len || Math.abs(o) > this.d.half ? null : this.top(s) + (this.d.road && Math.abs(o) > this.d.road ? CURB : 0); }
}
/** Große Drau-Brücken, frei vereinfacht: Platte, Gehwege, Geländer, Tragwerk, Pfeiler; dazu Gleise */
export function buildDecks(list: DeckData[], rails: number[][], col: Collision, mat: THREE.Material): THREE.Object3D[] {
  const RV = list.find((d) => d.k === 'brv')!.y, out: THREE.Object3D[] = [], STEEL = rgb('#7c8a90'), RUST = rgb('#8a5a48'), CON = rgb('#cfcac0'), STONE = rgb('#b8ad9b'), DARK = rgb('#3a4146');
  for (const d of list) {
    const D = new Deck(d), g = new Geo(), fine = new Geo(), H = d.half, n = d.k === 'brv' ? 45 : Math.ceil(D.len / 8), P = (s: number, o: number, y: number): V3 => { const p = D.pos(s, o); return [p[0], y, p[1]]; }; col.decks.push(D); col.owner = 'deck';
    const strip = (o0: number, o1: number, dy: number, l: number, c: RGB, t: number) => { for (let i = 0; i < n; i++) { const a = (D.len * i) / n, b = (D.len * (i + 1)) / n, ya = D.top(a) + dy, yb = D.top(b) + dy; g.quad(P(b, o0, yb), P(b, o1, yb), P(a, o1, ya), P(a, o0, ya), l, c, [o0 / t, b / t, o1 / t, a / t]); } };
    const side = (o: number, y0: number, y1: number, l: number, c: RGB) => { for (let i = 0; i < n; i++) { const a = (D.len * i) / n, b = (D.len * (i + 1)) / n, A = D.top(a), B = D.top(b), q: [V3, V3, V3, V3] = [P(a, o, A + y0), P(b, o, B + y0), P(b, o, B + y1), P(a, o, A + y1)]; g.quad(q[0], q[1], q[2], q[3], l, c, [a / 2, 0, b / 2, (y1 - y0) / 2]); g.quad(q[1], q[0], q[3], q[2], l, c, [a / 2, 0, b / 2, (y1 - y0) / 2]); } };
    const T = d.k === 'brv' ? 0.4 : 0.9; // Plattendicke
    if (d.road) { strip(-d.road, d.road, 0.012, L.asphalt, rgb('#cfcdca'), 2.6); for (const s of [-1, 1]) { const a = s < 0 ? -H : d.road, b = s < 0 ? -d.road : H; strip(a, b, CURB, L.asphalt, WHITE, 2); side(s * d.road, 0, CURB, L.granite, rgb('#e6e3dc')); }
      const lanes = d.k === 'titov' ? [-4.3, 4.3] : [0]; for (const o of lanes) for (let s = 3; s < D.len - 3; s += 6) g.quad(P(s + 2.4, o - 0.06, D.top(s) + 0.024), P(s + 2.4, o + 0.06, D.top(s) + 0.024), P(s, o + 0.06, D.top(s) + 0.024), P(s, o - 0.06, D.top(s) + 0.024), L.paint, WHITE, [0, 0, 0.06, 1.2]); if (d.k === 'titov') { for (const o of [-0.24, 0.24]) side(o, 0, 0.55, L.concrete, CON); strip(-0.24, 0.24, 0.55, L.concrete, CON, 2); } }
    else if (d.k === 'brv') strip(-H, H, 0, L.wood, rgb('#b08a62'), 1.4); else { strip(-H, H, 0, L.gravel, rgb('#b9b2a8'), 2); for (const o of [-4, 0, 4]) for (const r of [-0.75, 0.75]) { strip(o + r - 0.04, o + r + 0.04, 0.16, L.plain, rgb('#8c6f5c'), 1); side(o + r, 0, 0.16, L.plain, rgb('#6a5648')); } }
    side(-H, -T, d.road ? CURB : 0, L.concrete, d.k === 'stari' ? RUST : CON); side(H, -T, d.road ? CURB : 0, L.concrete, d.k === 'stari' ? RUST : CON);
    for (let i = 0; i < n; i++) { const a = (D.len * i) / n, b = (D.len * (i + 1)) / n; g.quad(P(a, -H, D.top(a) - T), P(a, H, D.top(a) - T), P(b, H, D.top(b) - T), P(b, -H, D.top(b) - T), L.concrete, [CON[0] * 0.55, CON[1] * 0.55, CON[2] * 0.55], [0, a / 4, H / 2, b / 4]); }
    // Geländer
    const rail = (o: number) => { const e = d.road ? CURB : 0, c = d.k === 'stari' ? rgb('#4f5b52') : STEEL; for (const [y, w] of [[1.02, 0.05], [0.14, 0.025]]) for (let i = 0; i < n; i++) { const a = (D.len * i) / n, b = (D.len * (i + 1)) / n; g.tube(P(a, o, D.top(a) + e + y), P(b, o, D.top(b) + e + y), w, w, 5, L.plain, c); } for (let s = 0; s <= D.len; s += 0.45) { const p = Math.round(s / 0.45) % 5 === 0, y = D.top(s) + e, r = p ? 0.03 : 0.011; fine.tube(P(s, o, y), P(s, o, y + 1.02), r, r, 3, L.plain, c); } };
    if (d.k !== 'zelez') { rail(-H + 0.12); rail(H - 0.12); } else { // Stahlfachwerk der Eisenbahnbrücke
      const h = 6.5, m = 7.2, k = Math.floor(D.len / m); for (const o of [-H + 0.2, H - 0.2]) { for (const y of [0.3, h]) g.tube(P(0, o, D.top(0) + y), P(D.len, o, D.top(D.len) + y), 0.22, 0.22, 4, L.plain, STEEL); for (let i = 0; i <= k; i++) { const A = D.top(i * m), B = D.top((i + 1) * m); g.tube(P(i * m, o, A + 0.2), P(i * m, o, A + h), 0.12, 0.12, 4, L.plain, STEEL); if (i < k) { const u = i % 2; g.tube(P(i * m, o, A + (u ? 0.3 : h)), P((i + 1) * m, o, B + (u ? h : 0.3)), 0.13, 0.13, 4, L.plain, STEEL); } } } for (let i = 0; i <= k; i++) g.tube(P(i * m, -H + 0.2, D.top(i * m) + h), P(i * m, H - 0.2, D.top(i * m) + h), 0.1, 0.1, 4, L.plain, STEEL); }
    if (d.k === 'stari') bridgeLamps(g, P, (s) => D.top(s), D.len, H);
    // Pfeiler und Tragwerk
    const piers = d.k === 'brv' ? [0.33, 0.67] : d.k === 'stari' ? [0.27, 0.49, 0.71] : d.k === 'titov' ? [0.24, 0.5, 0.76] : [0.32, 0.68], bed = RV - 1.5;
    for (const q of piers) { const s = D.len * q, w = d.k === 'brv' ? 0.45 : d.k === 'titov' ? 1.6 : 2.2, W2 = d.k === 'brv' ? 0.45 : H * 0.8, o: V3 = P(s, 0, 0), t = D.top(s) - T, c = d.k === 'titov' || d.k === 'brv' ? CON : STONE; g.box(o, D.ang, -W2, W2, bed, t, -w, w, L.concrete, c, 2.5); col.box(o[0], o[2], W2, w, D.ang, bed, t); if (d.k === 'stari' || d.k === 'zelez') { g.box(o, D.ang, -W2 - 0.9, W2 + 0.9, bed, RV + 3.6, -w - 0.7, w + 0.7, L.concrete, STONE, 2.5); col.box(o[0], o[2], W2 + 0.9, w + 0.7, D.ang, bed, RV + 3.6); } }
    if (d.k === 'stari') { const X = [0.045, ...piers, 0.955]; for (let i = 0; i + 1 < X.length; i++) for (const o of [-H * 0.72, 0, H * 0.72]) { const a = D.len * X[i] + 2, b = D.len * X[i + 1] - 2, N = 14, y = (t: number) => D.top(a + (b - a) * t) - 7.6 + 6.2 * (1 - (2 * t - 1) ** 2); for (let k = 0; k < N; k++) { const t = k / N, u = (k + 1) / N; g.tube(P(a + (b - a) * t, o, y(t)), P(a + (b - a) * u, o, y(u)), 0.28, 0.28, 4, L.plain, RUST); g.tube(P(a + (b - a) * t, o, y(t)), P(a + (b - a) * t, o, D.top(a + (b - a) * t) - T), 0.1, 0.1, 4, L.plain, RUST); } } }
    if (d.k === 'titov') for (const o of [-H * 0.55, H * 0.55]) for (let i = 0; i < n; i++) g.box(P((D.len * i) / n, o, D.top((D.len * (i + 0.5)) / n)), D.ang, -2.6, 2.6, -3.2, -T, i ? 0 : 3, D.len / n - (i === n - 1 ? 3 : 0), L.concrete, CON, 3, false);
    if (d.k === 'zelez') for (const o of [-3, 3]) for (let i = 0; i < n; i++) g.box(P((D.len * i) / n, o, D.top((D.len * (i + 0.5)) / n)), D.ang, -0.4, 0.4, -2.2, -T, 0, D.len / n, L.plain, STEEL, 3, false);
    // Widerlager
    for (const s of [0, D.len]) { const q = s ? D.len - 4 : 0; if (d.k === 'brv') continue; g.box(P(q, 0, 0), D.ang, -H + 0.05, H - 0.05, RV - 1, D.top(s) - T, 0, 4, L.concrete, d.k === 'titov' ? CON : STONE, 2.5); const c = P(q + 2, 0, 0); col.box(c[0], c[2], H - 0.05, 2, D.ang, RV - 1, D.top(s) - T); }
    // Begehbare Platten
    const box = (s0: number, s1: number, o0: number, o1: number, b: number, t: number, f = 0) => { const c = D.pos((s0 + s1) / 2, (o0 + o1) / 2); col.box(c[0], c[1], (o1 - o0) / 2, (s1 - s0) / 2, D.ang, b, t, f); };
    if (d.k === 'brv') for (let i = 0; i < n; i++) { const a = (D.len * i) / n, b = (D.len * (i + 1)) / n, y = D.top((a + b) / 2); box(a, b, -H, H, y - T, y); for (const o of [-H + 0.12, H - 0.12]) box(a, b, o - 0.04, o + 0.04, y, y + 1.05, 1); }
    else for (let s = 0; s < D.len; s += 1.5) { const e = Math.min(D.len, s + 1.5), y = D.top((s + e) / 2); if (d.road) { box(s, e, -d.road, d.road, y - T, y + 0.012); box(s, e, -H, -d.road, y - T, y + CURB); box(s, e, d.road, H, y - T, y + CURB); } else box(s, e, -H, H, y - T, y); if (d.k === 'titov') box(s, e, -0.24, 0.24, y - T, y + 0.55); for (const o of [-H + 0.12, H - 0.12]) box(s, e, o - 0.05, o + 0.05, y - T, y + (d.road ? CURB : 0) + 1.05, 1); }
    const m = new THREE.Mesh(g.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m); if (fine.i.length) { const e = new THREE.Mesh(fine.build(), mat); e.matrixAutoUpdate = false; e.userData.deck = D; out.push(e); }
  }
  col.owner = '';
  // Gleise auf Schotter
  const g = new Geo(); g.H = relief; for (const r of rails) for (let i = 2; i < r.length; i += 2) { const ax = r[i - 2] / 100, az = r[i - 1] / 100, bx = r[i] / 100, bz = r[i + 1] / 100, l = hyp(bx - ax, bz - az), a = Math.atan2(bx - ax, bz - az); if (list.some((d) => d.k === 'zelez' && new Deck(d).at((ax + bx) / 2, (az + bz) / 2) !== null) || l < 0.5) continue; const m = Math.ceil(l / 8); for (let k = 0; k < m; k++) { const o: V3 = [ax + ((bx - ax) * k) / m, 0, az + ((bz - az) * k) / m]; for (const s of [-0.75, 0.75]) g.box(o, a, s - 0.035, s + 0.035, CURB, CURB + 0.16, 0, l / m, L.plain, rgb('#8c6f5c')); const q = l / m / 2, cx = o[0] + Math.sin(a) * q, cz = o[2] + Math.cos(a) * q, y = relief.h(cx, cz) + CURB; for (const s of [-0.75, 0.75]) col.box(cx + Math.cos(a) * s, cz - Math.sin(a) * s, 0.035, q, a, y - 0.3, y + 0.16); } for (let s = 0.3; s < l; s += 1.3) { const t = s / l; const X = ax + (bx - ax) * t, Z = az + (bz - az) * t, u = Math.cos(a), w = Math.sin(a), Q = (p: number, q: number): V3 => [X + u * p + w * q, CURB + 0.05, Z - w * p + u * q]; { const y = relief.h(X, Z) + CURB; col.box(X, Z, 1.25, 0.13, a, y - 0.2, y + 0.05); } g.quad(Q(-1.25, 0.13), Q(1.25, 0.13), Q(1.25, -0.13), Q(-1.25, -0.13), L.concrete, rgb('#b0a898')); } }
  if (g.i.length) { const m = new THREE.Mesh(g.build(), mat); m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m); } void DARK; return out;
}
