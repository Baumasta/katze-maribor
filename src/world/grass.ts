import * as THREE from 'three';
import { Collision, CURB, PolyIndex } from '../collision';
import { hash2, rng } from '../util';
import { wind } from './trees';
import { bladeMat, flowerGeo } from './park';
const FC = ['#ffffff', '#ffffff', '#ffd83a', '#ffd83a', '#c79be8', '#f7a8c4'].map((c) => new THREE.Color(c));
const TINT = [['#8d8a84', '#a39c90', '#6f6d6a', '#b9b2a4'], ['#b07a28', '#8f5220', '#7f7a30', '#c39a3c', '#6d4326', '#a8481f'], ['#5c7a30', '#6d8a3a', '#4f6d2c']].map((l) => l.map((c) => new THREE.Color(c)));
/** Grasbüschel nur rund um die Katze, Lage fest aus der Rasterzelle abgeleitet */
export class Grass {
  mesh: THREE.InstancedMesh; private lx = 1e9; private lz = 1e9; R = 9; step = 0.2; max = 5200; flowers: THREE.InstancedMesh; density = 1; /** Kiesel, Blätter, Grasbüschel in den Fugen auf befestigtem Boden */ litter: THREE.InstancedMesh[] = [];
  constructor(private col: Collision, private park: PolyIndex) {
    const p: number[] = [], c: number[] = [], n: number[] = [], r = rng(9);
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, x = (r() - 0.5) * 0.2, z = (r() - 0.5) * 0.2, h = 0.045 + r() * 0.06, w = 0.0045 + r() * 0.002, lx = Math.cos(a), lz = Math.sin(a), b = 0.015 + r() * 0.045, k = 0.8 + r() * 0.4; p.push(x - lz * w, 0, z + lx * w, x + lz * w, 0, z - lx * w, x + lx * b, h, z + lz * b); for (const g of [0.38, 0.38, 1.15]) c.push(0.215 * g * k, 0.29 * g * k, 0.095 * g * k); for (let q = 0; q < 3; q++) n.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += position.y*.22*sin(uT*2.+instanceMatrix[3].x*2.+instanceMatrix[3].z);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    this.mesh = new THREE.InstancedMesh(g, m, this.max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.count = 0;
    this.flowers = new THREE.InstancedMesh(flowerGeo(), bladeMat(), 700); this.flowers.frustumCulled = false; this.flowers.count = 0; this.flowers.setColorAt(0, FC[0]);
  }
  private litterGeo(k: number) { // 0 drei Kiesel, 1 gewölbtes Blatt, 2 Fugengras
    const p: number[] = [], n: number[] = [], c: number[] = [], r = rng(31 + k), T = (a: number[], b: number[], d: number[], v: number[], up = false) => { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2]; let q = up ? [0, 1, 0] : [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; const l = Math.hypot(q[0], q[1], q[2]) || 1; q = q.map((e) => e / l); for (const [i, w] of [a, b, d].entries()) { p.push(...w); n.push(...q); c.push(v[i], v[i], v[i]); } };
    if (k === 0) for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.16, z = (r() - 0.5) * 0.16, R = 0.005 + r() * 0.007, N = 6, t = [x + R * 0.2, R * 0.95, z], q = (j: number, s: number, y: number) => [x + Math.sin((j / N) * 6.283) * R * s * (1 + ((j * 7) % 3) * 0.12), y, z + Math.cos((j / N) * 6.283) * R * s]; for (let j = 0; j < N; j++) { T(q(j, 0.95, 0), q(j + 1, 0.95, 0), q(j + 1, 0.8, R * 0.6), [0.6, 0.6, 0.9]); T(q(j, 0.95, 0), q(j + 1, 0.8, R * 0.6), q(j, 0.8, R * 0.6), [0.6, 0.9, 0.9]); T(q(j, 0.8, R * 0.6), q(j + 1, 0.8, R * 0.6), t, [0.95, 0.95, 1.1]); } }
    if (k === 1) { const N = 6, W = [0.12, 0.72, 1, 0.86, 0.95, 0.5, 0.02], q = (i: number, s: number) => { const t = i / N; return [s * 0.021 * W[i], 0.004 + 0.012 * Math.sin(t * 3.1) + (s ? 0.007 * W[i] : 0), (t - 0.45) * 0.075]; }; for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = q(i, 0), b = q(i, s), d = q(i + 1, s), e = q(i + 1, 0); s > 0 ? (T(a, e, b, [0.7, 0.7, 1], true), T(b, e, d, [1, 0.7, 1.05], true)) : (T(a, b, e, [0.66, 0.9, 0.66], true), T(b, d, e, [0.9, 0.95, 0.66], true)); } T([-0.0008, 0.004, -0.034], [0.0008, 0.004, -0.034], [0, 0.012, -0.056], [0.6, 0.6, 0.6], true); }
    if (k === 2) for (let i = 0; i < 12; i++) { const a = r() * 6.28, x = (r() - 0.5) * 0.07, z = (r() - 0.5) * 0.02, h = 0.02 + r() * 0.055, w = 0.0022 + r() * 0.0016, l = 0.008 + r() * 0.03, s = Math.sin(a), q = Math.cos(a); T([x - q * w, 0, z + s * w], [x + q * w, 0, z - s * w], [x + s * l, h, z + q * l], [0.4, 0.4, 1.15], true); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
  }
  private strew(x: number, z: number) {
    if (!this.litter.length) for (let k = 0; k < 3; k++) { const m = new THREE.InstancedMesh(this.litterGeo(k), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 320); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.setColorAt(0, FC[0]); this.litter.push(m); this.mesh.parent!.add(m); }
    const C = this.col, n = [0, 0, 0], R = 7.5, s = 0.26; if (this.density > 0.6) for (let i = Math.floor((x - R) / s); i <= (x + R) / s; i++) for (let j = Math.floor((z - R) / s); j <= (z + R) / s; j++) {
      const h = hash2(i + 5, j + 911); if (h > 0.34) continue; const X = (i + hash2(j, i + 3)) * s, Z = (j + hash2(i + 8, j)) * s, d = Math.hypot(X - x, Z - z); if (d > R || (d > R * 0.6 && hash2(i, j + 5) < (d / R - 0.6) * 2.2) || C.grass.has(X, Z) || C.shore(X, Z) >= 0 || C.deck(X, Z) !== null) continue;
      const clump = Math.sin(X * 0.53 + 1) + Math.sin(Z * 0.47) + Math.sin((X + Z) * 0.21), road = C.road.has(X, Z), edge = C.road.has(X + 0.2, Z) !== road || C.road.has(X, Z + 0.2) !== road, by = !edge && (C.grass.has(X + 0.3, Z) || C.grass.has(X - 0.3, Z) || C.grass.has(X, Z + 0.3) || C.grass.has(X, Z - 0.3));
      const k = (edge || by) && h < 0.24 ? 2 : h < 0.10 + 0.05 * clump ? 1 : h < 0.15 || (edge && h < 0.3) ? 0 : -1; if (k < 0 || (road && !edge && h > 0.03) || n[k] >= 320 || (k === 1 && clump < -0.6)) continue; const y = C.ground(X, Z), w = hash2(i + 2, j + 44), S = k === 2 ? 0.7 + w * 0.8 : 0.75 + w * 0.6, a = h * 900, o = n[k] * 16, A = this.litter[k].instanceMatrix.array as Float32Array;
      A.fill(0, o, o + 16); A[o] = A[o + 10] = Math.cos(a) * S; A[o + 2] = -(A[o + 8] = Math.sin(a) * S); A[o + 5] = S; A[o + 12] = X; A[o + 13] = y; A[o + 14] = Z; A[o + 15] = 1; this.litter[k].setColorAt(n[k]++, TINT[k][Math.floor(w * TINT[k].length)]);
    }
    this.litter.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; });
  }
  /** nach dem Nachladen einer Kachel neu verteilen */
  refresh() { this.lx = 1e9; }
  update(x: number, z: number) {
    if (Math.hypot(x - this.lx, z - this.lz) < 1) return; const fm = this.flowers.instanceMatrix.array as Float32Array; let f = 0; this.lx = x; this.lz = z; const s = this.step, a = this.mesh.instanceMatrix.array as Float32Array; let n = 0;
    for (let i = Math.floor((x - this.R) / s); i <= (x + this.R) / s && n < this.max; i++) for (let j = Math.floor((z - this.R) / s); j <= (z + this.R) / s && n < this.max; j++) {
      const h = hash2(i, j), X = (i + h) * s, Z = (j + hash2(j, i + 9)) * s, d = Math.hypot(X - x, Z - z); if (d > this.R || h < (d / this.R) * 0.55 || (this.density < 1 && hash2(i, j + 77) > this.density) || !this.col.grass.has(X, Z)) continue;
      const hf = hash2(i + 31, j - 17); if (f < 700 && hf < 0.16 && Math.sin(X * 0.31) + Math.sin(Z * 0.27 + 2) > (this.park.has(X, Z) ? -0.4 : 1.1)) { const o = f * 16, s = 0.8 + hf * 5; fm.fill(0, o, o + 16); fm[o] = fm[o + 10] = Math.cos(hf * 90) * s; fm[o + 2] = -(fm[o + 8] = Math.sin(hf * 90) * s); fm[o + 5] = s; fm[o + 12] = X + 0.05; fm[o + 13] = this.col.terrain(X, Z) + CURB; fm[o + 14] = Z; fm[o + 15] = 1; this.flowers.setColorAt(f++, FC[Math.floor((hash2(Math.floor(X / 2.5), Math.floor(Z / 2.5)) * 5 + hf * 6) % 6)]); }
      const k = (0.65 + hash2(i + 3, j) * 0.7) * (1 - 0.5 * Math.pow(d / this.R, 3)), w = h * 40, c = Math.cos(w) * k, q = Math.sin(w) * k, o = n++ * 16; a[o] = c; a[o + 1] = 0; a[o + 2] = -q; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = k; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = q; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = X; a[o + 13] = this.col.terrain(X, Z) + CURB; a[o + 14] = Z; a[o + 15] = 1;
    }
    this.strew(x, z); this.flowers.count = f; this.flowers.instanceMatrix.needsUpdate = true; this.flowers.instanceColor!.needsUpdate = true; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
