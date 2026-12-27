import * as THREE from 'three';
import type { Collision } from '../collision';
import { hyp } from '../util';
import { relief } from './relief';
import { solo } from './textures';
let ids = 0; /** halbe Breite des weichen Wechsels an einer Stufengrenze */ const wide = (b: number) => Math.min(2.2, Math.max(0.6, b * 0.04));
/** nur im Schattenlauf sichtbar: das einfache Modell wirft den Schatten für das feine */
export const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); GHOST.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(0.); gl_Position = vec4(2.,2.,2.,1.);'); };
export const SHADE = { all: false };
/** Im Schattenlauf nur die vorderen near() Exemplare zeichnen (nahe stehen vorne): ferne werfen ohnehin keinen sichtbaren Schatten */
export function nearShade(o: THREE.InstancedMesh, near: () => number) { let all = 0; o.onBeforeShadow = () => { all = o.count; if (!SHADE.all) o.count = Math.min(all, near()); const n = o.geometry.userData.shade; if (n) o.geometry.setDrawRange(0, n); }; o.onAfterShadow = () => { o.count = all; if (o.geometry.userData.shade) o.geometry.setDrawRange(0, Infinity); }; }
export interface Lod { geo: THREE.BufferGeometry; mat: THREE.Material; max: number; tint?: boolean; cast?: boolean; depth?: THREE.Material; /** nur ab Stufe Mittel */ fine?: boolean; /** Laub: Wechsel gerastert */ leaf?: boolean }
export type Item = { m: THREE.Matrix4; c?: THREE.Color };
/** Baustein einer Objektart: Geometrie einmal, Exemplare je Kachel */
export interface Kit { fields: Field[]; place(m: any, col: Collision, key: string): void }
interface Cell { id: number; x: number; y: number; z: number; r: number; n: number; mats: Float32Array; cols: Float32Array | null; pos: Float32Array }
/** Instanzen-Feld: wählt pro Bild sichtbare Exemplare und Detailstufe aus; Exemplare kommen und gehen kachelweise */
export class Field {
  meshes: THREE.InstancedMesh[] = []; far = 0; n = 0; private near: number[] = []; private tint: boolean; private cap = 64; private parts = new Map<string, Cell[]>();
  /** Länge (m), über die sich das Teil an die Neigung anschmiegt: 0 = bleibt lotrecht, negativ = vom Ursprung aus nur nach +x (Zaunfeld) */
  drape = 0;
  private seat(it: Item) { const e = it.m.elements, x = e[12], z = e[14], h = relief.h(x, z), d = this.drape; if (d) for (const k of d < 0 ? [0] : [0, 8]) { const l = hyp(e[k], e[k + 2]) || 1, a = Math.abs(d) * (d < 0 ? l : 1), ux = (e[k] / l) * a, uz = (e[k + 2] / l) * a, g = d < 0 ? (relief.h(x + ux, z + uz) - h) / a : (relief.h(x + ux, z + uz) - relief.h(x - ux, z - uz)) / (2 * a); e[k + 1] += g * l; if (d < 0) { let gap = 0; for (const t of [0.25, 0.5, 0.75]) gap = Math.max(gap, g * a * t - relief.h(x + ux * t, z + uz * t) + h); e[13] -= gap; } /* Zaunfeld über einer Mulde tiefer setzen */ } e[13] += h; }
  constructor(public lods: Lod[], public radius: number, public cy = 1, public castR = 34) {
    for (const l of lods) l.leaf ??= !!l.mat.defines && 'KIND' in l.mat.defines;
    this.far = Math.max(...lods.map((l) => l.max)); this.tint = lods.some((l) => l.tint);
    for (const l of lods) { const o = new THREE.InstancedMesh(l.geo, l.mat, this.cap); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = l.cast ?? true; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (l.tint) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3); if (l.depth) o.customDepthMaterial = l.depth; solo(o); o.matrixAutoUpdate = false; const k = this.meshes.push(o) - 1; nearShade(o, () => this.near[k]); }
  }
  /** Exemplare einer Kachel; intern 30-m-Zellen, damit ganze Zellen entfallen, ohne jedes Exemplar zu prüfen */
  add(tile: string, items: Item[]) {
    if (!items.length) return; this.dirty = true; for (const it of items) this.seat(it); const C = 30, by = new Map<number, Item[]>(); for (const it of items) { const e = it.m.elements, k = (Math.floor(e[12] / C) + 512) * 1024 + Math.floor(e[14] / C) + 512; let a = by.get(k); if (!a) by.set(k, (a = [])); a.push(it); }
    const cells = [...by.values()].map((l) => { const n = l.length, c: Cell = { id: ++ids, x: 0, y: 0, z: 0, r: 0, n, mats: new Float32Array(n * 16), cols: this.tint ? new Float32Array(n * 3).fill(1) : null, pos: new Float32Array(n * 3) }; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; l.forEach((it, i) => { const e = it.m.elements; x0 = Math.min(x0, e[12]); x1 = Math.max(x1, e[12]); z0 = Math.min(z0, e[14]); z1 = Math.max(z1, e[14]); it.m.toArray(c.mats, i * 16); c.pos.set([e[12], e[13] + this.cy, e[14]], i * 3); if (c.cols && it.c) it.c.toArray(c.cols, i * 3); }); c.x = (x0 + x1) / 2; c.z = (z0 + z1) / 2; c.y = c.pos[1]; c.r = hyp(x1 - x0, z1 - z0) / 2; return c; });
    this.parts.set(tile, [...(this.parts.get(tile) ?? []), ...cells]); this.n += items.length; if (this.n > this.cap) { this.cap = Math.ceil(this.n * 1.4); for (const o of this.meshes) { o.dispose(); o.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 16), 16); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (o.instanceColor) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3); } }
  }
  remove(tile: string) { if (this.parts.has(tile)) this.dirty = true; for (const c of this.parts.get(tile) ?? []) this.n -= c.n; this.parts.delete(tile); }
  private bands: number[][] = [[], []]; private V: number[] = []; private cnt: number[] = []; private at = { x: 1e9, y: 0, z: 0, a: 0, b: 0, c: 0, s: 0, f: 0 }; private dirty = true; private sum = 0;
  /** Auswahl erneuern: der Reihe nach jedes dritte Bild (turn), sofort nach größerer Bewegung oder Drehung der Kamera, gar nicht, solange sie steht.
   *  Dafür ist der Sichtkegel in update() etwas weiter; hochgeladen wird nur, was sich geändert hat (am Handy ist jeder Puffer teuer). */
  pick(fr: THREE.Frustum, cam: THREE.Vector3, M: ArrayLike<number>, scale: number, turn: boolean, zoom: number) {
    const o = this.at, dx = cam.x - o.x, dy = cam.y - o.y, dz = cam.z - o.z, go = dx * dx + dy * dy + dz * dz, look = 1 - (M[8] * o.a + M[9] * o.b + M[10] * o.c), same = o.s === scale && o.f === zoom;
    if (!this.dirty) { if (same && go < 1e-6 && look < 1e-7) return; if (!turn && same && go < 0.2 && look < 0.0012) return; }
    o.x = cam.x; o.y = cam.y; o.z = cam.z; o.a = M[8]; o.b = M[9]; o.c = M[10]; o.s = scale; o.f = zoom; this.update(fr, cam, scale);
  }
  update(fr: THREE.Frustum, cam: THREE.Vector3, scale: number) {
    const L = this.lods, fine = scale >= 0.6 ? 1 : 0; let G = this.bands[fine]; if (!G.length) G = this.bands[fine] = [...new Set(L.filter((l) => !l.fine || fine).map((l) => l.max))].sort((a, b) => a - b); const V = this.V, B = G.length; V.length = B; for (let i = 0; i < B; i++) V[i] = G[i] * scale;
    const cnt = this.cnt, nr = this.near, K = this.meshes.length, castR = this.castR * (scale < 0.6 ? 0.62 : 1), far = V[B - 1], z0 = far * 0.86, P = fr.planes; for (let k = 0; k < K; k++) cnt[k] = nr[k] = 0; let sum = 17; // Niedrig: Schatten reichen nur 16 m
    const out = (x: number, y: number, z: number, r: number) => { for (let i = 0; i < 6; i++) { const p = P[i], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return true; } return false; };
    for (const cells of this.parts.values()) for (const c of cells) {
      const dc = hyp(c.x - cam.x, c.z - cam.z); if (dc - c.r > this.far * scale) continue; if (dc - c.r > castR && out(c.x, c.y, c.z, c.r + this.radius * 1.5 + dc * 0.06 + 0.4)) continue;
      const pos = c.pos, src = c.mats, col = c.cols;
      for (let i = 0; i < c.n; i++) {
        const x = pos[i * 3], z = pos[i * 3 + 2], d = hyp(x - cam.x, z - cam.z); if (d >= far || (d > castR && out(x, pos[i * 3 + 1], z, this.radius + d * 0.06 + 0.4))) continue;
        let v = 0; while (d >= V[v]) v++; /* weicher Wechsel: rund um die Grenze sind beide Stufen da, die eine sinkt nach hinten weg, die andere kommt nach vorne (Laub: gerastert) */ let u = -1, t = 0; const w0 = v ? wide(V[v - 1]) : 0, w1 = v + 1 < B ? wide(V[v]) : 0; if (w0 && d < V[v - 1] + w0) { u = v - 1; t = 0.5 + (d - V[v - 1]) / (2 * w0); } else if (w1 && d > V[v] - w1) { u = v + 1; t = 0.5 + (d - V[v]) / (2 * w1); }
        const sc = d > z0 ? Math.max(0.02, 1 - (d - z0) / (far - z0)) : 1; /* am Ende der Sichtweite schrumpfen statt verschwinden */ sum = (Math.imul(sum, 31) + c.id * 512 + i * 8 + v + ((sc * 200) | 0) * 4099 + ((t * 200) | 0) * 65537) | 0;
        for (let pass = u < 0 ? 1 : 0; pass < 2; pass++) { const vi = pass ? v : u, level = G[vi], first = u < 0 || vi < Math.max(u, v), sink = u < 0 ? 0 : first ? t : 1 - t;
          for (let k = 0; k < K; k++) if (L[k].max === level) { const o = this.meshes[k], b = o.instanceColor && col ? (o.instanceColor.array as Float32Array) : null, a = o.instanceMatrix.array as Float32Array; let q = cnt[k]++; if (d < castR + this.radius) { const f = nr[k]++; if (f < q) { a.copyWithin(q * 16, f * 16, f * 16 + 16); b?.copyWithin(q * 3, f * 3, f * 3 + 3); q = f; } } const h = q * 16, e = i * 16; for (let j = 0; j < 16; j++) a[h + j] = src[e + j]; if (sc < 1) for (let j = 0; j < 11; j++) a[h + j] *= sc; a[h + 3] = u < 0 ? 0 : L[k].leaf ? (first ? 1 : -1) * Math.max(0.01, Math.min(0.99, t)) : sink * 0.45; if (b) { b[q * 3] = col![i * 3]; b[q * 3 + 1] = col![i * 3 + 1]; b[q * 3 + 2] = col![i * 3 + 2]; } } }
      } }
    if (sum === this.sum && !this.dirty) return; this.sum = sum; this.dirty = false;
    for (let k = 0; k < K; k++) { const o = this.meshes[k], n = cnt[k]; o.count = n; o.visible = n > 0; if (!n) continue; o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, n * 16); o.instanceMatrix.needsUpdate = true; if (o.instanceColor) { o.instanceColor.clearUpdateRanges(); o.instanceColor.addUpdateRange(0, n * 3); o.instanceColor.needsUpdate = true; } }
  }
}
