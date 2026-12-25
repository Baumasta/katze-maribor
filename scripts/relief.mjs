// Höhenmodell aus Copernicus DEM GLO-90 (ESA, abgefragt über Open-Meteo): 27 Zeilen von Nord nach Süd, 13 Werte von West nach Ost, m Seehöhe.
// Das Modell enthält Dächer und Baumkronen und wiederholt Zellen: In der Stadt zählen untere Werte, im Wald wird die Kronenhöhe abgezogen.
// Feste Punkte aus OSM: Piramida 386, Kalvarija 374, Mestni vrh 348. Spielhöhe 0 = Prešernova 24 = 279 m.
const hyp = Math.hypot, cl = (v) => Math.max(0, Math.min(1, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ZERO = 279, RIVER = 251 - ZERO, CELL = 8, PAD = 160;
const DEM = `365 337 331 306 307 302 344 362 370 394 379 322 309 / 353 333 332 308 302 310 341 348 370 390 390 329 313 / 366 329 325 323 302 301 334 347 371 373 387 323 308 / 355 338 329 330 313 310 326 346 354 362 386 322 304 / 348 331 329 322 339 339 305 321 338 364 373 319 303 / 360 358 364 339 332 339 313 313 340 366 347 307 299 / 345 374 368 355 313 338 319 297 319 374 359 302 292 / 345 374 368 355 313 338 319 297 319 374 359 302 292 / 300 323 330 334 309 337 317 297 318 366 369 323 304 / 281 286 289 299 299 312 306 293 310 334 340 328 297 / 276 279 279 282 286 288 288 289 292 295 299 297 291 / 278 276 280 280 283 288 284 285 283 282 280 278 278 / 278 276 277 279 282 287 283 285 282 279 278 275 274 / 278 274 276 279 283 290 283 283 282 281 279 275 275 / 278 276 276 278 280 281 281 282 280 279 280 276 275 / 278 276 276 278 280 281 281 282 280 279 280 276 275 / 279 276 277 276 281 281 280 279 279 277 280 276 275 / 278 277 276 278 279 279 277 276 277 273 276 274 274 / 279 278 277 278 276 278 275 275 275 277 276 274 271 / 275 273 275 276 278 274 274 273 277 272 269 266 267 / 277 272 272 277 272 271 273 275 274 270 268 264 267 / 267 267 267 271 271 272 270 270 275 269 267 264 265 / 260 260 260 265 269 268 270 267 273 266 265 261 262 / 260 260 260 265 269 268 270 267 273 266 265 261 262 / 252 252 252 257 256 259 260 259 261 260 264 259 259 / 263 252 252 251 251 251 251 251 251 251 250 250 250 / 278 278 277 271 268 262 261 259 259 257 257 250 250`.split('/').map((r) => r.trim().split(/\s+/).map(Number));
const DX = (i) => -1004.2 + i * 114.8, DZ = (j) => -1098 + j * 81.21, PEAK = [[55, -496, 386], [-410, -541, 348], [-911, -606, 374]];
/** Stützpunkte: Stadt = unteres Drittel der Nachbarzellen, Hügel = Zelle ohne Baumkronen. Zeilen ab 22 (Ufer, Fluss) werden nicht verwendet. */
function samples(wood) {
  const o = []; for (let j = 0; j <= 21; j++) { if (j === 7 || j === 15) continue; const z = DZ(j) + (j === 6 || j === 14 ? 40 : 0); // doppelte Zeilen nur einmal, in der Mitte
    for (let i = 0; i < 13; i++) { const x = DX(i); let v = DEM[j][i]; if (j >= 10) { const n = []; for (let q = Math.max(10, j - 1); q <= Math.min(21, j + 1); q++) for (let p = Math.max(0, i - 1); p <= Math.min(12, i + 1); p++) n.push(DEM[q][p]); n.sort((a, b) => a - b); v = n[Math.floor(n.length * (j >= 17 ? 0.5 : 0.33))]; }
      else { const near = Math.min(...PEAK.map((p) => hyp(p[0] - x, p[1] - z))); if (wood(x, z)) v -= 8 * sm(60, 220, near); if (j === 9) v -= 2; } o.push([x, z, v - ZERO, j >= 10 ? 300 : 160]); } }
  for (const [x, z, h] of PEAK) { o.push([x, z, h - ZERO, 1]); for (let k = 0; k < 6; k++) o.push([x + Math.cos(k * 1.047) * 24, z + Math.sin(k * 1.047) * 24, h - ZERO - 5, 40]); } return o;
}
/** Thin-Plate-Spline durch die Stützpunkte */
function spline(pts) {
  const n = pts.length, N = n + 3, U = (r2) => (r2 > 0 ? r2 * Math.log(r2) * 0.5 : 0), k = 1 / 200, q = pts.map((p) => [p[0] * k, p[1] * k, p[2], p[3]]), A = [];
  for (let i = 0; i < N; i++) { A.push(new Float64Array(N + 1)); for (let j = 0; j < N; j++) A[i][j] = i < n && j < n ? U((q[i][0] - q[j][0]) ** 2 + (q[i][1] - q[j][1]) ** 2) + (i === j ? q[i][3] / 4e4 : 0) : i < n ? [1, q[i][0], q[i][1]][j - n] : j < n ? [1, q[j][0], q[j][1]][i - n] : 0; A[i][N] = i < n ? q[i][2] : 0; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < N; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let j = c; j <= N; j++) A[r][j] -= f * A[c][j]; } }
  const w = A.map((r, i) => r[N] / r[i]); return (x, z) => { const X = x * k, Z = z * k; let h = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) h += w[i] * U((X - q[i][0]) ** 2 + (Z - q[i][1]) ** 2); return h; };
}
const lin = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, b] = t[i - 1], [c, d] = t[i]; return b + ((d - b) * (x - a)) / (c - a); } return t.at(-1)[1]; };
// Hangkante der Altstadt (z, bis wohin es eben ist) und Beginn des Hanges am Südufer
const EDGE = [[-1010, 596], [-900, 588], [-790, 622], [-700, 652], [-600, 676], [-520, 690], [-440, 731], [-425, 731], [-380, 702], [-300, 690], [-120, 676], [-20, 676], [100, 706], [250, 736], [290, 776], [380, 740]];
const SOUTH = [[-1010, 1010], [-600, 1000], [-470, 992], [-440, 982], [-420, 982], [-300, 1000], [-100, 978], [-50, 978], [100, 1020], [270, 1016], [380, 1020]];
/** Oberkante des Südufers von West nach Ost; das Modell mischt dort Fluss und Ufer, daher vorsichtig angehoben */
const TOP_S = [[-1004, 277], [-890, 277], [-775, 275], [-660, 272], [-545, 270], [-437, 268], [-200, 266], [-80, 265], [150, 263], [278, 261], [373, 260]].map(([x, h]) => [x, h - ZERO]);
/** Raster bauen. river(x) -> [zNord, zSüd]; flats: [{d(x,z), y}] = waagrechte Gewässer (y fehlt: Höhe der Umgebung); pins: [x,z,r,h]; wood(x,z) = Wald */
export function relief([X0, Z0, X1, Z1], river, flats, pins, wood) {
  const x0 = Math.floor((X0 - PAD) / CELL) * CELL, z0 = Math.floor((Z0 - PAD) / CELL) * CELL, w = Math.ceil((X1 + PAD - x0) / CELL) + 1, h = Math.ceil((Z1 + PAD - z0) / CELL) + 1, f0 = spline(samples(wood)), f = (x, z) => f0(Math.max(-1060, Math.min(420, x)), Math.max(-1130, z)); let H = new Float64Array(w * h);
  const fix = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * CELL, z = z0 + j * CELL, k = j * w + i, e = lin(EDGE, x), city = f(x, Math.min(z, e, 640)); let v = city;
    if (z > 560) { const [rn, rs] = river(x), s = lin(SOUTH, x); // Uferstreifen flach, dann Hang zur Altstadt
      if (z < (rn + rs) / 2) { const d = rn - z, wd = Math.max(20, rn - e), low = RIVER + 1.6 * sm(8, 34, d); v = low + (city - low) * sm(Math.min(30, wd * 0.36), wd, d); if (d < 9) { v = RIVER; fix[k] = 1; } }
      else { const d = z - rs, wd = Math.max(24, s - rs), low = RIVER + 1.6 * sm(8, 26, d); v = low + (lin(TOP_S, x) - low) * sm(Math.min(22, wd * 0.36), wd, d); if (d < 9) { v = RIVER; fix[k] = 1; } } }
    H[k] = v;
  }
  for (let it = 0; it < 2; it++) { const G = H.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (!fix[k]) G[k] = (H[k] * 4 + (H[k - 1] + H[k + 1] + H[k - w] + H[k + w]) * 2 + H[k - w - 1] + H[k - w + 1] + H[k + w - 1] + H[k + w + 1]) / 16; } H = G; }
  for (const q of flats) if (q.y === undefined) { let a = 0, n = 0; for (let k = 0; k < H.length; k++) if (q.d(x0 + (k % w) * CELL, z0 + Math.floor(k / w) * CELL) === 0) { a += H[k]; n++; } q.y = Math.round((a / n - 0.3) * 10) / 10; }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * CELL, z = z0 + j * CELL, k = j * w + i;
    for (const [px, pz, r, y, b = 26, hx = 0] of pins) { const d = hyp(Math.max(0, Math.abs(x - px) - hx), z - pz), t = 1 - sm(r, r + b, d); if (t > 0) H[k] += (y - H[k]) * t; }
    const D = flats.map((q) => q.d(x, z)); // liegen zwei Teiche nahe beisammen, gilt der nähere; das Gefälle bleibt im Streifen dazwischen
    for (const [n, q] of flats.entries()) { const d = D[n], o = Math.min(...D.filter((_, m) => m !== n)), w = 0.5 + Math.max(0, Math.min(d, o) - 7), t = (1 - sm(12.5, 60, d)) * (d === 0 ? 1 : sm(-w, w, o - d)); if (t > 0) H[k] += (q.y - H[k]) * t; } }
  return { x0, z0, w, h, c: CELL, H };
}
/** Höhe im Raster: jede Zelle besteht aus zwei Dreiecken (Teilung von rechts oben nach links unten) – gleich wie im Spiel */
export function sampler({ x0, z0, w, h, c, H }) { return (x, z) => { const u = Math.max(0, Math.min(w - 1.001, (x - x0) / c)), v = Math.max(0, Math.min(h - 1.001, (z - z0) / c)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + w] - H[k]) * b : H[k + w + 1] + (H[k + w] - H[k + w + 1]) * (1 - a) + (H[k + 1] - H[k + w + 1]) * (1 - b); }; }
/** Straßen entschärfen: steile Stücke auf höchstens g Gefälle ziehen, indem die umliegenden Rasterpunkte nachgeben; lock(x,z) = unverrückbar */
export function ease(R, pairs, g, lock) {
  const { x0, z0, w, c, H } = R, L = new Uint8Array(H.length); for (let k = 0; k < H.length; k++) L[k] = lock(x0 + (k % w) * c, z0 + Math.floor(k / w) * c) ? 1 : 0;
  const at = ([x, z]) => { const u = (x - x0) / c, v = (z - z0) / c, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i; return a + b <= 1 ? [[k, 1 - a - b], [k + 1, a], [k + w, b]] : [[k + w + 1, a + b - 1], [k + w, 1 - a], [k + 1, 1 - b]]; };
  const P2 = pairs.map(([a, b]) => [at(a), at(b), hyp(a[0] - b[0], a[1] - b[1])]), val = (q) => q.reduce((s, [k, f]) => s + H[k] * f, 0);
  for (let it = 0; it < 1600; it++) { let n = 0; for (const [a, b, l] of P2) { const d = val(a) - val(b), e = Math.abs(d) - g * l; if (e < 0.02) continue; n++; let W = 0; for (const [k, f] of [...a, ...b]) if (!L[k]) W += f * f; if (W < 0.05) continue; const q = (Math.sign(d) * e * 0.7) / W; for (const [k, f] of a) if (!L[k]) H[k] -= q * f; for (const [k, f] of b) if (!L[k]) H[k] += q * f; } if (process.env.DBG && it % 200 === 199) { let m = 0, w0; for (const [i, [a, b, l]] of P2.entries()) { const e = Math.abs(val(a) - val(b)) / l; if (e > m) { m = e; w0 = [...pairs[i][0], ...pairs[i][1]].map(Math.round); } } console.log(it, n, m.toFixed(2), w0); } if (!n) break;
    if (it % 40 === 39 && it < 1200) { const G = H.slice(); for (let k = w + 1; k < H.length - w - 1; k++) if (!L[k]) G[k] = H[k] * 0.6 + (H[k - 1] + H[k + 1] + H[k - w] + H[k + w]) * 0.1; H.set(G); } }
}
/** Sanfte Bereiche zu ebenen 40-m-Dreiecken glätten (höchstens tol Abweichung): spart im Spiel sehr viele Bodendreiecke */
export function facet(R, tol, keep) {
  const { x0, z0, w, h, c, H } = R, B = 5; let n = 0, m = 0; const ok = []; for (let j = 0; j + B < h; j += B) for (let i = 0; i + B < w; i += B) { m++; const k = j * w + i, a = H[k], b = H[k + B], d = H[k + B * w], e = H[k + B * w + B], P = (u, v) => (u + v <= B ? a + ((b - a) * u + (d - a) * v) / B : e + ((d - e) * (B - u) + (b - e) * (B - v)) / B); let q = true; for (let v = 0; q && v <= B; v++) for (let u = 0; u <= B; u++) if (Math.abs(H[k + v * w + u] - P(u, v)) > (keep(x0 + (i + u) * c, z0 + (j + v) * c) ? 0.004 : tol)) { q = false; break; } if (q) ok.push([k, P]); }
  for (const [k, P] of ok) { n++; for (let v = 0; v <= B; v++) for (let u = 0; u <= B; u++) H[k + v * w + u] = P(u, v); } console.log('ebene Geländefelder', n, 'von', m);
}
