// Geschätztes Höhenmodell (keine Vermessung): Höhen in m über der Innenstadt (0 = rund 270 m Seehöhe).
// Gipfel aus OSM (Piramida 386, Kalvarija 374, Mestni vrh 348); Innenstadt 270 und Drau 250 sind Annahmen, Zwischenpunkte frei gesetzt.
const hyp = Math.hypot, cl = (v) => Math.max(0, Math.min(1, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const RIVER = -20, CELL = 8, PAD = 160;
const P = [ // x, z, Höhe über Innenstadt
  [55, -495, 116], [20, -520, 108], [90, -480, 106], [40, -640, 84], [40, -760, 80], [50, -900, 86], [60, -1040, 92], [150, -450, 70], [250, -430, 52], [-60, -470, 66], [-90, -600, 50], [-60, -760, 58], [-130, -900, 56], [-250, -1050, 48], [150, -650, 74], [150, -900, 84], [0, -400, 38], [100, -390, 40], [250, -350, 22],
  [-911, -605, 104], [-840, -600, 92], [-980, -600, 94], [-760, -590, 66], [-680, -590, 40], [-900, -680, 80], [-900, -760, 60], [-850, -520, 62], [-950, -500, 50], [-700, -500, 34], [-800, -450, 28], [-950, -400, 18], [-650, -420, 14], [-1000, -700, 72],
  [-410, -540, 78], [-430, -600, 72], [-420, -470, 52], [-440, -670, 56], [-400, -640, 56], [-500, -720, 40], [-480, -560, 44], [-360, -500, 34], [-400, -400, 16], [-560, -780, 34], [-450, -790, 28],
  [-520, -400, 9], [-520, -480, 13], [-540, -580, 17], [-600, -660, 23], [-660, -740, 29], [-740, -800, 36], [-880, -830, 44], [-1000, -850, 48], [-900, -930, 60], [-980, -1040, 74], [-800, -1000, 58], [-700, -900, 42], [-690, -1040, 46], [-600, -860, 28],
  [-260, -420, 6], [-280, -520, 8], [-270, -600, 9.5], [-285, -690, 10.5], [-330, -820, 12.5], [-400, -890, 12.5], [-470, -950, 14], [-540, -1000, 17], [-600, -1040, 20], [-370, -985, 22], [-430, -1060, 30], [-210, -560, 16], [-215, -700, 24], [-260, -850, 26], [-330, -960, 26], [-480, -1090, 26], [-330, -640, 13],
  [-190, -450, 14], [-180, -400, 14], [-120, -380, 18], [-50, -330, 11], [100, -320, 12], [250, -310, 14], [340, -310, 16], [340, -400, 34], [300, -560, 58], [360, -560, 54], [250, -700, 68], [340, -760, 66], [360, -900, 78], [250, -1000, 88], [370, -1080, 90],
  [-360, -300, 3], [-250, -300, 3], [-170, -300, 4], [0, -250, 4], [200, -250, 5], [370, -250, 6], [-600, -300, 4], [-750, -300, 6], [-900, -260, 6], [-1000, -300, 9], [-500, -330, 4], [-1000, -450, 26], [-1100, -600, 90], [-1100, -900, 70], [500, -500, 50], [500, -1000, 80],
  [-1000, -130, 0], [-800, -130, 0], [-600, -130, 0], [-400, -130, 0], [-200, -130, 0], [0, -130, 0], [200, -130, 0], [400, -130, 0], [-1000, -60, 0], [-600, -60, 0], [-200, -60, 0], [200, -60, 0], [400, -60, 0]];
/** Thin-Plate-Spline durch die Stützpunkte */
function spline(pts, soft = 40) {
  const n = pts.length, N = n + 3, U = (r2) => (r2 > 0 ? r2 * Math.log(r2) * 0.5 : 0), k = 1 / 200, q = pts.map((p) => [p[0] * k, p[1] * k, p[2]]), A = [];
  for (let i = 0; i < N; i++) { A.push(new Float64Array(N + 1)); for (let j = 0; j < N; j++) A[i][j] = i < n && j < n ? U((q[i][0] - q[j][0]) ** 2 + (q[i][1] - q[j][1]) ** 2) + (i === j ? soft / 4e4 : 0) : i < n ? [1, q[i][0], q[i][1]][j - n] : j < n ? [1, q[j][0], q[j][1]][i - n] : 0; A[i][N] = i < n ? q[i][2] : 0; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < N; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let j = c; j <= N; j++) A[r][j] -= f * A[c][j]; } }
  const w = A.map((r, i) => r[N] / r[i]); return (x, z) => { const X = x * k, Z = z * k; let h = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) h += w[i] * U((X - q[i][0]) ** 2 + (Z - q[i][1]) ** 2); return h; };
}
const lin = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, b] = t[i - 1], [c, d] = t[i]; return b + ((d - b) * (x - a)) / (c - a); } return t.at(-1)[1]; };
// Hangkante der Altstadt (z, bis wohin es eben ist) und Beginn des Hanges am Südufer
const EDGE = [[-1010, 596], [-900, 588], [-790, 622], [-700, 652], [-600, 676], [-520, 690], [-440, 731], [-425, 731], [-380, 702], [-300, 690], [-120, 676], [-20, 676], [100, 706], [250, 736], [290, 776], [380, 740]];
const SOUTH = [[-1010, 1010], [-600, 1000], [-470, 992], [-440, 982], [-420, 982], [-300, 1000], [-100, 978], [-50, 978], [100, 1020], [270, 1016], [380, 1020]];
/** Raster bauen. river(x) -> [zNord, zSüd]; flats: [{d(x,z), y}] = waagrechte Gewässer; pins: [x,z,r,h] */
export function relief([X0, Z0, X1, Z1], river, flats, pins) {
  const x0 = Math.floor((X0 - PAD) / CELL) * CELL, z0 = Math.floor((Z0 - PAD) / CELL) * CELL, w = Math.ceil((X1 + PAD - x0) / CELL) + 1, h = Math.ceil((Z1 + PAD - z0) / CELL) + 1, f = spline(P); let H = new Float64Array(w * h);
  const fix = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * CELL, z = z0 + j * CELL, k = j * w + i; let v = 0;
    if (z < -110) v = Math.max(0, f(Math.max(-1100, Math.min(470, x)), Math.max(-1180, z))) * sm(-115, -235, z);
    if (z > 560) { const [rn, rs] = river(x), e = lin(EDGE, x), s = lin(SOUTH, x); // Uferstreifen flach, dann Hang zur Altstadt
      if (z < (rn + rs) / 2) { const d = rn - z, wd = Math.max(20, rn - e), low = RIVER + 1.6 * sm(8, 34, d); v = low * (1 - sm(Math.min(30, wd * 0.36), wd, d)); if (d < 9) { v = RIVER; fix[k] = 1; } }
      else { const d = z - rs, wd = Math.max(24, s - rs), low = RIVER + 1.6 * sm(8, 26, d); v = low * (1 - sm(Math.min(22, wd * 0.36), wd, d)); if (d < 9) { v = RIVER; fix[k] = 1; } } }
    H[k] = v;
  }
  for (let it = 0; it < 2; it++) { const G = H.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (!fix[k]) G[k] = (H[k] * 4 + (H[k - 1] + H[k + 1] + H[k - w] + H[k + w]) * 2 + H[k - w - 1] + H[k - w + 1] + H[k + w - 1] + H[k + w + 1]) / 16; } H = G; }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * CELL, z = z0 + j * CELL, k = j * w + i;
    for (const [px, pz, r, y, b = 26, hx = 0] of pins) { const d = hyp(Math.max(0, Math.abs(x - px) - hx), z - pz), t = 1 - sm(r, r + b, d); if (t > 0) H[k] += (y - H[k]) * t; }
    for (const q of flats) { const d = q.d(x, z), t = 1 - sm(12.5, 46, d); if (t > 0) H[k] += (q.y - H[k]) * t; }
    if (Math.abs(H[k]) < 0.02) H[k] = 0; }
  return { x0, z0, w, h, c: CELL, H };
}
/** Höhe im Raster: jede Zelle besteht aus zwei Dreiecken (Teilung von rechts oben nach links unten) – gleich wie im Spiel */
export function sampler({ x0, z0, w, h, c, H }) { return (x, z) => { const u = Math.max(0, Math.min(w - 1.001, (x - x0) / c)), v = Math.max(0, Math.min(h - 1.001, (z - z0) / c)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + w] - H[k]) * b : H[k + w + 1] + (H[k + w] - H[k + w + 1]) * (1 - a) + (H[k + 1] - H[k + w + 1]) * (1 - b); }; }
/** Straßen entschärfen: steile Stücke auf höchstens g Gefälle ziehen, indem die umliegenden Rasterpunkte nachgeben; lock(x,z) = unverrückbar */
export function ease(R, pairs, g, lock) {
  const { x0, z0, w, c, H } = R, L = new Uint8Array(H.length); for (let k = 0; k < H.length; k++) L[k] = lock(x0 + (k % w) * c, z0 + Math.floor(k / w) * c) ? 1 : 0;
  const at = ([x, z]) => { const u = (x - x0) / c, v = (z - z0) / c, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i; return a + b <= 1 ? [[k, 1 - a - b], [k + 1, a], [k + w, b]] : [[k + w + 1, a + b - 1], [k + w, 1 - a], [k + 1, 1 - b]]; };
  const P2 = pairs.map(([a, b]) => [at(a), at(b), hyp(a[0] - b[0], a[1] - b[1])]), val = (q) => q.reduce((s, [k, f]) => s + H[k] * f, 0);
  for (let it = 0; it < 400; it++) { let n = 0; for (const [a, b, l] of P2) { const d = val(a) - val(b), e = Math.abs(d) - g * l; if (e < 0.02) continue; n++; let W = 0; for (const [k, f] of [...a, ...b]) if (!L[k]) W += f * f; if (W < 0.05) continue; const q = (Math.sign(d) * e * 0.7) / W; for (const [k, f] of a) if (!L[k]) H[k] -= q * f; for (const [k, f] of b) if (!L[k]) H[k] += q * f; } if (!n) break;
    if (it % 40 === 39) { const G = H.slice(); for (let k = w + 1; k < H.length - w - 1; k++) if (!L[k]) G[k] = H[k] * 0.6 + (H[k - 1] + H[k + 1] + H[k - w] + H[k + w]) * 0.1; H.set(G); } }
  for (let k = 0; k < H.length; k++) if (Math.abs(H[k]) < 0.02) H[k] = 0;
}
