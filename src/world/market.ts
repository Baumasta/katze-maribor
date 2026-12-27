import { hyp } from '../util';
import { season } from './season';
import * as THREE from 'three';
import { Geo, rgb, RGB, V3 } from './geo';
import { L } from './textures';
import { GLOW } from './env';
import { relief } from './relief';
import { Collision, CURB } from '../collision';
import { lamps } from './props';
import { load, save } from '../store';
import { wares } from './wares';

/** Adventmarkt am Hauptplatz: Hütten, Lichterketten und Baum in EINEM Netz; Lage, Waren und Aufbau frei erfunden, ohne Namen und Marken */
export type Fair = 'auto' | 'on' | 'off';
export const FAIRS: Fair[] = ['auto', 'on', 'off'];
const TREE = [-450, 668], KEY = 'markt', SEE = 170;
/** Hütten: x, z, Winkel der offenen Seite */
export const HUTS: number[][] = [...[-460, -456.2, -452.4, -448.6, -444.8, -441].map((x) => [x, 659.6, 0]), ...[-457.4, -453.6, -449.8, -446, -442.2].map((x) => [x, 676.4, Math.PI]), ...[659.4, 663.2, 667, 670.8, 674.6].map((z) => [-474, z, Math.PI / 2])];
/** Stehtische und Strohballen */
const TABLES = [[-458.4, 664.6], [-456.2, 671.6], [-443.6, 664.4], [-442.6, 671.8]], BALES = [[-455.2, 666.2, 0.5], [-444.6, 669, 1.9], [-448.2, 663.2, -0.2]];
const WOOD = rgb('#8a5f3a'), DARK = rgb('#5e3f28'), PALE = rgb('#c49a68'), GREEN = rgb('#2f5a35'), WARM = rgb('#ffd98a'), REDS = ['#b3261c', '#c8963c', '#e8e2d4', '#2f6a48', '#7a2f4a'].map(rgb), BULB = ['#ffd27a', '#ffd27a', '#ff6a4a', '#7ad08a', '#7ab0ff'].map(rgb);

function rnd(s: number) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const bulb = (g: Geo, p: V3, c: RGB, r = 0.032) => { for (const [y, q] of [[r * 1.3, 1], [-r * 1.3, -1]]) { const k = g.p.length / 3; for (let i = 0; i < 4; i++) { const w = i * 1.571; g.v([p[0] + Math.cos(w) * r, p[1], p[2] + Math.sin(w) * r], [Math.cos(w), 0, Math.sin(w)], 0, 0, L.plain + GLOW, c); } g.v([p[0], p[1] + y, p[2]], [0, q, 0], 0, 0, L.plain + GLOW, c); for (let i = 0; i < 4; i++) q > 0 ? g.i.push(k + i, k + 4, k + ((i + 1) % 4)) : g.i.push(k + ((i + 1) % 4), k + 4, k + i); } };
const ball = (g: Geo, p: V3, r: number, c: RGB, l: number = L.plain) => { const k = g.p.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 7; i++) { const a = (j / 4) * Math.PI, w = (i / 7) * 6.2832, n: V3 = [Math.sin(a) * Math.cos(w), Math.cos(a), Math.sin(a) * Math.sin(w)]; g.v([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, i / 7, j / 4, l, c); } for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) { const a = k + j * 8 + i; g.i.push(a, a + 1, a + 9, a, a + 9, a + 8); } };
/** durchhängende Lichterkette von a nach b */
function chain(g: Geo, a: V3, b: V3, sag: number, gap: number, warm = true) { const l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / gap)), at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], m = Math.max(1, Math.round(n / 3)); for (let i = 0; i < m; i++) g.tube(at(i / m), at((i + 1) / m), 0.008, 0.008, 3, L.plain, rgb('#26332a')); for (let i = 1; i < n; i++) { const p = at(i / n); bulb(g, [p[0], p[1] - 0.04, p[2]], warm ? BULB[0] : BULB[i % 5]); } }

