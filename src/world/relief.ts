import base from '../data/base.json';
/** Höhenmodell: Raster aus dem Kartenbau, jede Zelle zwei ebene Dreiecke. Höhe 0 = Innenstadt (rund 270 m Seehöhe). Geschätzt, keine Vermessung. */
const R = base.relief, H = new Float32Array(R.w * R.h); R.d.forEach((v: number, i: number) => (H[i] = v / 100 + (i % R.w ? H[i - 1] : i ? H[i - R.w] : 0))); for (let i = 0; i < H.length; i++) if (Math.abs(H[i]) < 0.006) H[i] = 0;
const { x0, z0, w, h, c } = R;
export const relief = {
  R, H,
  h(x: number, z: number) { const u = Math.max(0, Math.min(w - 1.001, (x - x0) / c)), v = Math.max(0, Math.min(h - 1.001, (z - z0) / c)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + w] - H[k]) * b : H[k + w + 1] + (H[k + w] - H[k + w + 1]) * (1 - a) + (H[k + 1] - H[k + w + 1]) * (1 - b); },
  /** weich gemitteltes Gefälle (für Normalen) */
  grad(x: number, z: number): [number, number] { const d = c * 0.75; return [(this.h(x + d, z) - this.h(x - d, z)) / (2 * d), (this.h(x, z + d) - this.h(x, z - d)) / (2 * d)]; },
  /** liegt das Rechteck in einer Ebene gleicher Höhe? */
  flat(ax: number, az: number, bx: number, bz: number) { const i0 = Math.max(0, Math.floor((ax - x0) / c)), i1 = Math.min(w - 1, Math.floor((bx - x0) / c) + 1), j0 = Math.max(0, Math.floor((az - z0) / c)), j1 = Math.min(h - 1, Math.floor((bz - z0) / c) + 1), q = H[j0 * w + i0]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.abs(H[j * w + i] - q) > 0.004) return false; return true; },
  /** Teilungspunkte (0…1) einer Strecke an den Rasterlinien */
  cuts(ax: number, az: number, bx: number, bz: number) { if (this.flat(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) return [0, 1]; const t = [0, 1], add = (p: number, q: number) => { if (Math.abs(q - p) < 1e-6) return; for (let k = Math.ceil(Math.min(p, q)); k <= Math.max(p, q); k++) { const s = (k - p) / (q - p); if (s > 0.001 && s < 0.999) t.push(s); } }, ua = (ax - x0) / c, ub = (bx - x0) / c, va = (az - z0) / c, vb = (bz - z0) / c; add(ua, ub); add(va, vb); add(ua + va, ub + vb); return t.sort((a, b) => a - b); },
  /** konvexes Vieleck [x,z,…] an den Rasterdreiecken zerschneiden */
  split(p: number[], out: (q: number[]) => void) {
    const cut = (q: number[], f: (x: number, z: number) => number, k: number): [number[], number[]] => { const lo: number[] = [], hi: number[] = [], n = q.length; for (let i = 0; i < n; i += 2) { const ax = q[i], az = q[i + 1], bx = q[(i + 2) % n], bz = q[(i + 3) % n], a = f(ax, az) - k, b = f(bx, bz) - k; if (a <= 1e-6) lo.push(ax, az); if (a >= -1e-6) hi.push(ax, az); if ((a < -1e-6 && b > 1e-6) || (a > 1e-6 && b < -1e-6)) { const t = a / (a - b), X = ax + (bx - ax) * t, Z = az + (bz - az) * t; lo.push(X, Z); hi.push(X, Z); } } return [lo, hi]; };
    const slab = (qs: number[][], f: (x: number, z: number) => number) => { const r: number[][] = []; for (let q of qs) { let a = 1e9, b = -1e9; for (let i = 0; i < q.length; i += 2) { const v = f(q[i], q[i + 1]); a = Math.min(a, v); b = Math.max(b, v); } for (let k = Math.ceil(a + 1e-4); k < b - 1e-4; k++) { const [l, g] = cut(q, f, k); if (l.length > 4) r.push(l); q = g; } if (q.length > 4) r.push(q); } return r; };
    let L = [p]; L = slab(L, (x) => (x - x0) / c); L = slab(L, (_, z) => (z - z0) / c); L = slab(L, (x, z) => (x - x0 + z - z0) / c); L.forEach(out);
  },
};
export type Relief = typeof relief;
