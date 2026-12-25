import * as THREE from 'three';
import { rgb, RGB, V3 } from '../world/geo';
import { clamp, damp, rng, wrapPi } from '../util';
import { LEVEL, Pond, ripple, Spray } from '../world/water';
import { Body, Swarm, swarmMaterial } from './swarm';
/** Fische und Enten im Teich */
interface Fish { x: number; z: number; y: number; yaw: number; v: number; s: number; ph: number; school: number; ox: number; oz: number; col: Float32Array; ty: number; t: number; fear: number }
interface Duck { x: number; z: number; yaw: number; v: number; ph: number; kind: number; ty: number; t: number; y: number; flap: number; s: number; tick: number }
const fishGeo = () => { const b = new Body(); // Länge 1, Nase +z
  b.set(1).loft([[0, 0, 0.5, 0.012, 0.012], [0, 0, 0.42, 0.075, 0.085], [0, 0.005, 0.25, 0.115, 0.145], [0, 0.01, 0.05, 0.12, 0.165], [0, 0.005, -0.15, 0.085, 0.125], [0, 0, -0.32, 0.035, 0.055], [0, 0, -0.38, 0.018, 0.05]], 8); b.set(2);
  const f = (a: V3, c: V3, d: V3) => b.tri(a, c, d); f([0, 0, -0.34], [0, 0.15, -0.56], [0, 0.01, -0.46]); f([0, 0, -0.34], [0, 0.01, -0.46], [0, -0.14, -0.55]); f([0, 0.15, 0.14], [0, 0.25, -0.05], [0, 0.11, -0.18]); for (const s of [-1, 1]) f([s * 0.09, -0.05, 0.24], [s * 0.24, -0.1, 0.08], [s * 0.09, -0.07, 0.12]);
  b.set(3); b.ball([0, 0.10, 0.12], [0.085, 0.07, 0.16], 7, 4); b.set(0, rgb('#0b0b0b')); for (const s of [-1, 1]) b.ball([s * 0.078, 0.03, 0.375], [0.012, 0.016, 0.016], 5, 3); return b.build(); };
