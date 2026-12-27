import * as THREE from 'three';
import { buildCatGeometry } from '../cat/model';
import { CatRig, RigIn } from '../cat/rig';
import type { Collision } from '../collision';
import { clamp, damp, wrapPi, hyp } from '../util';
/** Verkleinerung: das Kätzchen ist ein CatRig, der in einer auf 1/K gestreckten Welt läuft */
const K = 0.54;
/** Kätzchen: sitzt im Versteck oder folgt der Katze auf deren Spur; über die Straße nur dort, wo auch die Katze ging */
export class Kitten {
  group = new THREE.Group(); rig: CatRig; x = 0; y = 0; z = 0; yaw = 0; v = 0; vx = 0; vz = 0; st: 'off' | 'hide' | 'follow' | 'go' = 'off'; private rate = 0; private sit = 1; private way: number[] = []; private stuck = 0; private to = [0, 0, 0]; call = 2;
  constructor(private col: Collision, private near: (x: number, z: number) => { x: number; z: number } | null) {
    const proxy = { support: (x: number, z: number, y: number, r: number) => col.support(x * K, z * K, y * K, r * K) / K, push: (p: { x: number; z: number }, r: number, y: number, step: number, h = 0.28) => { const q = { x: p.x * K, z: p.z * K }, hit = col.push(q, r * K, y * K, step * K, h * K); p.x = q.x / K; p.z = q.z / K; return hit; } } as unknown as Collision; this.rig = new CatRig(proxy, buildCatGeometry(0.0079)); this.group.scale.setScalar(K); this.group.add(this.rig.group); this.group.visible = false; this.dress(false);
  }
  dress(collar: boolean) { this.rig.setLook({ name: '', coat: 'red', eyes: 'blue', collar: collar ? 'blue' : 'none' }); }
  private inp(look: number): RigIn { return { x: this.x / K, y: this.y / K, z: this.z / K, yaw: this.yaw, v: this.v / K, vy: 0, yawRate: this.rate, mode: 'ground', modeT: 1, sneak: 0, sit: this.sit, lookYaw: look, lookPitch: 0.1, swim: 0, shake: 0 }; }
  put(x: number, z: number, yaw: number, st: 'hide' | 'follow', y = -999) { Object.assign(this, { x, z, yaw, st, v: 0, sit: 1, y: this.col.floor(x, y, z), stuck: 0, rate: 0 }); this.way = []; this.rig.reset(this.inp(0)); }
  off() { this.st = 'off'; this.group.visible = false; }
  /** zu einer Stelle laufen und sich dort hinsetzen */
  go(x: number, z: number, yaw: number) { this.to = [x, z, yaw]; this.st = 'go'; }
  /** freie Stelle neben oder hinter der Katze, sonst deren eigene */
  beside(c: { x: number; y?: number; z: number; yaw: number }) { const C = this.col; for (const a of [2.6, -2.6, Math.PI, 1.6, -1.6, 0]) { const x = c.x + Math.sin(c.yaw + a) * 0.8, z = c.z + Math.cos(c.yaw + a) * 0.8; if (!C.road.has(x, z) && C.wet(x, c.y ?? -999, z) < 0 && !C.solid(x, C.floor(x, c.y ?? -999, z) + 0.25, z, 0.1)) { this.put(x, z, c.yaw, 'follow', c.y); return; } } const n = this.near(c.x, c.z) ?? c; this.put(n.x, n.z, c.yaw, 'follow', n === c ? c.y : undefined); }
  update(dt: number, me: { x: number; y: number; z: number; v: number; yaw: number }, walk: boolean, cam: THREE.Camera, q: number) {
    if (this.st === 'off') return; const C = this.col, dx = me.x - this.x, dz = me.z - this.z, d = hyp(dx, dz); let want = 0, face = this.yaw;
    if (this.st === 'follow') {
      const W = this.way, n = W.length; if (walk && (!n || hyp(W[n - 2] - me.x, W[n - 1] - me.z) > 0.35)) { W.push(me.x, me.z); if (n > 240) W.splice(0, 2); }
      while (W.length > 2 && hyp(W[0] - this.x, W[1] - this.z) < 0.3) W.splice(0, 2);
      // Abkürzen, wenn die Katze einen Bogen zurück gelaufen ist
      for (let i = W.length - 2; i > 6; i -= 2) if (hyp(W[i] - this.x, W[i + 1] - this.z) < 0.5) { W.splice(0, i); break; }
      if (W.length && d > 0.85) { face = Math.atan2(W[0] - this.x, W[1] - this.z); want = clamp((d - 0.7) * 2.2, 0.4, 7.5); if (C.road.has(this.x, this.z)) want = Math.max(want, 2.2); } else face = Math.atan2(dx, dz);
      const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const seen = (this.x - cam.position.x) * dir.x + (this.z - cam.position.z) * dir.z > 0 && d < 45; if (d > 60 || (walk && ((d > 14 && !seen) || this.stuck > 3))) { this.beside(me); return; }
    } else if (this.st === 'go') { const X = this.to[0] - this.x, Z = this.to[1] - this.z, r = hyp(X, Z); if (r > 0.12) { face = Math.atan2(X, Z); want = clamp(r * 2, 0.4, 2.4); } else face = this.to[2]; }
    const y0 = this.yaw; this.yaw = wrapPi(this.yaw + clamp(wrapPi(face - this.yaw), -1, 1) * Math.min(1, dt * 9)); this.rate = damp(this.rate, wrapPi(this.yaw - y0) / Math.max(dt, 1e-3), 10, dt); if (Math.abs(wrapPi(face - this.yaw)) > 1.1) want *= 0.25; this.v = damp(this.v, want, 6, dt); if (!want && this.v < 0.03) this.v = 0; this.sit = damp(this.sit, want > 0 || me.v > 0.6 ? 0 : 1, want > 0 ? 9 : 3, dt);
    const p = { x: this.x + Math.sin(this.yaw) * this.v * dt, z: this.z + Math.cos(this.yaw) * this.v * dt }; if (this.v > 0) { C.push(p, 0.06, this.y, 0.2); const a = p.x - me.x, b = p.z - me.z, r = hyp(a, b) || 1; if (r < 0.3 && Math.abs(me.y - this.y) < 0.4) { p.x += (a / r) * (0.3 - r); p.z += (b / r) * (0.3 - r); } }
    const m = hyp(p.x - this.x, p.z - this.z); this.vx = (p.x - this.x) / Math.max(dt, 1e-3); this.vz = (p.z - this.z) / Math.max(dt, 1e-3); if (want > 0 && m < this.v * dt * 0.3) { this.stuck += dt; if (this.stuck > 0.5 && this.way.length > 4) this.way.splice(0, 2); } else this.stuck = Math.max(0, this.stuck - dt); if (C.wet(p.x, this.y, p.z) < 0) { this.x = p.x; this.z = p.z; } else { this.v = 0; this.stuck += dt; }
    this.y = damp(this.y, C.support(this.x, this.z, this.y + 0.25), 14, dt); const dc = hyp(this.x - cam.position.x, this.z - cam.position.z); this.group.visible = dc < 45; if (!this.group.visible) return; this.rig.setShells(dc > 10 ? 0 : dc > 5 ? 1 : 2 + q); this.rig.caster.visible = dc < 16; this.rig.update(this.inp(d < 9 && this.v < 0.3 ? clamp(wrapPi(Math.atan2(dx, dz) - this.yaw), -1.1, 1.1) : 0), dt);
  }
}
