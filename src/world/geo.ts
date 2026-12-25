import * as THREE from 'three';
import { L } from './textures';
export type V3 = [number, number, number];
export type RGB = [number, number, number];
const tmp = new THREE.Color();
export const rgb = (hex: string | number): RGB => { tmp.set(hex as any); return [tmp.r, tmp.g, tmp.b]; };
export const WHITE: RGB = [1, 1, 1];

/** Sammelt Dreiecke für das gemeinsame Weltmaterial */
export class Geo {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  v(p: V3, n: V3, u: number, v: number, l: number, c: RGB) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v, l); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  /** Viereck a,b,c,d gegen den Uhrzeigersinn; uv von (u0,v0) bis (u1,v1) */
  quad(a: V3, b: V3, c: V3, d: V3, l: number, col: RGB, uv: [number, number, number, number] = [0, 0, 1, 1], colB?: RGB) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const q = Math.hypot(nx, ny, nz) || 1; const n: V3 = [nx / q, ny / q, nz / q];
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
  /** Ebenes Polygon (Ringe [x,z,...] in m) auf Höhe y, nach oben zeigend */
  poly(rings: number[][], y: number, l: number, col: RGB, s = 2, down = false) {
    const cs = rings.map((r) => { const o: THREE.Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; });
    let tris: number[][]; try { tris = THREE.ShapeUtils.triangulateShape(cs[0], cs.slice(1)); } catch { return; }
    const flat = cs.flat(), k = this.p.length / 3, n: V3 = [0, down ? -1 : 1, 0];
    for (const q of flat) this.v([q.x, y, q.y], n, q.x / s, q.y / s, l, col);
    for (const t of tris) { const [a, b, c] = t.map((j) => flat[j]); const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0; if (up !== down) this.i.push(k + t[0], k + t[1], k + t[2]); else this.i.push(k + t[0], k + t[2], k + t[1]); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, (v) => Math.round(v * 127)), 3, true));
    g.setAttribute('uvl', new THREE.Float32BufferAttribute(this.u, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
/** Mehrere Geo-Eimer nach Kacheln, damit außerhalb des Bildes nichts gezeichnet wird */
export class Tiles {
  m = new Map<string, Geo>();
  constructor(public size = 70) {}
  at(x: number, z: number) { const k = Math.floor(x / this.size) + ',' + Math.floor(z / this.size); let g = this.m.get(k); if (!g) this.m.set(k, (g = new Geo())); return g; }
  meshes(mat: THREE.Material, cast = true) { return [...this.m.values()].map((g) => { const o = new THREE.Mesh(g.build(), mat); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; return o; }); }
}
export { L };
