import * as THREE from 'three';
import { Collision, CURB, PolyIndex } from '../collision';
import { hash2, rng } from '../util';
import { wind } from './trees';
import { bladeMat, flowerGeo } from './park';
const FC = ['#ffffff', '#ffffff', '#ffd83a', '#ffd83a', '#c79be8', '#f7a8c4'].map((c) => new THREE.Color(c));
/** Grasbüschel nur rund um die Katze, Lage fest aus der Rasterzelle abgeleitet */
export class Grass {
  mesh: THREE.InstancedMesh; private lx = 1e9; private lz = 1e9; R = 9; step = 0.2; max = 5200; flowers: THREE.InstancedMesh; density = 1;
  constructor(private col: Collision, private park: PolyIndex) {
    const p: number[] = [], c: number[] = [], n: number[] = [], r = rng(9);
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, x = (r() - 0.5) * 0.2, z = (r() - 0.5) * 0.2, h = 0.045 + r() * 0.06, w = 0.0045 + r() * 0.002, lx = Math.cos(a), lz = Math.sin(a), b = 0.015 + r() * 0.045, k = 0.8 + r() * 0.4; p.push(x - lz * w, 0, z + lx * w, x + lz * w, 0, z - lx * w, x + lx * b, h, z + lz * b); for (const g of [0.38, 0.38, 1.15]) c.push(0.215 * g * k, 0.29 * g * k, 0.095 * g * k); for (let q = 0; q < 3; q++) n.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += position.y*.22*sin(uT*2.+instanceMatrix[3].x*2.+instanceMatrix[3].z);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    this.mesh = new THREE.InstancedMesh(g, m, this.max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.count = 0;
    this.flowers = new THREE.InstancedMesh(flowerGeo(), bladeMat(), 700); this.flowers.frustumCulled = false; this.flowers.count = 0; this.flowers.setColorAt(0, FC[0]);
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
    this.flowers.count = f; this.flowers.instanceMatrix.needsUpdate = true; this.flowers.instanceColor!.needsUpdate = true; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
