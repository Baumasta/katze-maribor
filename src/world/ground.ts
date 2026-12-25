import { Geo, L, RGB, rgb, Tiles, WHITE } from './geo';
import { Collision, CURB, PolyIndex } from '../collision';
const cm = (r: number[]) => r.map((v) => v / 100);
export function buildGround(map: any, col: Collision, g: Geo) {
  const G = map.ground as Record<string, number[][][]>, P = (k: string) => (G[k] || []).map((p) => p.map(cm));
  const road = P('road'); col.road = new PolyIndex([...road, ...P('water')]); const grass = P('grass'); col.grass = new PolyIndex(grass);
  const put = (k: string, l: number, c: RGB, y = CURB, s = 2) => P(k).forEach((p) => g.poly(p, y, l, c, s));
  road.forEach((p) => g.poly(p, 0, L.asphalt, rgb('#d2d0ce'), 2.6));
  put('curb', L.granite, rgb('#f2f0ea'), CURB, 1); put('side', L.asphalt, rgb('#ffffff'), CURB, 2); put('pave', L.pavers, WHITE); put('cycle', L.redAsphalt, rgb('#f0e6e0')); put('apron', L.concrete, rgb('#c9c2b4')); put('gravel', L.gravel, WHITE); put('pitch', L.asphalt, rgb('#7fc79a')); put('walk', L.asphalt, rgb('#f6f0e6'), CURB, 2.4); put('sand', L.concrete, rgb('#f0d9a2'), CURB, 0.9); put('bank', L.soil, WHITE, CURB, 1.3); put('flower', L.soil, WHITE, CURB, 1); put('bed', L.soil, WHITE, CURB, 1); put('grass', L.grass, rgb('#ffffff'), CURB, 2.2);
  const [x0, z0, x1, z1] = map.box; g.poly([[x0 - 500, z0 - 500, x1 + 500, z0 - 500, x1 + 500, z1 + 500, x0 - 500, z1 + 500]], -0.35, L.grass, rgb('#c8cfae'), 3);
  // Bordsteinflanken: Straßenrand 0 -> CURB
  const gr = rgb('#d9d6cf'), wet = P('water'); for (const p of [...road, ...wet]) for (const r of p) for (let i = 0; i < r.length; i += 2) { const a = [r[i], r[i + 1]], b = [r[(i + 2) % r.length], r[(i + 3) % r.length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], CURB, b[1]], [a[0], CURB, a[1]], wet.includes(p) ? L.soil : L.granite, gr, [0, 0, l, CURB]); }
}
/** Zebrastreifen und Linien, knapp über der Fahrbahn */
export function buildMarks(map: any, col: Collision, T: Tiles) {
  const y = 0.012, W: RGB = WHITE, q = (x: number, z: number, dx: number, dz: number, hl: number, hw: number) => { const px = -dz, pz = dx, g = T.at(x, z), c = (a: number, b: number): [number, number, number] => [x + dx * a + px * b, y, z + dz * a + pz * b]; g.quad(c(-hl, hw), c(hl, hw), c(hl, -hw), c(-hl, -hw), L.paint, W, [0, 0, hl, hw]); };
  for (const [x, z, dx, dz, h] of map.zebra) { const X = x / 100, Z = z / 100, H = h / 100; for (let o = -H + 0.4; o <= H - 0.2; o += 1) { const px = X - dz * o, pz = Z + dx * o; if (col.road.has(px, pz)) q(px, pz, dx, dz, 1.6, 0.25); } }
  const busy = (x: number, z: number, own: number[]) => map.marks.some((o: number[]) => { if (o === own || o[0] !== 1) return false; if (Math.hypot(o[1] - own[1], o[2] - own[2]) < 1500 && own[0] === 2) return false; for (let i = 1; i < o.length; i += 2) if (Math.hypot(o[i] / 100 - x, o[i + 1] / 100 - z) < 8 && (i === 1 || i === o.length - 2)) return true; return false; });
  for (const m of map.marks) { const k = m[0]; if (k !== 1 && k !== 2) continue; let next = 1, s = 0; for (let i = 3; i + 1 < m.length; i += 2) { const ax = m[i - 2] / 100, az = m[i - 1] / 100, bx = m[i] / 100, bz = m[i + 1] / 100, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; const st = k === 1 ? 6 : 5.7; while (next < s + l) { const t = next - s, x = ax + dx * t, z = az + dz * t; if (col.road.has(x, z) && !busy(x, z, m) && !map.zebra.some((c: number[]) => Math.hypot(c[0] / 100 - x, c[1] / 100 - z) < 4)) k === 1 ? q(x, z, dx, dz, 1.2, 0.06) : q(x, z, dx, dz, 0.5, 0.05); next += st; } s += l; } }
}
