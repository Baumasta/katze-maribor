import * as THREE from 'three';
import { Geo, L, RGB, rgb, V3, WHITE } from './geo';
import { Field, Item, Kit } from './field';
import { Collision } from '../collision';
import { hash2 } from '../util';
interface Kind { len: number; w: number; roof: number; belt: number; hood: number; st: [number, number][]; cab: [number, number][] }
// st: Stationen der Karosserie (z, Höhe), cab: Glashaus (z, Höhe); vorne = +z
const KINDS: Kind[] = [
  { len: 4.0, w: 0.87, roof: 1.46, belt: 0.92, hood: 0.86, st: [[-1.98, 0.62], [-1.9, 0.9], [-1.5, 0.95], [-0.4, 0.94], [0.75, 0.93], [1.35, 0.86], [1.82, 0.72], [1.99, 0.56]], cab: [[-1.86, 0.93], [-1.55, 1.4], [-1.0, 1.47], [-0.1, 1.47], [0.3, 1.4], [1.0, 0.92]] },
  { len: 4.55, w: 0.9, roof: 1.44, belt: 0.93, hood: 0.84, st: [[-2.26, 0.6], [-2.18, 0.94], [-1.6, 0.98], [-0.4, 0.95], [0.85, 0.93], [1.55, 0.85], [2.08, 0.7], [2.27, 0.54]], cab: [[-2.12, 0.95], [-1.9, 1.36], [-1.2, 1.46], [0.0, 1.45], [0.4, 1.37], [1.18, 0.92]] },
  { len: 4.4, w: 0.92, roof: 1.62, belt: 1.05, hood: 1.0, st: [[-2.18, 0.7], [-2.1, 1.04], [-1.5, 1.08], [-0.4, 1.06], [0.8, 1.05], [1.45, 0.99], [2.0, 0.86], [2.19, 0.62]], cab: [[-2.0, 1.05], [-1.8, 1.52], [-1.2, 1.62], [0.0, 1.61], [0.4, 1.53], [1.1, 1.04]] },
];
const DARK: RGB = rgb('#1c1c1d'), CHROME = rgb('#c4c6c8');
export { KINDS, PAINT };
export function build(k: Kind) {
  const paint = new Geo(), rest = new Geo(), wz = k.len * 0.31;
  // Querschnitt der Karosserie: gerundete Schulter
  const sec = (z: number, top: number, w: number, y0: number): V3[] => { const h = top - y0, half: [number, number][] = [[0.9, 0], [1.0, 0.18], [1.0, 0.55], [0.965, 0.86], [0.86, 0.975], [0.45, 1.02], [0, 1.035]]; const a = half.map(([x, y]) => [x * w, y0 + y * h, z] as V3); return [...a, ...a.slice(0, -1).reverse().map((p) => [-p[0], p[1], z] as V3)]; };
  const loft = (g: Geo, S: V3[][], l: (i: number, j: number) => number, c: (i: number, j: number) => RGB) => { // weiche Normalen
    const nR = S.length, nC = S[0].length, N: V3[][] = S.map((r) => r.map(() => [0, 0, 0] as V3)); const add = (a: V3, b: V3) => { a[0] += b[0]; a[1] += b[1]; a[2] += b[2]; };
    for (let i = 0; i + 1 < nR; i++) for (let j = 0; j + 1 < nC; j++) { const a = S[i][j], b = S[i][j + 1], d = S[i + 1][j], e = S[i + 1][j + 1], u = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [N[i][j], N[i][j + 1], N[i + 1][j], N[i + 1][j + 1]]) add(q, n); }
    for (let i = 0; i + 1 < nR; i++) for (let j = 0; j + 1 < nC; j++) { const id = ([[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as [number, number][]).map(([a, b]) => { const n = N[a][b], q = Math.hypot(...n) || 1; return g.v(S[a][b], [n[0] / q, n[1] / q, n[2] / q], 0.5, 0.5, l(i, j), c(i, j)); }); g.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
  };
  const nose = (z: number) => 1 - 0.16 * Math.pow(Math.abs(z) / (k.len / 2), 5), y0 = (z: number) => (Math.abs(z) > k.len / 2 - 0.15 ? 0.3 : 0.2);
  // Radkästen: zusätzliche Stationen mit angehobenem Schweller
  const zs = new Set<number>(k.st.map((s) => s[0])); for (const w of [-wz, wz]) for (const o of [-0.38, -0.33, -0.18, 0.18, 0.33, 0.38]) zs.add(+(w + o).toFixed(3)); const Z = [...zs].sort((a, b) => a - b);
  const topAt = (z: number) => { for (let i = 1; i < k.st.length; i++) if (z <= k.st[i][0]) { const [a, h] = k.st[i - 1], [b, h2] = k.st[i]; return h + ((h2 - h) * (z - a)) / (b - a); } return k.st.at(-1)![1]; };
  const arch = (z: number) => { let y = y0(z); for (const w of [-wz, wz]) { const d = Math.abs(z - w); if (d < 0.36) y = Math.max(y, 0.3 + Math.sqrt(Math.max(0, 0.36 * 0.36 - d * d))); } return y; };
  loft(paint, Z.map((z) => sec(z, topAt(z), k.w * nose(z), Math.min(arch(z), topAt(z) - 0.12))), () => L.plain, () => WHITE);
  for (const s of [-1, 1]) { const z = (s * k.len) / 2 - s * 0.012, t = topAt(z), w = k.w * nose(z) * 0.95; const q: V3[] = [[-w, 0.3, z], [w, 0.3, z], [w * 0.94, t, z], [-w * 0.94, t, z]]; s > 0 ? paint.quad(q[0], q[1], q[2], q[3], L.plain, WHITE) : paint.quad(q[1], q[0], q[3], q[2], L.plain, WHITE); }
  // Glashaus: Seiten und Scheiben dunkel, Dach in Wagenfarbe
  const cab = k.cab.map(([z, h], i) => { const t = (h - k.cab[0][1]) / (k.roof - k.cab[0][1]), w = k.w * (0.93 - 0.17 * t), b = topAt(z) - 0.03, e = i === 0 || i === k.cab.length - 1; const y = e ? b + 0.01 : h; return [[w + 0.02 * t, b, z], [w, b + (y - b) * 0.9, z], [w * 0.9, y, z], [0, y + (e ? 0 : 0.025), z], [-w * 0.9, y, z], [-w, b + (y - b) * 0.9, z], [-w - 0.02 * t, b, z]] as V3[]; });
  const last = cab.length - 2; const isGlass = (i: number, j: number) => j === 0 || j === 5 || i === 0 || i >= last;
  const g1 = new Geo(); loft(g1, cab, (i, j) => (isGlass(i, j) ? 1 : 0), () => WHITE);
  for (let q = 0; q < g1.p.length / 3; q += 4) { const gl = g1.u[q * 3 + 2] === 1, t = gl ? rest : paint, id = [0, 1, 2, 3].map((o) => t.v(g1.p.slice((q + o) * 3, (q + o) * 3 + 3) as V3, g1.n.slice((q + o) * 3, (q + o) * 3 + 3) as V3, 0.5, 0.5, gl ? L.glass : L.plain, WHITE)); t.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
  for (const s of [-1, 1]) { // Säulen, Spiegel, Griffe
    const mid = k.cab[2][0] + 0.75; paint.tube([s * k.w * 0.915, topAt(0) - 0.02, mid], [s * k.w * 0.745, k.roof - 0.02, mid - 0.04], 0.045, 0.04, 6, L.plain, WHITE); paint.box([s * (k.w + 0.08), topAt(0.7) + 0.02, 0.72], 0, -0.09, 0.09, 0, 0.13, -0.05, 0.05, L.plain, WHITE);
    for (const z of [-0.55, 0.42]) rest.box([s * (k.w + 0.004), 0.76, z], 0, -0.012, 0.012, 0, 0.03, -0.09, 0.09, L.plain, CHROME);
    rest.box([s * k.w * 0.68, topAt(k.len / 2 - 0.1) - 0.06, k.len / 2 - 0.05], 0, -0.17, 0.17, -0.05, 0.09, -0.12, 0.05, L.plain, rgb('#eef2f4')); rest.box([s * k.w * 0.72, 0.68, -k.len / 2 + 0.02], 0, -0.13, 0.13, 0, 0.16, -0.035, 0.1, L.plain, rgb('#a01818'));
    for (const w of [-wz, wz]) { const x = s * (k.w - 0.1); rest.tube([x - s * 0.1, 0.31, w], [x + s * 0.085, 0.31, w], 0.31, 0.305, 18, L.plain, DARK, true); rest.tube([x, 0.31, w], [x + s * 0.092, 0.31, w], 0.2, 0.19, 10, L.plain, rgb('#a9adb0'), true); rest.tube([x, 0.31, w], [x + s * 0.1, 0.31, w], 0.05, 0.05, 6, L.plain, DARK, true); }
  }
  rest.box([0, 0, 0], 0, -k.w * 0.8, k.w * 0.8, 0.24, 0.56, -k.len / 2 + 0.42, k.len / 2 - 0.42, L.plain, rgb('#0d0d0e'), 1, false);
  rest.box([0, 0.38, k.len / 2], 0, -0.42, 0.42, 0, 0.2, -0.05, 0.015, L.plain, DARK); for (const s of [-1, 1]) { rest.box([0, s > 0 ? 0.42 : 0.5, (s * k.len) / 2], 0, -0.26, 0.26, 0, 0.11, -0.025, 0.025, L.plain, rgb('#f4f4f2')); rest.box([-0.24, s > 0 ? 0.42 : 0.5, (s * k.len) / 2], 0, -0.02, 0.02, 0, 0.11, -0.028, 0.028, L.plain, rgb('#1c4fa0')); }
  return { paint: paint.build(), rest: rest.build() };
}
const PAINT = ['#d9dadb', '#f2f2ef', '#2a2c2f', '#6e7378', '#8e1f1e', '#24446b', '#b8bcbf', '#3d4a3f', '#c8b48c', '#4d6f8c'];
export function carKit(mat: THREE.Material): Kit {
  const fields = KINDS.map((k) => { const g = build(k); return new Field([{ geo: g.paint, mat, max: 190, tint: true }, { geo: g.rest, mat, max: 190, cast: false }], 2.6, 0.7); }); for (const f of fields) f.drape = 1.4;
  return { fields, place(map, col: Collision, key) {
  const by: Item[][] = [[], [], []], up = new THREE.Vector3(0, 1, 0);
  for (const [x, z, a] of map.cars) {
    const X = x / 100, Z = z / 100, k = Math.floor(hash2(X, Z) * 3), K = KINDS[k]; by[k].push({ m: new THREE.Matrix4().compose(new THREE.Vector3(X, 0, Z), new THREE.Quaternion().setFromAxisAngle(up, a), new THREE.Vector3(1, 1, 1)), c: new THREE.Color(PAINT[Math.floor(hash2(Z, X) * PAINT.length)]) });
    const off = (o: number): [number, number] => [X + Math.sin(a) * o, Z + Math.cos(a) * o], L2 = K.len / 2, hoodS = K.cab.at(-1)![0], c = off((L2 + hoodS) / 2 - 0.1); // Motorhaube und Kabine
    col.box(c[0], c[1], K.w * 0.94, (L2 - hoodS) / 2, a, 0.1, K.hood); const z0 = -L2 + 0.1, z1 = hoodS - 0.35, d = off((z0 + z1) / 2); col.box(d[0], d[1], K.w * 0.88, (z1 - z0) / 2, a, 0.1, K.roof); const ws = off(hoodS - 0.2); col.box(ws[0], ws[1], K.w * 0.9, 0.16, a, 0.1, K.hood + 0.22);
  }
  by.forEach((it, k) => fields[k].add(key, it)); } };
}