const duckGeo = (drake: boolean) => { const b = new Body(), body = rgb(drake ? '#a9a59b' : '#7a6a55'), breast = rgb(drake ? '#5a3324' : '#6d5d48'), head = rgb(drake ? '#0f5a3a' : '#6f604c'), bill = rgb(drake ? '#d8b43a' : '#a07a40');
  b.set(0, body).loft([[0, 0.03, -0.21, 0.02, 0.015], [0, 0.02, -0.15, 0.06, 0.045], [0, 0.015, -0.03, 0.093, 0.07], [0, 0.02, 0.07, 0.085, 0.07]], 10); b.set(0, breast).loft([[0, 0.02, 0.07, 0.085, 0.07], [0, 0.03, 0.13, 0.06, 0.055], [0, 0.045, 0.155, 0.025, 0.03]], 10); b.set(0, rgb('#1c1a18')).tri([-0.03, 0.05, -0.18], [0.03, 0.05, -0.18], [0, 0.075, -0.235]);
  const N = [0.06, 0.12, 0.35, 0]; b.set(0, head, N).loft([[0, 0.045, 0.12, 0.044, 0.04], [0, 0.08, 0.135, 0.03, 0.03], [0, 0.115, 0.145, 0.0235, 0.025], [0, 0.15, 0.155, 0.026, 0.028]], 8); if (drake) b.set(0, rgb('#f2f0e8'), N).loft([[0, 0.089, 0.137, 0.0295, 0.0305], [0, 0.099, 0.14, 0.0275, 0.029]], 8, false);
  b.set(0, head, N).ball([0, 0.168, 0.165], [0.029, 0.03, 0.037], 8, 6); b.set(0, bill, N).box(-0.013, 0.013, 0.153, 0.166, 0.195, 0.235); b.set(0, rgb('#0a0a0a'), N); for (const s of [-1, 1]) b.ball([s * 0.026, 0.176, 0.178], [0.005, 0.006, 0.006], 5, 3);
  for (const s of [-1, 1]) { b.set(0, rgb(drake ? '#8f8a80' : '#5c4e3c'), [0.06, 0, 0, s]); const a: V3 = [s * 0.075, 0.075, 0.07], c: V3 = [s * 0.095, 0.03, 0.05], d: V3 = [s * 0.06, 0.05, -0.17], e: V3 = [s * 0.035, 0.092, -0.02]; const m = (p: V3, q: V3, t: number, o = 0): V3 => [p[0] + (q[0] - p[0]) * t + s * o, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; b.tri(a, c, d).tri(a, d, e); b.set(0, rgb('#3a5590'), [0.06, 0, 0, s]).quad(m(c, d, 0.35, 0.002), m(c, d, 0.62, 0.002), m(a, d, 0.68, 0.002), m(a, d, 0.5, 0.002)); } return b.build(); };
const COL: [string, string, string][] = [['#e0641c', '#f08a3a', '#f4e9da'], ['#e0641c', '#e0641c', '#e0641c'], ['#efe6d6', '#f6efe2', '#df4a1e'], ['#6a6a44', '#4c4f36', '#5a5a3a'], ['#e8a92c', '#f2c65a', '#e8a92c'], ['#58614a', '#3c4434', '#48503c']];
export class PondLife {
  group = new THREE.Group(); fish: Fish[] = []; ducks: Duck[] = []; private fs: Swarm; private ds: Swarm[]; private lead: { x: number; z: number; yaw: number; t: number }[] = []; private time = 0; density = 1;
  constructor(public pond: Pond, private spray: Spray) {
    const fm = swarmMaterial('{ float t=.5-position.z; P.x+=sin(an.x-t*4.2)*an.y*t*t; }'), dm = swarmMaterial('P=rx(P,vec3(0.,j1.xy),sin(an.x)*j1.z*an.y); if(j1.w!=0.) P=rz(P,vec3(j1.w*.07,j1.x,0.),j1.w*an.z*(.75+.75*sin(an.w)))+vec3(j1.w*an.z*.10*step(.06,abs(position.x))*(abs(position.x)-.06)*18.,0.,0.);');
    this.fs = new Swarm(fishGeo(), fm, 80, false); this.ds = [new Swarm(duckGeo(true), dm, 6), new Swarm(duckGeo(false), dm, 6)]; this.group.add(this.fs.mesh, ...this.ds.map((d) => d.mesh));
    const r = rng(4), spot = (m: number) => { for (let i = 0; i < 400; i++) { const x = pond.x0 + r() * (pond.x1 - pond.x0), z = pond.z0 + r() * (pond.z1 - pond.z0); if (pond.shore(x, z) > m) return { x, z }; } return { x: (pond.x0 + pond.x1) / 2, z: (pond.z0 + pond.z1) / 2 }; };
    for (let k = 0; k < 5; k++) { const p = spot(2), n = 7 + Math.floor(r() * 6), c = COL[[0, 3, 4, 5, 1][k]]; this.lead.push({ ...p, yaw: r() * 6.28, t: 0 }); for (let i = 0; i < n; i++) this.addFish(r, p.x + r() - 0.5, p.z + r() - 0.5, k, 0.11 + r() * 0.05, c); }
    for (let i = 0; i < 18; i++) { const p = spot(1.2); this.addFish(r, p.x, p.z, -1, 0.2 + r() * 0.2, COL[Math.floor(r() * 6)]); }
    for (let i = 0; i < 9; i++) { const p = spot(1.5); this.ducks.push({ ...p, yaw: r() * 6.28, v: 0, ph: r() * 9, kind: i % 3 === 2 ? 0 : i % 2, ty: r() * 6.28, t: r() * 4, y: 0, flap: 0, s: 0.95 + r() * 0.15, tick: 0 }); }
  }
  private addFish(r: () => number, x: number, z: number, school: number, s: number, c: string[]) { const col = new Float32Array(12); c.map(rgb).forEach((q: RGB, i) => col.set(q, i * 3)); this.fish.push({ x, z, y: -0.05 - r() * 0.13, yaw: r() * 6.28, v: 0.15, s, ph: r() * 6, school, ox: (r() - 0.5) * 1.1, oz: (r() - 0.5) * 1.1, col, ty: r() * 6.28, t: r() * 5, fear: 0 }); }
  /** Richtung zur Teichmitte hin, wenn das Ufer nahe ist */
  private inward(x: number, z: number, yaw: number, m: number) { const P = this.pond, d = P.shore(x + Math.sin(yaw) * m, z + Math.cos(yaw) * m); if (d > m * 0.6) return yaw; let b = yaw, bd = -2; for (let i = 0; i < 8; i++) { const w = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2 + 0.5) * 0.7, e = P.shore(x + Math.sin(w) * m, z + Math.cos(w) * m); if (e > bd) { bd = e; b = w; } } return b; }
  update(dt: number, cx: number, cz: number, cy: number, cv: number, swim: number) {
    const P = this.pond, near = cx > P.x0 - 70 && cx < P.x1 + 70 && cz > P.z0 - 70 && cz < P.z1 + 70; if (!near) { if (this.group.visible) this.group.visible = false; return; } this.group.visible = true; this.time += dt; const low = cy < 0.6;
    for (const l of this.lead) { if ((l.t -= dt) < 0) { l.t = 3 + Math.random() * 5; l.yaw += (Math.random() - 0.5) * 2.2; } l.yaw = this.inward(l.x, l.z, l.yaw, 2); const d = Math.hypot(l.x - cx, l.z - cz), v = d < 1.3 && low ? 1.2 : 0.22; if (d < 1.3 && low) l.yaw = this.inward(l.x, l.z, Math.atan2(l.x - cx, l.z - cz), 2); const X = l.x + Math.sin(l.yaw) * v * dt, Z = l.z + Math.cos(l.yaw) * v * dt; if (P.shore(X, Z) > 0.9) { l.x = X; l.z = Z; } else l.t = 0; }
    this.fs.begin(); const N = Math.round(this.fish.length * this.density);
    for (let i = 0; i < N; i++) {
      const f = this.fish[(i * 7) % this.fish.length], dx = f.x - cx, dz = f.z - cz, d = Math.hypot(dx, dz), R = 0.55 + cv * 0.22 + swim * 0.2; let want = 0.12 + f.s * 0.4, ty: number;
      if (d < R && low) f.fear = 0.7 + Math.random() * 0.5; if (f.fear > 0) { f.fear -= dt; ty = Math.atan2(dx, dz) + Math.sin(f.ph * 3) * 0.35; want = 1.7; } else if (f.school >= 0) { const l = this.lead[f.school], X = l.x + f.ox - f.x, Z = l.z + f.oz - f.z, q = Math.hypot(X, Z); ty = Math.atan2(X, Z); want = clamp(q * 0.9, 0.1, 0.8); if (q < 0.18) ty = l.yaw; } else { if ((f.t -= dt) < 0) { f.t = 2 + Math.random() * 6; f.ty = f.yaw + (Math.random() - 0.5) * 2.4; } ty = f.ty; }
      const ty2 = this.inward(f.x, f.z, ty, f.fear > 0 ? 0.9 : 0.6); if (f.school < 0) f.ty = ty2; f.yaw = wrapPi(f.yaw + clamp(wrapPi(ty2 - f.yaw), -1, 1) * dt * (f.fear > 0 ? 9 : 2.4)); f.v = damp(f.v, want, f.fear > 0 ? 9 : 2, dt); const X = f.x + Math.sin(f.yaw) * f.v * dt, Z = f.z + Math.cos(f.yaw) * f.v * dt, sh = P.shore(X, Z); if (sh > 0.35) { f.x = X; f.z = Z; } else { f.v *= 0.5; f.yaw += dt * 5; if (sh > P.shore(f.x, f.z)) { f.x = X; f.z = Z; } }
      f.ph += dt * (4 + f.v * 16); const y = Math.max(LEVEL - 0.03 - f.s * 0.17 + (f.y + 0.05) * (0.5 + 0.5 * Math.sin(this.time * 0.13 + i)), Math.max(-0.31, -0.02 - 0.17 * P.shore(f.x, f.z)) + f.s * 0.17); if (d < 40) this.fs.put(f.x, y, f.z, f.yaw, f.s, f.ph, 0.13 + f.v * 0.16, 0, 0, f.col);
    } this.fs.end();
    for (const s of this.ds) s.begin();
    for (const k of this.ducks) {
      const dx = k.x - cx, dz = k.z - cz, d = Math.hypot(dx, dz), scare = d < 2.6 + cv * 0.35 && cy < 1.5; let want = 0.0; if ((k.t -= dt) < 0) { k.t = 3 + Math.random() * 7; k.ty = k.yaw + (Math.random() - 0.5) * 2.6; k.v = 0; k.tick = Math.random() < 0.35 ? 0 : 1; } want = k.tick ? 0.22 : 0; if (scare) { k.ty = Math.atan2(dx, dz); want = d < 1.5 ? 2.6 : 0.85; if (d < 1.5) { k.flap = 1; k.t = 2.5; } } k.flap = Math.max(0, k.flap - dt * 0.8);
      k.ty = this.inward(k.x, k.z, k.ty, 1.3); k.yaw = wrapPi(k.yaw + clamp(wrapPi(k.ty - k.yaw), -1, 1) * dt * (scare ? 5 : 1.1)); k.v = damp(k.v, Math.max(want, k.flap * 2.2), 2.5, dt); let X = k.x + Math.sin(k.yaw) * k.v * dt, Z = k.z + Math.cos(k.yaw) * k.v * dt; for (const o of this.ducks) if (o !== k) { const q = Math.hypot(X - o.x, Z - o.z); if (q < 0.45) { X += ((X - o.x) / (q || 1)) * dt * 0.4; Z += ((Z - o.z) / (q || 1)) * dt * 0.4; } } if (P.shore(X, Z) > 0.55) { k.x = X; k.z = Z; } else { k.v *= 0.6; k.ty += 1; }
      k.ph += dt * (1.6 + k.v * 5); k.y = damp(k.y, k.flap * 0.07, 6, dt); if (k.v > 0.15 && d < 18 && Math.random() < dt * (2 + k.v * 3)) ripple(k.x - Math.sin(k.yaw) * 0.05, k.z - Math.cos(k.yaw) * 0.05, 0.25 + k.flap * 0.5); if (k.flap > 0.3 && Math.random() < dt * 14) this.spray.burst(k.x, P.y + LEVEL, k.z, 3, 0.7, 1.1);
      if (d < 130) this.ds[k.kind].put(k.x, LEVEL - 0.012 + k.y + Math.sin(this.time * 1.7 + k.ph) * 0.003, k.z, k.yaw, k.s * 1.25, k.ph, 0.6, Math.min(1, k.flap * 1.6), this.time * 32, undefined, k.flap * 0.35);
    } for (const s of this.ds) s.end();
  }
}
