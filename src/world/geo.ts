import { hyp } from '../util';
import * as THREE from 'three';
import { L } from './textures';
import type { Relief } from './relief';
export type V3 = [number, number, number];
export type RGB = [number, number, number];
const tmp = new THREE.Color();
export const rgb = (hex: string | number): RGB => { tmp.set(hex as any); return [tmp.r, tmp.g, tmp.b]; };
export const WHITE: RGB = [1, 1, 1];

/** Zahlenliste in festen Blöcken: wächst ohne Umkopieren (gewöhnliche Listen kopieren sich beim Wachsen in einem Zug um, das ruckte beim Kachelbau) */
const BLOCK = 24576;
class Pile { length = 0; private A: (Float32Array | Uint32Array)[] = []; private cur!: Float32Array | Uint32Array; private at = BLOCK; constructor(private int: boolean) {}
  push(..._a: number[]): number; push() { const n = arguments.length; for (let k = 0; k < n; k++) { if (this.at === BLOCK) { this.A.push((this.cur = this.int ? new Uint32Array(BLOCK) : new Float32Array(BLOCK))); this.at = 0; } this.cur[this.at++] = arguments[k]; } return (this.length += n); }
  parts() { return this.A.map((b, i) => (i === this.A.length - 1 ? b.subarray(0, this.at) : b)); } }