function hut(g: Geo, n: number, a: number, X: number, Z: number) {
  const r = rnd(97 + n * 131), c = Math.cos(a), s = Math.sin(a), P = (x: number, y: number, z: number): V3 => [X + x * c + z * s, y, Z - x * s + z * c], O: V3 = [X, 0, Z], B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, l: number, col: RGB, sc = 1.2, sk = true) => g.box(O, a, x0, x1, y0, y1, z0, z1, l, col, sc, sk), accent = REDS[n % 4 === 2 ? 3 : n % 4];
  B(-1.3, 1.3, -0.25, 0.1, -0.95, 0.95, L.wood, DARK); B(-1.3, 1.3, 0.1, 2.12, -0.95, -0.89, L.wood, WOOD); for (const e of [-1, 1]) B(e > 0 ? 1.24 : -1.3, e > 0 ? 1.3 : -1.24, 0.1, 2.12, -0.89, 0.95, L.wood, WOOD); B(-1.24, 1.24, 0.1, 0.92, 0.89, 0.95, L.wood, WOOD); B(-1.36, 1.36, 0.92, 0.98, 0.55, 1.2, L.wood, PALE, 1.2, false); B(-1.3, 1.3, 1.98, 2.12, 0.87, 0.95, L.wood, DARK, 1.2, false);
  // Giebeldach, First längs; Unterseite für den Blick aus Katzenhöhe
  const e = 1.32, y0 = 2.72 - e * 0.46, W = 1.5, R = rgb('#6e4a33'), Q = (z: number, y: number, z2: number, y2: number, f: boolean, col: RGB) => { const p: V3[] = [P(-W, y, z), P(W, y, z), P(W, y2, z2), P(-W, y2, z2)]; f ? g.quad(p[0], p[1], p[2], p[3], L.wood, col, [0, 0, 3, 1.4]) : g.quad(p[1], p[0], p[3], p[2], L.wood, col, [0, 0, 3, 1.4]); };
  Q(e, y0, 0, 2.72, true, R); Q(-e, y0, 0, 2.72, false, R); Q(e, y0 - 0.05, 0, 2.67, false, DARK); Q(-e, y0 - 0.05, 0, 2.67, true, DARK); B(-W, W, y0 - 0.09, y0 + 0.005, e - 0.03, e + 0.01, L.wood, accent, 1.2, false); B(-W, W, y0 - 0.09, y0 + 0.005, -e - 0.01, -e + 0.03, L.wood, DARK, 1.2, false);
  for (const x of [-1.27, 1.27]) for (const z of [1, -1]) { const p: V3[] = [P(x, 2.08, 0.95 * z), P(x, 2.08, 0), P(x, 2.69, 0), P(x, 2.26, 0.95 * z)]; g.quad(p[0], p[1], p[2], p[3], L.wood, WOOD); g.quad(p[1], p[0], p[3], p[2], L.wood, WOOD); }
  // Tannengirlande, Lichterkette, Regal, Waren
  for (let i = 0; i < 7; i++) { const x0 = -1.35 + i * 0.386, m = 0.05 + r() * 0.02; g.tube(P(x0, 1.97, 0.98), P(x0 + 0.193, 1.9, 1), m, m, 5, L.hedge, GREEN); g.tube(P(x0 + 0.193, 1.9, 1), P(x0 + 0.386, 1.97, 0.98), m, m, 5, L.hedge, GREEN); if (i % 2) ball(g, P(x0 + 0.193, 1.83, 1.02), 0.05, accent); }
  for (let i = 0; i <= 10; i++) bulb(g, P(-W + i * 0.3, y0 - 0.13, e), BULB[0]); for (const x of [-W, W]) for (let i = 1; i < 5; i++) bulb(g, P(x, y0 + (2.72 - y0) * (i / 5) - 0.05, e * (1 - i / 5)), BULB[0]);
  B(-1.2, 1.2, 1.3, 1.34, -0.89, -0.62, L.wood, PALE, 1.2, false); B(-0.3, 0.3, 2.3, 2.34, 0.1, 0.24, L.plain + GLOW, WARM, 1, false);
}
/** Waren für die Ferne */
function plain(g: Geo, n: number, a: number, X: number, Z: number) {
  const r = rnd(97 + n * 131), c = Math.cos(a), s = Math.sin(a), P = (x: number, y: number, z: number): V3 => [X + x * c + z * s, y, Z - x * s + z * c], O: V3 = [X, 0, Z], B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, l: number, col: RGB, sc = 1.2, sk = true) => g.box(O, a, x0, x1, y0, y1, z0, z1, l, col, sc, sk); const kind = n % 4;
  for (let i = 0; i < 9; i++) { const x = -1.08 + i * 0.27, h = 0.09 + r() * 0.14, k = REDS[Math.floor(r() * 5)]; if (kind === 1) g.tube(P(x, 1.34, -0.76), P(x, 1.34 + h + 0.05, -0.76), 0.055, 0.045, 6, L.plain, k, true); else if (kind === 2) ball(g, P(x, 1.42, -0.76), 0.08, k); else B(x - 0.08, x + 0.08, 1.34, 1.34 + h, -0.84, -0.68, L.plain, k); }
  if (kind === 0) { for (let i = 0; i < 2; i++) { const x = -0.7 + i * 1.3; g.tube(P(x, 0.98, 0.8), P(x, 1.24, 0.8), 0.17, 0.18, 10, L.plain, rgb('#a5642e'), true); g.tube(P(x, 1.24, 0.8), P(x, 1.3, 0.8), 0.19, 0.03, 10, L.plain, rgb('#b8783e'), true); } for (let i = 0; i < 6; i++) g.tube(P(-0.36 + (i % 3) * 0.13, 0.98, 0.84 + Math.floor(i / 3) * 0.14), P(-0.36 + (i % 3) * 0.13, 1.07, 0.84 + Math.floor(i / 3) * 0.14), 0.036, 0.04, 6, L.plain, REDS[i % 2 ? 0 : 3], true); }
  else if (kind === 1) for (let i = 0; i < 12; i++) { const x = -1.15 + (i % 6) * 0.42, z = 0.7 + Math.floor(i / 6) * 0.27, h = 0.08 + r() * 0.14; g.tube(P(x, 0.98, z), P(x, 0.98 + h, z), 0.05, 0.045, 7, L.plain, REDS[Math.floor(r() * 5)], true); bulb(g, P(x, 1 + h, z), BULB[0], 0.014); }
  else if (kind === 2) for (let i = 0; i < 10; i++) { const x = -1.12 + (i % 5) * 0.5, z = 0.7 + Math.floor(i / 5) * 0.28; B(x - 0.17, x + 0.17, 0.98, 1.03, z - 0.11, z + 0.11, L.wood, WOOD); for (let j = 0; j < 3; j++) ball(g, P(x - 0.1 + j * 0.1, 1.06, z), 0.045, REDS[(i + j) % 5]); }
  else for (let i = 0; i < 8; i++) { const x = -1.1 + (i % 4) * 0.62, z = 0.7 + Math.floor(i / 4) * 0.27; B(x - 0.2, x + 0.2, 0.98, 1.0, z - 0.1, z + 0.1, L.plain, rgb('#efe7d6')); for (let j = 0; j < 4; j++) B(x - 0.17 + j * 0.09, x - 0.1 + j * 0.09, 1.0, 1.035 + r() * 0.03, z - 0.07, z + 0.07, L.plain, rgb(['#a8652c', '#8a4a24', '#c58a48', '#6a3a22'][(i + j) % 4])); }
}
function tree(g: Geo, X: number, Z: number) {
  const r = rnd(4711), H = 9.4, T = 15, rad = (y: number) => 2.75 * (1 - (y - 1) / (H - 0.7)); g.tube([X, -0.2, Z], [X, H - 0.4, Z], 0.17, 0.04, 8, L.bark, rgb('#8a6a4c')); g.tube([X, 1.3, Z], [X, H - 0.5, Z], 1.35, 0.05, 9, L.hedge, rgb('#1c3a24'));
  for (let t = 0; t < T; t++) { const y = 1.15 + (t / T) * (H - 1.75), q = rad(y), n = Math.max(6, Math.round(5 + q * 6)); for (let i = 0; i < n; i++) { const w = ((i + (t % 2) * 0.5) / n) * 6.2832 + (r() - 0.5) * 0.2, c = Math.cos(w), s = Math.sin(w), l = q * (0.88 + r() * 0.24), P = (d: number, h: number, e = 0): V3 => [X + c * d - s * e, y + h, Z + s * d + c * e], k = 0.75 + r() * 0.4, col: RGB = [GREEN[0] * k, GREEN[1] * k, GREEN[2] * k], f = Math.min(1, 0.45 + q * 0.25); g.tube(P(l * 0.15, 0.34 * f), P(l * 0.72, 0.02), 0.17 * f, 0.15 * f, 4, L.hedge, col); g.tube(P(l * 0.7, 0.03), P(l, 0.02), 0.15 * f, 0.02, 4, L.hedge, col); for (const e of [-1, 1]) g.tube(P(l * 0.5, 0.1), P(l * 0.82, 0.0, e * 0.3 * f), 0.11 * f, 0.02, 3, L.hedge, col); if (r() < 0.36) ball(g, P(l * 0.93, -0.12), 0.075, REDS[Math.floor(r() * 3)]); } }
  // Lichterkette in Schraubenlinie, Stern an der Spitze
  for (let i = 0; i < 190; i++) { const u = 1 - Math.sqrt(1 - i / 192), y = 1.3 + u * (H - 2.1), w = i * 0.52, q = rad(y) * 1.0 + 0.03; bulb(g, [X + Math.cos(w) * q, y + 0.05, Z + Math.sin(w) * q], BULB[i % 5], 0.04); }
  const S = L.plain + GLOW; for (let k = 0; k < 5; k++) { const w = (k / 5) * 6.2832 + 1.571, p = (a: number, d: number, z: number): V3 => [X + Math.cos(a) * d, H + 0.05 + Math.sin(a) * d, Z + z], A = p(w, 0.42, 0), l = p(w + 0.628, 0.17, 0), q = p(w - 0.628, 0.17, 0); for (const z of [0.07, -0.07]) { const C = p(0, 0, z); z > 0 ? (g.quad(C, q, A, A, S, WARM), g.quad(C, A, l, l, S, WARM)) : (g.quad(C, A, q, q, S, WARM), g.quad(C, l, A, A, S, WARM)); } }
  g.box([X, 0, Z], 0.4, -0.75, 0.75, -0.2, 0.42, -0.75, 0.75, L.wood, WOOD, 1.2); for (let i = 0; i < 9; i++) { const w = i * 0.7, d = 1.15 + (i % 3) * 0.16, s = 0.13 + r() * 0.1, h = 0.16 + r() * 0.2, c = REDS[i % 5], o: V3 = [X + Math.cos(w) * d, 0, Z + Math.sin(w) * d]; g.box(o, w, -s, s, 0, h, -s, s, L.plain, c); g.box(o, w, -s - 0.004, s + 0.004, 0, h + 0.004, -0.025, 0.025, L.plain, REDS[(i + 2) % 5]); }
}
export class Market {
  mode: Fair; on = false; group = new THREE.Group(); /** Standplätze der Verkäufer: x, z, Winkel */ posts: number[][] = HUTS.map(([x, z, a]) => [x + Math.sin(a) * 0.05, z + Math.cos(a) * 0.05, a]);
  private gen: Generator<undefined, THREE.BufferGeometry> | null = null; private mesh: THREE.Mesh | null = null; /** Waren je Hüttengruppe: nah und fern */ private kits: { x: number; z: number; near: THREE.Mesh; far: THREE.Mesh }[] = []; lite = false;
  constructor(private col: Collision, private mat: THREE.Material) { const m = load<Fair>('markt', 'auto'); this.mode = FAIRS.includes(m) ? m : 'auto'; this.group.visible = false; this.apply(); }
  set(m: Fair) { this.mode = m; save('markt', m); this.apply(); }
  /** im Dezember von selbst aufgebaut */
  apply() { const w = this.mode === 'on' || (this.mode === 'auto' && new Date().getMonth() === 11 && season.now === 'winter'); if (w === this.on) return; this.on = w; if (w) this.solid(); else { this.col.drop(KEY); lamps.delete(KEY); this.group.visible = false; } }
  update(x: number, z: number) {
    if (!this.on) return; const d = hyp(x - TREE[0], z - TREE[1]); this.group.visible = d < SEE + 30 && !!this.mesh; if (this.mesh) { if (this.group.visible) for (const k of this.kits) { const n = hyp(x - k.x, z - k.z) < (this.lite ? 13 : 26); k.near.visible = n; k.far.visible = !n; } return; } if (d > SEE + 90) return;
    if (!this.gen) { this.gen = this.build(); return; } const e = this.gen.next(); if (e.done) { const o = (this.mesh = new THREE.Mesh(e.value, this.mat)); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; this.group.add(o); this.gen = null; }
  }
  private *build(): Generator<undefined, THREE.BufferGeometry> {
    const g = new Geo(), at = (x: number, z: number) => (g.lift = relief.h(x, z) + CURB); for (const [i, [x, z, a]] of HUTS.entries()) { at(x, z); hut(g, i, a, x, z); if (i % 4 === 3) yield; }
    for (let k = 0; k < HUTS.length; k += 4) { const l = HUTS.slice(k, k + 4), N = new Geo(), F = new Geo(); for (const [i, [x, z, a]] of l.entries()) { N.lift = F.lift = relief.h(x, z) + CURB; wares(N, k + i, a, x, z); plain(F, k + i, a, x, z); yield; } const M = (b: THREE.BufferGeometry, cast: boolean) => { const o = new THREE.Mesh(b, this.mat); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; o.visible = false; this.group.add(o); return o; }; this.kits.push({ x: l.reduce((s, h) => s + h[0], 0) / l.length, z: l.reduce((s, h) => s + h[1], 0) / l.length, near: M(yield* N.steps(), false), far: M(yield* F.steps(), true) }); }
    at(TREE[0], TREE[1]); tree(g, TREE[0], TREE[1]); yield;
    for (const [x, z] of TABLES) { at(x, z); g.tube([x, -0.05, z], [x, 1.06, z], 0.05, 0.04, 7, L.plain, rgb('#3a3d3a')); g.tube([x, -0.03, z], [x, 0.03, z], 0.26, 0.24, 10, L.plain, rgb('#3a3d3a'), true); g.tube([x, 1.06, z], [x, 1.1, z], 0.38, 0.38, 14, L.wood, PALE, true); g.tube([x, 1.1, z], [x, 1.2, z], 0.05, 0.045, 7, L.plain, REDS[0], true); bulb(g, [x, 1.23, z], BULB[0], 0.02); }
    for (const [x, z, a] of BALES) { at(x, z); g.box([x, 0, z], a, -0.5, 0.5, -0.05, 0.42, -0.26, 0.26, L.plain, rgb('#c9a452'), 0.6); for (const q of [-0.25, 0.25]) g.box([x, 0, z], a, q - 0.012, q + 0.012, 0, 0.428, -0.267, 0.267, L.plain, rgb('#8a6a34')); }
    yield; g.lift = 0; const top = (p: number[], h: number): V3 => [p[0], relief.h(p[0], p[1]) + CURB + h, p[1]]; for (const p of POLES) { g.tube(top(p, -0.2), top(p, 4.3), 0.05, 0.035, 7, L.plain, rgb('#39473c')); ball(g, top(p, 4.34), 0.08, WARM, L.plain + GLOW); }
    const T = top(TREE, 7.2); for (const p of POLES) { const a = top(p, 4.2), d = hyp(a[0] - T[0], a[2] - T[2]), w = 0.75 / d, b: V3 = [T[0] + (a[0] - T[0]) * w, T[1], T[2] + (a[2] - T[2]) * w]; chain(g, a, b, 0.7, 0.42); } for (const [i, j] of [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [2, 5]]) chain(g, top(POLES[i], 4.2), top(POLES[j], 4.2), 0.65, 0.42, false);
    return yield* g.steps();
  }
  private solid() {
    const C = this.col, o = C.owner; C.drop(KEY); C.owner = KEY; C.flat = true; const L0: number[][] = [], y = (x: number, z: number) => relief.h(x, z) + CURB;
    try {
      for (const [i, [x, z, a]] of HUTS.entries()) { const s = Math.sin(a), c = Math.cos(a), P = (u: number, v: number) => [x + u * c + v * s, z - u * s + v * c], k = 0.46, W = 1.5, e = 1.32; C.lift = relief.h(x, z); C.box(x, z, 1.3, 0.95, a, 0, CURB + 2.1); C.box(...(P(0, 1.02) as [number, number]), 1.36, 0.18, a, CURB + 0.6, CURB + 0.98); const f = (q: number) => ({ r: [...P(-W, 0), ...P(W, 0), ...P(W, e * q), ...P(-W, e * q)], a: -k * s * q, b: -k * c * q, c: CURB + 2.72 + k * q * (x * s + z * c) }); C.poly([[...P(-W, -e), ...P(W, -e), ...P(W, e), ...P(-W, e)]], CURB + 2.08, CURB + 2.72, 0, [f(1), f(-1)], CURB + 2.72 - k * e); if (i % 3 === 1) { const q = P(0, 1.35); L0.push([q[0], y(x, z) + 2.0, q[1]]); } }
      C.lift = relief.h(TREE[0], TREE[1]); C.box(TREE[0], TREE[1], 0.75, 0.75, 0.4, 0, CURB + 0.42); C.cyl(TREE[0], TREE[1], 0.2, 0, 9); L0.push([TREE[0] - 2.4, y(TREE[0], TREE[1]) + 3, TREE[1]]);
      for (const [x, z] of TABLES) { C.lift = relief.h(x, z); C.cyl(x, z, 0.06, 0, CURB + 1.05); C.cyl(x, z, 0.38, CURB + 1.05, CURB + 1.1); } for (const [x, z, a] of BALES) { C.lift = relief.h(x, z); C.box(x, z, 0.5, 0.26, a, 0, CURB + 0.42); } for (const [x, z] of POLES) { C.lift = relief.h(x, z); C.cyl(x, z, 0.06, 0, 4.3); }
    } finally { C.lift = null; C.flat = false; C.owner = o; } lamps.set(KEY, L0);
  }
}
const POLES = [[-461.8, 661.8], [-450.5, 662.3], [-439.2, 661.8], [-461, 675.6], [-448, 674.2], [-439.4, 674.2]];
