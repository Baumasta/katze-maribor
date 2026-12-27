import { hyp } from '../util';
import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Pile } from '../life/piles';
/** Jagd der Jahreszeit: Schneebälle fangen, in Laubhaufen springen, Schmetterlinge erwischen */
interface Thing { x: number; y: number; z: number; vx: number; vy: number; vz: number; T: number; ph: number }
const N = 6;
export class Hunt {
  group = new THREE.Group(); private kind: 'snow' | 'leafs' | 'fly' | null = null; /** Kinderspiel: 0–3, nach Fehlversuchen höher */ soft = 0; private list: Thing[] = []; private got = () => {}; private ball: THREE.InstancedMesh; private wing: THREE.InstancedMesh; private wait = 0; /** zerwühlte Haufen bis zum Ersatz */ private old: [Pile, number][] = []; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  constructor(private city: City, private cat: Cat, private life: Life) {
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = true; o.visible = false; this.group.add(o); return o; };
    const s = new THREE.IcosahedronGeometry(0.12, 3), P = s.getAttribute('position'); for (let i = 0; i < P.count; i++) { const k = 1 + Math.sin(P.getX(i) * 61 + P.getY(i) * 47) * 0.035 + Math.sin(P.getZ(i) * 83) * 0.03; P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } s.computeVertexNormals(); this.ball = mk(s, new THREE.MeshLambertMaterial({ color: '#f6f9ff' }), N);
    // ein Flügelpaar je Seite: dunkler Rand, heller Fleck; der zweite Satz ist gespiegelt
    const v: number[] = [], c: number[] = [], D = [0.12, 0.09, 0.08], L = [1, 1, 1], tri = (a: number[], b: number[], d: number[], x: number[], y: number[], z: number[]) => { v.push(...a, ...b, ...d); c.push(...x, ...y, ...z); }, fan = (o: number[][]) => { for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], M = [0.045, 0, o[0][2] > 0 ? 0.03 : -0.028], k = (q: number[], f: number) => [M[0] + (q[0] - M[0]) * f, 0, M[2] + (q[2] - M[2]) * f]; tri(M, k(a, 0.74), k(b, 0.74), L, L, L); tri(k(a, 0.74), a, b, D, D, D); tri(k(a, 0.74), b, k(b, 0.74), D, D, D); } };
    fan([[0.003, 0, 0.012], [0.035, 0, 0.07], [0.085, 0, 0.085], [0.1, 0, 0.055], [0.075, 0, 0.012], [0.003, 0, 0.0]]); fan([[0.003, 0, -0.004], [0.07, 0, -0.006], [0.082, 0, -0.04], [0.05, 0, -0.072], [0.02, 0, -0.05]]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); this.wing = mk(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), N * 2); ['#f2a03a', '#f4e27a', '#7fb4e0', '#f3efe4', '#e0603a', '#c9d86a'].forEach((k, i) => { for (const s of [0, 1]) this.wing.setColorAt(i * 2 + s, new THREE.Color(k)); });
  }
  /** nächstes Ziel für den Pfeil */ get next(): { x: number; z: number } | null { const c = this.cat; let b: { x: number; z: number } | null = null, d = 1e9; for (const o of this.kind === 'leafs' ? (this.life.piles.game ?? []).filter((p) => p.to > 0.7) : this.list.filter((q) => q.T > 0)) { const e = hyp(o.x - c.x, o.z - c.z); if (e < d) { d = e; b = o; } } return b; }
  begin(k: 'snow' | 'leafs' | 'fly', got: () => void) {
    this.kind = k; this.got = got; this.list = []; this.old = []; this.wait = 0.4; if (k !== 'leafs') return; const P = this.life.piles, c = this.cat; P.game = []; for (let i = 0; i < 5; i++) { const p = P.near(c.x, c.z, 5, 16); if (p) P.game.push(p); }
    P.hit = (p) => { got(); this.old.push([p, 0.7]); };
  }
  end() { if (this.kind === 'leafs') { this.life.piles.game = null; this.life.piles.hit = () => {}; } this.kind = null; this.list = []; this.ball.visible = this.wing.visible = false; }
  private free(x: number, z: number) { const C = this.city.col, g = C.terrain(x, z); return C.shore(x, z) < 0 && !C.road.has(x, z) && C.support(x, z, g + 3, 0.3) < g + 0.3; }
  private spawn() {
    const c = this.cat, C = this.city.col; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = this.kind === 'snow' ? 9 + Math.random() * 4 : 5 + Math.random() * 9, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (!this.free(x, z)) continue; const y = C.ground(x, z);
      if (this.kind === 'snow') { const w = a + Math.PI + (Math.random() - 0.5) * 0.9, v = 3.2 + Math.random() * 1.2 - this.soft * 0.3; this.list.push({ x, y: y + 1.5, z, vx: Math.sin(w) * v, vy: 3.2 + Math.random(), vz: Math.cos(w) * v, T: 7.5, ph: 0 }); } else this.list.push({ x, y: y + 0.6, z, vx: 0, vy: 0, vz: 0, T: 16, ph: Math.random() * 9 }); return; }
  }
  update(dt: number) {
    const k = this.kind, c = this.cat, C = this.city.col; if (k === 'leafs') { const P = this.life.piles; for (let i = this.old.length - 1; i >= 0; i--) { const o = this.old[i]; if ((o[1] -= dt) > 0) continue; const n = P.near(c.x, c.z, 6, 15), j = P.game?.indexOf(o[0]) ?? -1; if (n && P.game && j >= 0) { n.h = 0.05; P.game[j] = n; } if (n) this.old.splice(i, 1); } return; } if (!k) return; if ((this.wait -= dt) < 0) { this.wait = k === 'snow' ? 1.15 : 0.7; if (this.list.length < (k === 'snow' ? N : 5)) this.spawn(); } let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; o.T -= dt; o.ph += dt; const d = hyp(o.x - c.x, o.z - c.z), g = C.support(o.x, o.z, o.y + 0.3, 0.05);
      if (k === 'snow') { o.vy -= 9.8 * dt; const X = o.x + o.vx * dt, Z = o.z + o.vz * dt; if (C.solid(X, o.y, Z, 0.1)) { o.vx *= -0.4; o.vz *= -0.4; } else { o.x = X; o.z = Z; } o.y += o.vy * dt; if (o.y < g + 0.12) { o.y = g + 0.12; o.vy = o.vy < -1.5 ? -o.vy * 0.36 : 0; const f = Math.exp(-0.55 * dt * (o.vy ? 6 : 1)); o.vx *= f; o.vz *= f; } }
      else { const a = o.ph * 0.9 + Math.sin(o.ph * 1.7) * 1.4, fear = d < 1.6 ? 1.0 - this.soft * 0.15 : 0.6, u = d < 1.6 ? Math.atan2(o.x - c.x, o.z - c.z) + Math.sin(o.ph * 3) * 0.8 : a; o.vx += (Math.sin(u) * fear - o.vx) * Math.min(1, dt * 2.5); o.vz += (Math.cos(u) * fear - o.vz) * Math.min(1, dt * 2.5); const X = o.x + o.vx * dt, Z = o.z + o.vz * dt; if (!C.solid(X, o.y, Z, 0.1) && C.shore(X, Z) < 0) { o.x = X; o.z = Z; } o.y += (g + 0.42 + Math.sin(o.ph * 1.3) * 0.2 + Math.sin(o.ph * 5) * 0.06 - o.y) * Math.min(1, dt * 4); }
      if (d < 0.85 + this.soft * 0.12 && Math.abs(o.y - c.y - 0.15) < 0.85) { this.life.fx.burst(k === 'snow' ? 'dust' : 'star', k === 'snow' ? 14 : 7, o.x, o.y, o.z, { c: k === 'snow' ? [0.95, 0.97, 1] : [1, 0.86, 0.4], s: 0.09, v: 1, r: 0.12, T: 0.8, g: k === 'snow' ? 4 : 0 }); this.life.toys.snd('rustle', o.x, o.z, 0.5); this.got(); this.list.splice(i, 1); continue; } if (o.T <= 0) { this.list.splice(i, 1); continue; } }
    for (const o of this.list) { const s = Math.min(1, o.T * 2); if (k === 'snow') { this.ball.setMatrixAt(n++, this.m.compose(this.p.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(o.ph * 5, Math.atan2(o.vx, o.vz), 0)), this.one.setScalar(s))); continue; } const f = Math.sin(o.ph * 19) * 0.95 + 0.25, w = Math.atan2(o.vx, o.vz); for (const e of [1, -1]) { this.q.setFromEuler(this.e.set(0.15, w, e * f, 'YXZ')); this.wing.setMatrixAt(n++, this.m.compose(this.p.set(o.x, o.y, o.z), this.q, this.one.set(e * s, s, s))); } }
    this.one.setScalar(1); const M = k === 'snow' ? this.ball : this.wing; M.count = n; M.visible = n > 0; M.instanceMatrix.needsUpdate = true;
  }
}