const list = (big: boolean, int = false) => (big ? new Pile(int) : []) as unknown as number[], parts = (a: number[]): ArrayLike<number>[] => (a as unknown instanceof Pile ? (a as unknown as Pile).parts() : [a]);
/** Sammelt Dreiecke für das gemeinsame Weltmaterial */
export class Geo {
  /** Gelände, dem jeder Punkt folgt */ H: Relief | null = null; /** feste Zusatzhöhe (Haus auf seiner Grundhöhe) */ lift = 0; /** Feinnetz auf „Niedrig“: ohne Gewände, Konsolen und runde Rinnen */ lite = false;
  p: number[]; n: number[]; u: number[]; c: number[]; i: number[];
  /** big = Kachelnetz: Listen in Blöcken, nur push und length, kein Zugriff über [k] */
  constructor(big = false) { this.p = list(big); this.n = list(big); this.u = list(big); this.c = list(big); this.i = list(big, true); }
  v(p: V3, n: V3, u: number, v: number, l: number, c: RGB) { this.p.push(p[0], p[1] + this.lift + (this.H ? this.H.h(p[0], p[2]) : 0), p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v, l + (p[1] > -1 && p[1] < 58 ? 0.4 - Math.max(0, p[1]) / 150 : 0)); /* Nachkomma = Höhe über dem Boden, für Schmutz am Sockel */ this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  /** Viereck a,b,c,d gegen den Uhrzeigersinn; uv von (u0,v0) bis (u1,v1) */
  quad(a: V3, b: V3, c: V3, d: V3, l: number, col: RGB, uv: [number, number, number, number] = [0, 0, 1, 1], colB?: RGB) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; if (hyp(nx, ny, nz) < 1e-9) { const X1 = c[0] - b[0], Y1 = c[1] - b[1], Z1 = c[2] - b[2], X2 = d[0] - b[0], Y2 = d[1] - b[1], Z2 = d[2] - b[2]; nx = Y1 * Z2 - Z1 * Y2; ny = Z1 * X2 - X1 * Z2; nz = X1 * Y2 - Y1 * X2; } /* Dreiecke mit doppeltem Punkt */ const q = hyp(nx, ny, nz) || 1; const n: V3 = [nx / q, ny / q, nz / q];
    const cb = colB ?? col, k = this.v(a, n, uv[0], uv[1], l, cb); this.v(b, n, uv[2], uv[1], l, cb); this.v(c, n, uv[2], uv[3], l, col); this.v(d, n, uv[0], uv[3], l, col);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Quader im lokalen Rahmen: Ursprung o, Achse x=(ax,az), y nach oben, z=(-az,ax)·… ; s = Texturmaß in m */
  box(o: V3, ang: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, l: number, col: RGB, s = 1, skipBottom = true) {
    const ca = Math.cos(ang), sa = Math.sin(ang), P = (x: number, y: number, z: number): V3 => [o[0] + x * ca + z * sa, o[1] + y, o[2] - x * sa + z * ca];
    const X = (x1 - x0) / s, Y = (y1 - y0) / s, Z = (z1 - z0) / s;
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), l, col, [0, 0, X, Y]);
    this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), l, col, [0, 0, X, Y]);
    this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), l, col, [0, 0, Z, Y]);
    this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), l, col, [0, 0, Z, Y]);
    this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), l, col, [0, 0, X, Z]);
    if (!skipBottom) this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), l, col, [0, 0, X, Z]);
  }
  /** Kegelstumpf/Rohr von a nach b */
  tube(a: V3, b: V3, ra: number, rb: number, seg: number, l: number, col: RGB, cap = false, vs = 1) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); d.normalize();
    const s = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), t = new THREE.Vector3().crossVectors(d, s), k = this.p.length / 3;
    for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2, c = Math.cos(w), q = Math.sin(w), n: V3 = [s.x * c + t.x * q, s.y * c + t.y * q, s.z * c + t.z * q]; this.v([a[0] + n[0] * ra, a[1] + n[1] * ra, a[2] + n[2] * ra], n, (i / seg) * 2, 0, l, col); this.v([b[0] + n[0] * rb, b[1] + n[1] * rb, b[2] + n[2] * rb], n, (i / seg) * 2, len / vs, l, col); }
    for (let i = 0; i < seg; i++) { const q = k + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    if (cap) { const n: V3 = [d.x, d.y, d.z], m = this.v(b, n, 0.5, 0.5, l, col); for (let i = 0; i < seg; i++) { const w = (i / seg) * Math.PI * 2, c = Math.cos(w) * rb, q = Math.sin(w) * rb; this.v([b[0] + s.x * c + t.x * q, b[1] + s.y * c + t.y * q, b[2] + s.z * c + t.z * q], n, 0.5 + c, 0.5 + q, l, col); } for (let i = 0; i < seg; i++) this.i.push(m, m + 1 + i, m + 1 + ((i + 1) % seg)); }
  }
  /** durchgehendes Rohr über Stützpunkte [x, y, z, Radius] mit weichen Normalen; form = Abweichung vom Kreis (Winkel, Stützpunkt) */
  pipe(P: number[][], seg: number, l: number, col: RGB, vs = 1, form?: (w: number, i: number) => number) {
    const k = this.p.length / 3, d = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(), n = P.length; let L = 0;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], q = P[i]; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (!i) s.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); s.addScaledVector(d, -s.dot(d)).normalize(); t.crossVectors(d, s); if (i) L += hyp(q[0] - P[i - 1][0], q[1] - P[i - 1][1], q[2] - P[i - 1][2]);
      const taper = (a[3] - b[3]) / (hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1);
      for (let j = 0; j <= seg; j++) { const w = (j / seg) * Math.PI * 2, c = Math.cos(w), e = Math.sin(w), r = q[3] * (form ? form(w, i) : 1), x = s.x * c + t.x * e, y = s.y * c + t.y * e, z = s.z * c + t.z * e, h = hyp(1, taper); this.v([q[0] + x * r, q[1] + y * r, q[2] + z * r], [(x + d.x * taper) / h, (y + d.y * taper) / h, (z + d.z * taper) / h], (j / seg) * 2, L / vs, l, col); }
    }
    for (let i = 1; i < n; i++) for (let j = 0; j < seg; j++) { const a = k + (i - 1) * (seg + 1) + j, b = a + seg + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  /** Ebenes Polygon (Ringe [x,z,...] in m) auf Höhe y, nach oben zeigend */
  poly(rings: number[][], y: number, l: number, col: RGB, s = 2, down = false) {
    const cs = rings.map((r) => { const o: THREE.Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; });
    let tris: number[][]; try { tris = THREE.ShapeUtils.triangulateShape(cs[0], cs.slice(1)); } catch { return; }
    const flat = cs.flat(), k = this.p.length / 3, n: V3 = [0, down ? -1 : 1, 0];
    const H = this.H; if (H && !down) { let ax = 1e9, az = 1e9, bx = -1e9, bz = -1e9; for (const q of flat) { ax = Math.min(ax, q.x); bx = Math.max(bx, q.x); az = Math.min(az, q.y); bz = Math.max(bz, q.y); }
      if (H.plane(ax, az, bx, bz)) { const [gx, gz] = H.grad((ax + bx) / 2, (az + bz) / 2), q = hyp(gx, 1, gz); n[0] = -gx / q; n[1] = 1 / q; n[2] = -gz / q; } else { // am Geländeraster zerschneiden, Normalen weich aus dem Gefälle
        const m = new Map<number, number>(), at = (x: number, z: number) => { const e = Math.round(x * 200) * 4194304 + Math.round(z * 200); let i = m.get(e); if (i === undefined) { const [gx, gz] = H.grad(x, z), q = hyp(gx, 1, gz); m.set(e, (i = this.v([x, y, z], [-gx / q, 1 / q, -gz / q], x / s, z / s, l, col))); } return i; };
        for (const t of tris) { const [a, b, d] = t.map((j) => flat[j]), up = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) < 0; H.split(up ? [a.x, a.y, b.x, b.y, d.x, d.y] : [a.x, a.y, d.x, d.y, b.x, b.y], (q) => { const o = at(q[0], q[1]); for (let i = 2; i + 3 < q.length; i += 2) { const u = at(q[i], q[i + 1]), w = at(q[i + 2], q[i + 3]); if (u !== w && u !== o && w !== o) this.i.push(o, u, w); } }); } return; } }
    for (const q of flat) this.v([q.x, y, q.y], n, q.x / s, q.y / s, l, col);
    for (const t of tris) { const [a, b, c] = t.map((j) => flat[j]); const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0; if (up !== down) this.i.push(k + t[0], k + t[1], k + t[2]); else this.i.push(k + t[0], k + t[2], k + t[1]); }
  }
  build() { const it = this.steps(); for (;;) { const r = it.next(); if (r.done) return r.value; } }
  /** Netz in kleinen Schritten bauen (Kacheln entstehen während des Spiels) */
  *steps(): Generator<undefined, THREE.BufferGeometry> {
    const g = new THREE.BufferGeometry(), F = function* (a: number[]) { const f = new Float32Array(a.length); let k = 0; for (const b of parts(a)) for (let i = 0; i < b.length; ) { const e = Math.min(b.length, i + 60000); for (; i < e; i++) f[k++] = b[i]; yield undefined; } return f; }, N = this.n, P = this.p, n = new Int8Array((N.length / 3) * 4);
    g.setAttribute('position', new THREE.BufferAttribute(yield* F(P), 3)); { let i = 0, k = 0; for (const b of parts(N)) { for (let q = 0; q < b.length; q++, i++) { n[k++] = Math.round(b[q] * 127); if (i % 3 === 2) k++; } yield; } } g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('uvl', new THREE.BufferAttribute(yield* F(this.u), 3)); g.setAttribute('color', new THREE.BufferAttribute(yield* F(this.c), 3));
    const I = this.i, ix = P.length / 3 > 65535 ? new Uint32Array(I.length) : new Uint16Array(I.length); { let k = 0; for (const b of parts(I)) { for (let q = 0; q < b.length; q++) ix[k++] = b[q]; yield; } } g.setIndex(new THREE.BufferAttribute(ix, 1)); yield; g.computeBoundingBox(); const b = g.boundingBox!; g.boundingSphere = b.isEmpty() ? new THREE.Sphere() : b.getBoundingSphere(new THREE.Sphere()); return g;
  }
}
const KEEP = location.search.includes('debug') && !location.search.includes('frei');
/** Netz nach dem Hochladen aus dem Arbeitsspeicher nehmen (die Grafikkarte hat es); nach Verlust des Grafikkontexts baut die Stadt neu. Tests brauchen die Daten: ?debug behält sie, &frei nicht */
export const release = (g: THREE.BufferGeometry) => { if (KEEP) return; if (!g.boundingSphere) g.computeBoundingSphere(); for (const a of [...Object.values(g.attributes), g.index]) if (a && (a as THREE.BufferAttribute).isBufferAttribute) (a as THREE.BufferAttribute).onUpload(function (this: any) { this.array = new this.array.constructor(0); }); };
export { L };
/** nimmt alles an und behält nichts: für Baugänge, die nur das Grob- oder nur das Feinnetz brauchen */
export class Void extends Geo { v() { return 0; } quad() {} box() {} tube() {} pipe() {} poly() {} }
