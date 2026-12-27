import { hyp } from '../util';
import { Geo, L, RGB, rgb, WHITE } from './geo';
import { Collision, CURB, PolyIndex } from '../collision';
const cm = (r: number[]) => r.map((v) => v / 100);
/** Kante i gehört zu einem Spalt von wenigen cm (der Umriss kehrt am Ende um): dort liegt kein Randstein */
const slit = (r: number[], i: number) => { const m = r.length, d = (a: number) => { const p = ((a % m) + m) % m, q = (p + 2) % m; return [r[q] - r[p], r[q + 1] - r[p + 1]]; }, e = d(i), l = hyp(e[0], e[1]); for (const q of [d(i - 2), d(i + 2)]) { const k = hyp(q[0], q[1]); if (k > 0.3 && l > 0.3 && (e[0] * q[0] + e[1] * q[1]) / (k * l) < -0.998) return true; } return false; };
/** Bordstein- und Uferflanken 0 -> CURB; Schnittkanten der Kachel bleiben frei */
export function flank(g: Geo, p: number[][], l: number, tile = 0, x0 = 0, z0 = 0, bottom = 0) {
  const gr = rgb('#d9d6cf'), cut = (a: number, b: number, o: number) => tile > 0 && [o, o + tile].some((e) => Math.abs(a - e) < 0.025 && Math.abs(b - e) < 0.025);
  for (const r of p) for (let i = 0; i < r.length; i += 2) { const ax = r[i], az = r[i + 1], bx = r[(i + 2) % r.length], bz = r[(i + 3) % r.length]; if (cut(ax, bx, x0) || cut(az, bz, z0) || (tile > 0 && slit(r, i))) continue; const w = hyp(bx - ax, bz - az), T = g.H ? g.H.cuts(ax, az, bx, bz) : [0, 1]; for (let k = 1; k < T.length; k++) { const s = T[k - 1], e = T[k], sx = ax + (bx - ax) * s, sz = az + (bz - az) * s, ex = ax + (bx - ax) * e, ez = az + (bz - az) * e; g.quad([sx, bottom, sz], [ex, bottom, ez], [ex, CURB, ez], [sx, CURB, sz], l, gr, [w * s, 0, w * e, CURB]); } }
}
/** Randsteine: gerundete Kante über der Fahrbahn und Deckfläche; u = laufende Meter für die Fugen, v > 500 = Kennung */
function kerb(g: Geo, r: number[], tile: number, x0: number, z0: number) {
  const c = rgb('#e6e2d8'), cut = (a: number, b: number, o: number) => [o, o + tile].some((e) => Math.abs(a - e) < 0.025 && Math.abs(b - e) < 0.025), T = CURB + 0.005; let U = 0;
  for (let i = 0, m = r.length; i < m; i += 2) { const ax = r[i], az = r[i + 1], bx = r[(i + 2) % m], bz = r[(i + 3) % m], w = hyp(bx - ax, bz - az); if (w < 0.03 || cut(ax, bx, x0) || cut(az, bz, z0) || slit(r, i)) continue; const nx = (bz - az) / w, nz = -(bx - ax) / w, K = g.H ? g.H.cuts(ax, az, bx, bz) : [0, 1];
    for (let k = 1; k < K.length; k++) { const s = K[k - 1], e = K[k], P = (t: number, o: number, y: number): [number, number, number] => [ax + (bx - ax) * t + nx * o, y, az + (bz - az) * t + nz * o], u0 = U + w * s, u1 = U + w * e; g.quad(P(s, -0.014, CURB - 0.03), P(e, -0.014, CURB - 0.03), P(e, -0.002, T - 0.004), P(s, -0.002, T - 0.004), L.granite, c, [u0, 900, u1, 900.03]); g.quad(P(s, -0.002, T - 0.004), P(e, -0.002, T - 0.004), P(e, 0.012, T), P(s, 0.012, T), L.granite, c, [u0, 900.03, u1, 900.05]); g.quad(P(s, 0.012, T), P(e, 0.012, T), P(e, 0.15, T - 0.003), P(s, 0.15, T - 0.003), L.granite, c, [u0, 900.05, u1, 900.2]); } U += w; }
}
/** Einfassung des Radwegs: schmaler Stein, 12 mm über dem Belag, mit Fugen; nicht an der Fahrbahn (dort liegt der Bordstein) und nicht an Teilungen */
function edging(g: Geo, r: number[], own: PolyIndex, road: PolyIndex, tile: number, x0: number, z0: number) {
  const c = rgb('#dcd7cc'), cut = (a: number, b: number, o: number) => [o, o + tile].some((e) => Math.abs(a - e) < 0.025 && Math.abs(b - e) < 0.025), B = CURB - 0.004, T = CURB + 0.012; let U = 0;
  for (let i = 0, m = r.length; i < m; i += 2) { const ax = r[i], az = r[i + 1], bx = r[(i + 2) % m], bz = r[(i + 3) % m], w = hyp(bx - ax, bz - az); if (w < 0.03 || cut(ax, bx, x0) || cut(az, bz, z0)) continue; const nx = (bz - az) / w, nz = -(bx - ax) / w, N = Math.max(1, Math.ceil(w / 4)), ok = (t: number) => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; return ![0.06, -0.06].every((o) => own.has(x + nx * o, z + nz * o)) && ![0.3, -0.3].some((o) => road.has(x + nx * o, z + nz * o)); };
    for (let n = 0; n < N; n++) { const f = n / N, h = (n + 1) / N; if (!ok((f + h) / 2)) continue; const K = g.H ? g.H.cuts(ax + (bx - ax) * f, az + (bz - az) * f, ax + (bx - ax) * h, az + (bz - az) * h).map((k) => f + (h - f) * k) : [f, h];
      for (let k = 1; k < K.length; k++) { const s = K[k - 1], e = K[k], P = (t: number, o: number, y: number): [number, number, number] => [ax + (bx - ax) * t + nx * o, y, az + (bz - az) * t + nz * o], u0 = U + w * s, u1 = U + w * e; for (const [a, y, b, z] of [[-0.052, B, -0.044, T], [-0.044, T, 0.044, T], [0.044, T, 0.052, B]]) g.quad(P(s, a, y), P(e, a, y), P(e, b, z), P(s, b, z), L.granite, c, [u0, 900, u1, 900.05]); } } U += w; }
}
export function* buildGround(map: any, col: Collision, g: Geo, wg: Geo, dg: Geo, key: string, tile: number, i: number, j: number) {
  const G = map.ground as Record<string, number[][][]>, P = (k: string) => (G[k] || []).map((p) => p.map(cm));
  const road = P('road'), wet = P('water'), grass = P('grass'); col.road.set(key, [...road, ...wet]); col.grass.set(key, grass); col.gravel.set(key, P('gravel')); yield;
  const put = (k: string, l: number, c: RGB, y = CURB, s = 2) => P(k).forEach((p) => g.poly(p, y, l, c, s));
  road.forEach((p) => g.poly(p, 0, L.asphalt, rgb('#d2d0ce'), 2.6)); yield;
  put('gap', L.asphalt, rgb('#c8c4ba'), CURB - 0.012); put('curb', L.granite, rgb('#f2f0ea'), CURB, 0.42); put('side', L.asphalt, rgb('#ffffff'), CURB, 2); yield; put('pave', L.pavers, WHITE); put('sett', j * tile > 700 ? L.sett : L.cobble, rgb('#d8d2c8')); put('yard', L.cobble, rgb('#c9c0b2')); put('cycle', L.redAsphalt, rgb('#f0e6e0')); put('apron', L.concrete, rgb('#c9c2b4')); yield; put('gravel', L.gravel, WHITE, CURB, 0.95); put('pitch', L.asphalt, rgb('#7fc79a')); put('walk', L.asphalt, rgb('#f6f0e6'), CURB, 2.4); put('sand', L.concrete, rgb('#f0d9a2'), CURB, 0.9); put('bank', L.soil, WHITE, CURB, 1.3); put('flower', L.soil, WHITE, CURB, 1); put('bed', L.soil, WHITE, CURB, 1); yield; put('grass', L.grass, rgb('#ffffff'), CURB, 2.2);
  for (const p of road) { flank(g, p, L.granite, tile, i * tile, j * tile); for (const r of p) kerb(dg, r, tile, i * tile, j * tile); yield; } { const own = new PolyIndex(P('cycle')), ri = new PolyIndex(road); for (const p of P('cycle')) for (const r of p) edging(dg, r, own, ri, tile, i * tile, j * tile); yield; } for (const p of wet) { flank(g, p, L.soil, tile, i * tile, j * tile); g.poly(p, 0.004, L.soil, rgb('#a79c86'), 1.3); wg.poly(p, CURB - 0.045, L.glass, WHITE); } yield; // Bach: Grund und Wasserspiegel
}
/** Zebrastreifen und Linien, knapp über der Fahrbahn (Lage kommt fertig aus dem Kartenbau) */
export function buildMarks(map: any, g: Geo) {
  const y = 0.014, D = [[1.6, 0.25], [1.2, 0.06], [0.5, 0.05], [0.25, 0.46]];
  for (const [k, x, z, dx, dz] of map.dash) { const [hl, hw] = D[k], X = x / 100, Z = z / 100, c = (a: number, b: number): [number, number, number] => [X + dx * a - dz * b, y, Z + dz * a + dx * b]; g.quad(c(-hl, hw), c(hl, hw), c(hl, -hw), c(-hl, -hw), L.paint, WHITE, [0, 0, hl, hw]); }
}
