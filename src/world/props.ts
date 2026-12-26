import { GLOW } from './env';
import { relief } from './relief';
import * as THREE from 'three';
import { Geo, L, rgb, WHITE } from './geo';
import { Def, playDefs } from './playground';
import { detailDefs } from './details';
import { Field, Item, Kit } from './field';
import { Collision, CURB } from '../collision';
const G = rgb('#3a4038'), IRON = rgb('#2f3331'), RED = rgb('#b3261c'), YEL = rgb('#f0b81c'), WOOD = rgb('#a8743f'), ALU = rgb('#a5aaac');
const defs: Record<string, Def> = {
  ...playDefs, ...detailDefs,
  lamp: { b: (g) => { g.tube([0, 0, 0], [0, 0.7, 0], 0.09, 0.07, 10, L.plain, G); g.tube([0, 0.7, 0], [0, 4.6, 0], 0.05, 0.035, 8, L.plain, G); g.tube([0, 4.6, 0], [0, 4.68, 0.7], 0.03, 0.025, 6, L.plain, G); g.box([0, 4.6, 0.75], 0, -0.14, 0.14, 0, 0.09, -0.12, 0.42, L.plain, G, 1, false); g.box([0, 4.585, 0.75], 0, -0.1, 0.1, 0, 0.02, -0.05, 0.36, L.plain + GLOW, rgb('#f5f1e2'), 1, false); }, c: (c, x, z) => c.cyl(x, z, 0.08, 0, 4.6) },
  bench: { b: (g) => { for (const s of [-0.7, 0.7]) { g.box([s, 0, 0], 0, -0.03, 0.03, 0, 0.42, -0.2, 0.2, L.plain, IRON); g.box([s, 0, 0], 0, -0.03, 0.03, 0.42, 0.85, -0.26, -0.21, L.plain, IRON); } for (let i = 0; i < 4; i++) g.box([0, 0.42, -0.17 + i * 0.12], 0, -0.9, 0.9, 0, 0.035, -0.05, 0.05, L.wood, WOOD, 1.2, false); for (let i = 0; i < 3; i++) g.box([0, 0.53 + i * 0.12, -0.21], 0, -0.9, 0.9, 0, 0.09, 0, 0.03, L.wood, WOOD, 1.2, false); }, c: (c, x, z, a) => { c.box(x, z, 0.9, 0.24, a, 0.38, CURB + 0.455); c.box(x - Math.sin(a) * 0.22, z - Math.cos(a) * 0.22, 0.9, 0.04, a, 0.38, CURB + 0.87); } },
  bin: { b: (g) => { g.tube([0, 0, 0], [0, 0.85, 0], 0.17, 0.2, 12, L.plain, G); g.tube([0, 0.85, 0], [0, 0.93, 0], 0.22, 0.17, 12, L.plain, IRON, true); }, c: (c, x, z) => c.cyl(x, z, 0.2, 0, CURB + 0.93) },
  hydrant: { b: (g) => { g.tube([0, 0, 0], [0, 0.08, 0], 0.16, 0.16, 12, L.plain, IRON, true); g.tube([0, 0.08, 0], [0, 0.72, 0], 0.095, 0.095, 14, L.plain, RED); g.tube([0, 0.62, 0], [0, 0.7, 0], 0.125, 0.125, 14, L.plain, RED, true); g.tube([0, 0.72, 0], [0, 0.86, 0], 0.115, 0.045, 14, L.plain, RED, true); g.tube([0, 0.86, 0], [0, 0.91, 0], 0.03, 0.03, 6, L.plain, RED, true); for (const s of [-1, 1]) { g.tube([0, 0.52, 0], [s * 0.19, 0.52, 0], 0.05, 0.05, 10, L.plain, RED, true); g.tube([s * 0.17, 0.52, 0], [s * 0.21, 0.52, 0], 0.062, 0.062, 8, L.plain, ALU, true); } g.tube([0, 0.42, 0], [0, 0.42, 0.18], 0.06, 0.06, 10, L.plain, RED, true); g.tube([0, 0.42, 0.16], [0, 0.42, 0.21], 0.075, 0.075, 8, L.plain, ALU, true); }, c: (c, x, z) => c.cyl(x, z, 0.13, 0, CURB + 0.86) },
  bollard: { b: (g) => { g.tube([0, 0, 0], [0, 0.85, 0], 0.055, 0.05, 10, L.plain, IRON, true); g.tube([0, 0.68, 0], [0, 0.74, 0], 0.058, 0.057, 10, L.plain, WHITE); }, c: (c, x, z) => c.cyl(x, z, 0.06, 0, 0.9), max: 60 },
  post: { b: (g) => { g.tube([0, 0, 0], [0, 0.8, 0], 0.035, 0.035, 8, L.plain, IRON); g.box([0, 0.75, 0], 0, -0.22, 0.22, 0, 0.6, -0.14, 0.14, L.plain, YEL, 1, false); g.box([0, 1.2, 0.14], 0, -0.15, 0.15, 0, 0.03, 0, 0.01, L.plain, IRON); }, c: (c, x, z, a) => c.box(x, z, 0.22, 0.14, a, 0, 1.47) },
  sign: { b: (g) => { g.tube([0, 0, 0], [0, 2.5, 0], 0.025, 0.025, 8, L.plain, ALU); g.tube([0, 2.25, 0.01], [0, 2.25, 0.05], 0.3, 0.3, 20, L.plain, RED, true); g.tube([0, 2.25, 0.03], [0, 2.25, 0.055], 0.225, 0.225, 20, L.plain, WHITE, true); g.tube([0, 2.25, 0.03], [0, 2.25, 0.005], 0.3, 0.3, 16, L.plain, ALU, true); }, c: (c, x, z) => c.cyl(x, z, 0.03, 0, 2.5) },
  signal: { b: (g) => { g.tube([0, 0, 0], [0, 3.1, 0], 0.055, 0.045, 8, L.plain, IRON); g.box([0, 2.25, 0.08], 0, -0.13, 0.13, 0, 0.8, -0.03, 0.12, L.plain, rgb('#1b1d1c'), 1, false); for (const y of [2.38, 2.65, 2.92]) g.box([0, y, 0.2], 0, -0.1, 0.1, 0.08, 0.1, 0, 0.12, L.plain, rgb('#1b1d1c'), 1, false); }, c: (c, x, z) => c.cyl(x, z, 0.06, 0, 3.1), r: 2 },
  recycle: { b: (g) => { [['#2f6b3a'], ['#d8b51f'], ['#2a5a94']].forEach(([h], i) => { const c = rgb(h); for (const q of [-0.3, 0.3]) g.box([-0.95 + i * 0.95, 0, 0], 0, q - 0.07, q + 0.07, -0.05, 0.06, -0.34, 0.34, L.plain, rgb('#2b2d2e')); g.box([-0.95 + i * 0.95, 0.06, 0], 0, -0.42, 0.42, 0, 1.05, -0.36, 0.36, L.plain, c, 1, false); g.box([-0.95 + i * 0.95, 1.11, 0], 0, -0.45, 0.45, 0, 0.09, -0.4, 0.4, L.plain, rgb('#2b2d2e')); }); }, c: (c, x, z, a) => c.box(x, z, 1.4, 0.4, a, 0, CURB + 1.2) },
  bikes: { b: (g) => { for (let i = 0; i < 4; i++) { const x = -0.9 + i * 0.6; for (const z of [-0.35, 0.35]) g.tube([x, 0, z], [x, 0.78, z], 0.02, 0.02, 6, L.plain, ALU); g.tube([x, 0.78, -0.35], [x, 0.78, 0.35], 0.02, 0.02, 6, L.plain, ALU); } }, c: (c, x, z, a) => { for (let i = 0; i < 4; i++) c.box(x + Math.cos(a) * (-0.9 + i * 0.6), z - Math.sin(a) * (-0.9 + i * 0.6), 0.03, 0.37, a, 0, CURB + 0.8); }, max: 70 },
  meter: { b: (g) => { g.box([0, 0, 0], 0, -0.16, 0.16, 0, 1.5, -0.12, 0.12, L.plain, rgb('#4b5a66')); g.box([0, 1.05, 0.12], 0, -0.11, 0.11, 0, 0.3, 0, 0.01, L.glass, WHITE); }, c: (c, x, z, a) => c.box(x, z, 0.16, 0.12, a, 0, CURB + 1.5), max: 70 },
  fountain: { b: (g) => { g.tube([0, 0, 0], [0, 0.8, 0], 0.16, 0.12, 12, L.concrete, WHITE); g.tube([0, 0.8, 0], [0, 0.92, 0], 0.16, 0.26, 12, L.concrete, WHITE, true); }, c: (c, x, z) => c.cyl(x, z, 0.2, 0, CURB + 0.92), max: 70 },
};
/** Leuchtenköpfe der geladenen Kacheln */
/** Lampen je Schlüssel: x, y, z und wahlweise Stärke */
export const lamps = new Map<string, number[][]>();
export function propKit(mat: THREE.Material): Kit {
  const F: Record<string, Field> = {}; for (const k in defs) { const g = new Geo(); defs[k].b(g); F[k] = new Field([{ geo: g.build(), mat, max: defs[k].max ?? 130 }], k === 'lamp' ? 3 : defs[k].r ?? 1.3, k === 'lamp' ? 2.4 : 0.6, 22); }
  return { fields: Object.values(F), place(map, col: Collision, key) {
  const by: Record<string, Item[]> = {}, up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [k, x, z, a] of map.props) { const X = x / 100, Z = z / 100; (by[k] ??= []).push({ m: new THREE.Matrix4().compose(new THREE.Vector3(X, col.ground(X, Z), Z), new THREE.Quaternion().setFromAxisAngle(up, a), one) }); defs[k].c(col, X, Z, a); }
  lamps.set(key, map.props.filter((p: any[]) => p[0] === 'lamp').map(([, x, z, a]: number[]) => { const X = x / 100, Z = z / 100; return [X + Math.sin(a) * 0.88, relief.h(X, Z) + CURB + 4.55, Z + Math.cos(a) * 0.88]; }));
  for (const k in by) F[k].add(key, by[k]); } };
}
