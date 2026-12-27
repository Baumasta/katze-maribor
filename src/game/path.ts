import type { City } from '../world/city';
import base from '../data/base.json';
import type { Deck } from '../world/bridges';
import { hyp } from '../util';
/** Begehbarer Weg für den Zielpfeil: Gehwege und Straßen als Netz, je Ziel einmal die Entfernung aller Knoten zum Ziel; der Pfeil zeigt auf den besten sichtbaren Knoten. Rechnet in kleinen Schritten */
const CELL = 12, key = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
export class Way {
  private X: number[] = []; private Z: number[] = []; /** Höhe: auf der Brücke oder am Boden darunter */ private Y: number[] = []; private L: number[][] = []; private grid = new Map<number, number[]>(); private D: Float64Array | null = null; private job: Generator | null = null; private gx = 1e9; private gz = 1e9; private wait = 0; private ready = false; private to: { x: number; z: number; m: number } | null = null;
  /** Spur seit der letzten Stelle mit freier Sicht auf den Weg */ private trail: { x: number; y: number; z: number }[] = [];
  constructor(private city: City) {}
  private near(x: number, z: number, r: number, f: (i: number, d: number) => void) { const n = Math.ceil(r / CELL); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of this.grid.get(key(x + a * CELL, z + b * CELL)) ?? []) { const d = hyp(this.X[i] - x, this.Z[i] - z); if (d <= r) f(i, d); } }
  private *build(): Generator {
    const net = (base as any).net, at = new Map<number, number>(), C = this.city.col, node = (x: number, z: number, dx: number, dz: number) => { /* Wege längs einer Brücke liegen oben, quere laufen unten durch */ const l = hyp(dx, dz) || 1, dk = (C.decks as unknown as Deck[]).find((q) => q.at(x, z) !== null && Math.abs((dx * q.dx + dz * q.dz) / l) > 0.6), y = dk ? dk.at(x, z)! : C.terrain(x, z), k = (Math.round(x) * 8192 + Math.round(z)) * 2 + (dk ? 1 : 0); let i = at.get(k); if (i === undefined) { at.set(k, (i = this.X.length)); this.X.push(x); this.Z.push(z); this.Y.push(y); this.L.push([]); const c = key(x, z), g = this.grid.get(c); if (g) g.push(i); else this.grid.set(c, [i]); } return i; }, link = (a: number, b: number, w: number) => { if (a !== b) { this.L[a].push(b, w); this.L[b].push(a, w); } };
    let n = 0; for (const [list, k] of [[net.walk, 1], [net.road.map((e: any) => e.p), 1.4]] as [number[][], number][]) for (const l of list) { let p = -1; for (let i = 0; i < l.length; i += 2) { const x = l[i] / 100, z = l[i + 1] / 100; if (i) { const ax = l[i - 2] / 100, az = l[i - 1] / 100, d = hyp(x - ax, z - az), m = Math.max(1, Math.ceil(d / 6)); for (let j = 1; j <= m; j++) { const q = node(ax + ((x - ax) * j) / m, az + ((z - az) * j) / m, x - ax, z - az); link(p, q, (d / m) * k); p = q; } } else p = node(x, z, (l[2] ?? l[0]) / 100 - x, (l[3] ?? l[1]) / 100 - z); } if (++n % 60 === 0) yield; }
    for (let i = 0; i < this.X.length; i++) { this.near(this.X[i], this.Z[i], 5, (j, d) => { if (j > i && Math.abs(this.Y[i] - this.Y[j]) < 2) link(i, j, d * 1.5 + 1); }); if (i % 200 === 0) yield; } this.ready = true;
  }
  /** Entfernungen vom Ziel aus (Dijkstra) */
  private *solve(x: number, z: number): Generator {
    if (!this.ready) yield* this.build(); const D = new Float64Array(this.X.length).fill(1e9), H: number[] = [], K: number[] = [], push = (i: number, d: number) => { if (d >= D[i]) return; D[i] = d; let n = H.length; H.push(i); K.push(d); while (n) { const p = (n - 1) >> 1; if (K[p] <= d) break; H[n] = H[p]; K[n] = K[p]; n = p; } H[n] = i; K[n] = d; };
    let r = 15; for (let any = false; !any && r < 200; r *= 1.7) this.near(x, z, r, (i, d) => { any = true; push(i, d * 1.6); });
    let c = 0; while (H.length) { const i = H[0], d = K[0], li = H.pop()!, ld = K.pop()!, m = H.length; if (m) { let n = 0; for (;;) { let q = 2 * n + 1; if (q >= m) break; if (q + 1 < m && K[q + 1] < K[q]) q++; if (K[q] >= ld) break; H[n] = H[q]; K[n] = K[q]; n = q; } H[n] = li; K[n] = ld; } if (d > D[i]) continue; const E = this.L[i]; for (let q = 0; q < E.length; q += 2) push(E[q], d + E[q + 1]); if (++c % 250 === 0) yield; } this.D = D;
  }
  /** freie gerade Linie für die Katze: keine Wand, kein Zaun, keine hohe Stufe, kein Wasser */
  private clear(ax: number, y: number, az: number, bx: number, bz: number, by?: number) { const C = this.city.col, d = hyp(bx - ax, bz - az), n = Math.ceil(d / 0.45), p = { x: 0, z: 0 }; for (let i = 1; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, h = C.support(x, z, y + 0.5, 0.1); if (h < y - 1.2 || (C.shore(x, z) > 0.4 && C.deck(x, z) === null)) return false; y = h; p.x = x; p.z = z; if (C.push(p, 0.13, y, 0.3) && hyp(p.x - x, p.z - z) > 0.02) return false; } return by === undefined || Math.abs(y - by) < 1.5; }
  /** Wohin der Pfeil zeigt und wie weit es noch zu gehen ist; null = noch nicht gerechnet oder kein Weg: Luftlinie */
  next(dt: number, c: { x: number; y: number; z: number }, x: number, z: number): { x: number; z: number; m: number } | null {
    if (hyp(x - this.gx, z - this.gz) > 3) { this.gx = x; this.gz = z; this.D = null; this.to = null; this.job = this.solve(x, z); }
    if (this.job) { const e = performance.now() + 1; do if (this.job.next().done) { this.job = null; this.wait = 0; } while (this.job && performance.now() < e); return this.to; }
    if ((this.wait -= dt) > 0 || !this.D) return this.to; this.wait = 0.35; const C = this.city.col, dyn = C.dyn, D = this.D, d0 = hyp(x - c.x, z - c.z); C.dyn = [];
    try { const T = this.trail, mark = () => { T.length = 0; T.push({ x: c.x, y: c.y, z: c.z }); }, e = T[T.length - 1]; if (d0 < 28 && this.clear(c.x, c.y, c.z, x, z)) { mark(); return (this.to = { x, z, m: d0 }); } const L: [number, number][] = []; this.near(c.x, c.z, 26, (i, d) => { if (d > 1.2) L.push([i, D[i] + d * 1.05]); }); L.sort((a, b) => a[1] - b[1]); let s = 0; for (const [i, m] of L) { if (m > 1e8) break; if (this.clear(c.x, c.y, c.z, this.X[i], this.Z[i], this.Y[i])) { mark(); return (this.to = { x: this.X[i], z: this.Z[i], m }); } if (++s > 14) break; }
      /* nichts Freies unter den besten: nächster sichtbarer Knoten überhaupt */ L.sort((a, b) => hyp(this.X[a[0]] - c.x, this.Z[a[0]] - c.z) - hyp(this.X[b[0]] - c.x, this.Z[b[0]] - c.z)); s = 0; for (const [i, m] of L) { if (this.clear(c.x, c.y, c.z, this.X[i], this.Z[i], this.Y[i])) { mark(); return (this.to = { x: this.X[i], z: this.Z[i], m }); } if (++s > 14) break; }
      /* hinter einem Haus ohne Sicht auf irgendeinen Weg: auf der eigenen Spur zurück, bis wieder einer frei ist */ if (e && hyp(e.x - c.x, e.z - c.z) > 8) T.length = 0; else if (e && hyp(e.x - c.x, e.z - c.z) > 1.2 && T.length < 80) T.push({ x: c.x, y: c.y, z: c.z });
      s = 0; for (const p of T) { const d = hyp(p.x - c.x, p.z - c.z); if (d < 26 && d > 0.7 && this.clear(c.x, c.y, c.z, p.x, p.z, p.y)) return (this.to = { x: p.x, z: p.z, m: this.to?.m ?? d0 }); if (++s > 30) break; } return this.to;
    } finally { C.dyn = dyn; }
  }
}
