import * as THREE from 'three';
import { rgb, RGB, V3 } from '../world/geo';
import { clamp, damp, wrapPi } from '../util';
import { Body, Swarm, swarmMaterial } from './swarm';
/** Hunde an der Leine: gehen neben ihrem Menschen, bellen die Katze an, erreichen sie aber nie (Leine 1,3 m) */
export interface Dog { x: number; y: number; z: number; yaw: number; v: number; s: number; ph: number; amp: number; bark: number; nod: number; /** Geduld des Menschen in s */ wait: number; cols: Float32Array }
const LEASH = 1.3, COATS = [['#8a5a34', '#5b3720', '#c9a37a'], ['#2c2826', '#1d1a19', '#8c5a34'], ['#d8bd8f', '#b98f58', '#f0e2c6'], ['#ece6da', '#6b4a33', '#ffffff'], ['#6f6a66', '#4b4744', '#c9c3ba']], COL = ['#b3262c', '#2a5aa5', '#2f7d46', '#d79a1e'];
function dogGeo() {
  const b = new Body(), H = [0.5, 0.2, 1, 0], N = [0, 0, 0, 0]; b.set(1).loft([[0, 0.42, -0.31, 0.05, 0.06], [0, 0.42, -0.26, 0.085, 0.095], [0, 0.42, -0.1, 0.085, 0.095], [0, 0.4, 0.08, 0.1, 0.125], [0, 0.42, 0.2, 0.09, 0.115], [0, 0.46, 0.26, 0.055, 0.07]], 9);
  b.set(3).loft([[0, 0.335, -0.12, 0.05, 0.02], [0, 0.29, 0.08, 0.07, 0.02], [0, 0.34, 0.24, 0.05, 0.03]], 7);
  b.set(1, [1, 1, 1], N, H).loft([[0, 0.45, 0.19, 0.07, 0.075], [0, 0.56, 0.29, 0.055, 0.06], [0, 0.6, 0.32, 0.05, 0.05]], 8); b.ball([0, 0.63, 0.36], [0.066, 0.064, 0.078], 9, 6); b.set(3, [1, 1, 1], N, H).loft([[0, 0.615, 0.4, 0.043, 0.04], [0, 0.605, 0.47, 0.034, 0.032], [0, 0.602, 0.505, 0.024, 0.024]], 8);
  b.set(0, rgb('#191514'), N, H).ball([0, 0.618, 0.512], [0.015, 0.012, 0.012], 6, 4); for (const s of [-1, 1]) { b.set(0, rgb('#1a1210'), N, H).ball([s * 0.033, 0.65, 0.424], [0.009, 0.01, 0.008], 6, 4); b.set(2, [1, 1, 1], N, H).loft([[s * 0.05, 0.675, 0.345, 0.014, 0.03], [s * 0.078, 0.63, 0.35, 0.012, 0.036], [s * 0.084, 0.575, 0.36, 0.006, 0.018]], 6); }
  b.set(4, [1, 1, 1], N, H).loft([[0, 0.505, 0.235, 0.072, 0.074], [0, 0.525, 0.252, 0.07, 0.072]], 10, false); b.set(2, [1, 1, 1], N, [0.45, -0.3, 2, 0]).loft([[0, 0.44, -0.29, 0.026, 0.026], [0, 0.52, -0.38, 0.021, 0.021], [0, 0.62, -0.42, 0.008, 0.008]], 6);
  for (const [z, p] of [[0.15, 0], [-0.22, Math.PI]]) for (const s of [-1, 1]) { const J = [0.36, z, 0.62, p + (s > 0 ? Math.PI : 0)], k = z > 0 ? 0 : 0.045, x = s * 0.055; b.set(1, [1, 1, 1], J).loft([[x, 0.42, z, 0.042, 0.055], [x, 0.3, z - k * 0.4, 0.03, 0.036], [x, 0.17, z - k, 0.019, 0.022], [x, 0.04, z - k * 0.4, 0.017, 0.019]], 6).ball([x, 0.022, z + 0.015 - k * 0.4], [0.024, 0.022, 0.036], 6, 4); }
  return b.build();
}
export class Dogs {
  sw: Swarm; leash: THREE.Mesh; list: Dog[] = []; private P: Float32Array; private n = 0;
  constructor(private max: number) { this.sw = new Swarm(dogGeo(), swarmMaterial('P=rx(P,vec3(0.,j1.xy),j1.z*an.y*sin(an.x+j1.w)); if(j2.z>1.5) P.x+=sin(an.w)*.55*max(0.,length(P.yz-j2.xy)-.02); else if(j2.z>.5) P=rx(P,vec3(0.,j2.xy),an.z);'), max); this.P = new Float32Array(max * 8 * 18); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); this.leash = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#3a2620', side: THREE.DoubleSide })); this.leash.frustumCulled = false; }
  make(x: number, y: number, z: number): Dog { const R = Math.random, c = COATS[Math.floor(R() * COATS.length)].map(rgb), cols = new Float32Array(12); [...c, rgb(COL[Math.floor(R() * COL.length)])].forEach((q: RGB, i) => cols.set(q, i * 3)); return { x, y, z, yaw: 0, v: 0, s: 0.55 + R() * 0.75, ph: 0, amp: 0, bark: 0.4, nod: 0, wait: 7, cols }; }
  begin() { this.sw.begin(); this.n = 0; this.list.length = 0; }
  /** Mensch m führt Hund d; gibt true zurück, wenn der Hund die Katze anbellt */
  step(d: Dog, m: { x: number; y: number; z: number; yaw: number; v: number; s: number }, y: number, cat: { x: number; z: number }, dt: number, time: number) {
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), dc = Math.hypot(cat.x - m.x, cat.z - m.z), see = dc < 7.5; let tx: number, tz: number; if (see) { const r = Math.min(0.95, Math.max(0.3, dc - 1.1)); tx = m.x + ((cat.x - m.x) / dc) * r; tz = m.z + ((cat.z - m.z) / dc) * r; } else { tx = m.x + fx * 0.75 - fz * 0.2; tz = m.z + fz * 0.75 + fx * 0.2; }
    if (Math.hypot(d.x - m.x, d.z - m.z) > 6) { d.x = tx; d.z = tz; d.y = y; } const X = tx - d.x, Z = tz - d.z, q = Math.hypot(X, Z), face = see && q < 0.35 ? Math.atan2(cat.x - d.x, cat.z - d.z) : q > 0.12 ? Math.atan2(X, Z) : m.yaw, want = q < 0.1 ? m.v : clamp(q * 2.6, 0, 3); d.yaw = wrapPi(d.yaw + clamp(wrapPi(face - d.yaw), -1, 1) * Math.min(1, dt * 7)); d.v = damp(d.v, want, 8, dt); const st = Math.min(q, d.v * dt); if (q > 0.02) { d.x += (X / q) * st; d.z += (Z / q) * st; }
    const ox = d.x - m.x, oz = d.z - m.z, o = Math.hypot(ox, oz); if (o > LEASH) { d.x = m.x + (ox / o) * LEASH; d.z = m.z + (oz / o) * LEASH; } if (o < 0.38) { d.x = m.x + (ox / (o || 1)) * 0.38; d.z = m.z + (oz / (o || 1)) * 0.38; }
    d.y = damp(d.y, y, 12, dt); d.ph += (st * 7.5) / d.s; d.amp = damp(d.amp, clamp(st / Math.max(dt, 1e-3) / 1.1), 8, dt); let woof = false; if (see && (d.bark -= dt) < 0) { d.bark = 1.3 + Math.random() * 2.4; d.nod = 1; woof = true; } d.nod = Math.max(0, d.nod - dt * 3.6); this.list.push(d);
    this.sw.put(d.x, d.y + Math.abs(Math.sin(d.ph)) * 0.012 * d.amp + Math.sin(d.nod * Math.PI) * 0.03 * d.s, d.z, d.yaw, d.s, d.ph, d.amp, -0.42 * Math.sin(d.nod * Math.PI), time * (see ? 17 : 9), d.cols); this.line([m.x - fz * 0.25 + fx * 0.1, m.y + 0.8 * m.s, m.z + fx * 0.25 + fz * 0.1], [d.x + Math.sin(d.yaw) * 0.2 * d.s, d.y + 0.56 * d.s, d.z + Math.cos(d.yaw) * 0.2 * d.s]); return woof;
  }
  private line(a: V3, b: V3) { if (this.n >= this.max) return; const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), sag = Math.max(0, 1.7 - l) * 0.28, p = (i: number, e: number): V3 => { const t = i / 8; return [a[0] + (b[0] - a[0]) * t, Math.max(b[1] - 0.35, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t)) + e, a[2] + (b[2] - a[2]) * t]; }; for (let i = 0; i < 8; i++) this.P.set([...p(i, 0.007), ...p(i, -0.007), ...p(i + 1, 0.007), ...p(i + 1, 0.007), ...p(i, -0.007), ...p(i + 1, -0.007)], (this.n * 8 + i) * 18); this.n++; }
  end() { this.sw.end(); this.leash.visible = this.n > 0; this.leash.geometry.setDrawRange(0, this.n * 48); this.leash.geometry.attributes.position.needsUpdate = true; }
}
