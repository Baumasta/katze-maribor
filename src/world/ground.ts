import { Geo, L, RGB, rgb, WHITE } from './geo';
import { Collision, CURB } from '../collision';
const cm = (r: number[]) => r.map((v) => v / 100);
/** Bordstein- und Uferflanken 0 -> CURB; Schnittkanten der Kachel bleiben frei */
export function flank(g: Geo, p: number[][], l: number, tile = 0, x0 = 0, z0 = 0, bottom = 0) {
  const gr = rgb('#d9d6cf'), cut = (a: number, b: number, o: number) => tile > 0 && [o, o + tile].some((e) => Math.abs(a - e) < 0.025 && Math.abs(b - e) < 0.025);
  for (const r of p) for (let i = 0; i < r.length; i += 2) { const ax = r[i], az = r[i + 1], bx = r[(i + 2) % r.length], bz = r[(i + 3) % r.length]; if (cut(ax, bx, x0) || cut(az, bz, z0)) continue; const w = Math.hypot(bx - ax, bz - az), T = g.H ? g.H.cuts(ax, az, bx, bz) : [0, 1]; for (let k = 1; k < T.length; k++) { const s = T[k - 1], e = T[k], sx = ax + (bx - ax) * s, sz = az + (bz - az) * s, ex = ax + (bx - ax) * e, ez = az + (bz - az) * e; g.quad([sx, bottom, sz], [ex, bottom, ez], [ex, CURB, ez], [sx, CURB, sz], l, gr, [w * s, 0, w * e, CURB]); } }
}
export function* buildGround(map: any, col: Collision, g: Geo, wg: Geo, key: string, tile: number, i: number, j: number) {
  const G = map.ground as Record<string, number[][][]>, P = (k: string) => (G[k] || []).map((p) => p.map(cm));
  const road = P('road'), wet = P('water'), grass = P('grass'); col.road.set(key, [...road, ...wet]); col.grass.set(key, grass); col.gravel.set(key, P('gravel')); yield;
  const put = (k: string, l: number, c: RGB, y = CURB, s = 2) => P(k).forEach((p) => g.poly(p, y, l, c, s));
  road.forEach((p) => g.poly(p, 0, L.asphalt, rgb('#d2d0ce'), 2.6)); yield;
  put('gap', L.asphalt, rgb('#c8c4ba'), CURB - 0.012); put('curb', L.granite, rgb('#f2f0ea'), CURB, 0.42); put('side', L.asphalt, rgb('#ffffff'), CURB, 2); yield; put('pave', L.pavers, WHITE); put('sett', j * tile > 700 ? L.sett : L.cobble, rgb('#d8d2c8')); put('yard', L.cobble, rgb('#c9c0b2')); put('cycle', L.redAsphalt, rgb('#f0e6e0')); put('apron', L.concrete, rgb('#c9c2b4')); yield; put('gravel', L.gravel, WHITE, CURB, 0.95); put('pitch', L.asphalt, rgb('#7fc79a')); put('walk', L.asphalt, rgb('#f6f0e6'), CURB, 2.4); put('sand', L.concrete, rgb('#f0d9a2'), CURB, 0.9); put('bank', L.soil, WHITE, CURB, 1.3); put('flower', L.soil, WHITE, CURB, 1); put('bed', L.soil, WHITE, CURB, 1); yield; put('grass', L.grass, rgb('#ffffff'), CURB, 2.2);
  for (const p of road) { flank(g, p, L.granite, tile, i * tile, j * tile); yield; } for (const p of wet) { flank(g, p, L.soil, tile, i * tile, j * tile); g.poly(p, 0.004, L.soil, rgb('#a79c86'), 1.3); wg.poly(p, CURB - 0.045, L.glass, WHITE); } yield; // Bach: Grund und Wasserspiegel
}
/** Zebrastreifen und Linien, knapp über der Fahrbahn (Lage kommt fertig aus dem Kartenbau) */
export function buildMarks(map: any, g: Geo) {
  const y = 0.014, D = [[1.6, 0.25], [1.2, 0.06], [0.5, 0.05], [0.25, 0.46]];
  for (const [k, x, z, dx, dz] of map.dash) { const [hl, hw] = D[k], X = x / 100, Z = z / 100, c = (a: number, b: number): [number, number, number] => [X + dx * a - dz * b, y, Z + dz * a + dx * b]; g.quad(c(-hl, hw), c(hl, hw), c(hl, -hw), c(-hl, -hw), L.paint, WHITE, [0, 0, hl, hw]); }
}
