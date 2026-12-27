import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapPi } from './util';
import { Collision } from './collision';
import { Cat } from './cat/cat';
/** Verfolgerkamera mit Hindernisprüfung und Katzenaugen-Sicht */
export class CamRig {
  yaw = 0; pitch = -0.16; fp = false; private d = 1.3; private quiet = 9; private down = 0; private ly = 0; private pv = new THREE.Vector3(); private ep = new THREE.Vector3(); private fresh = true; private fov = 60; private dir = new THREE.Vector3(); /** in Ecken: Kamera hebt sich und weicht seitlich aus */ private up = 0; private aside = 0; private bx = 0; private bz = 0;
  /** Mensch, der die Katze streichelt: Kamera schwenkt, bis er nicht mehr im Weg ist */ peer = (): { x: number; z: number } | null => null; private give = 0;
  constructor(private cam: THREE.PerspectiveCamera, private col: Collision, private cat: Cat) { this.reset(); }
  reset() { this.yaw = this.cat.yaw; this.pitch = this.fp ? -0.3 : -0.04; this.fresh = true; this.quiet = 9; }
  toggle() { this.fp = !this.fp; this.pitch = this.fp ? -0.3 : -0.16; this.yaw = this.fp ? this.cat.yaw : this.yaw; this.fresh = true; this.cat.rig.setFirstPerson(this.fp); }
  look(dx: number, dy: number) { if (!dx && !dy) return; this.yaw = wrapPi(this.yaw - dx); this.pitch = clamp(this.pitch - dy, this.fp ? -1.2 : -1.25, this.fp ? 1.1 : 0.55); this.quiet = 0; }
  update(dt: number) {
    const c = this.cat, land = this.cam.aspect > 1; this.quiet += dt;
    { const dy = c.vis - this.ly; this.ly = c.vis; this.down = damp(this.down, c.mode === 'ground' && !c.onTree && !c.onLimb && dt > 0 && c.v > 0.2 ? clamp((-dy / dt / c.v - 0.15) * 0.9, 0, 0.42) : 0, 3, dt); } // treppab steiler hinunterschauen
    // nach kurzer Pause sanft hinter die Katze schwenken
    if (this.quiet > 0.9 && c.steer && c.v > 0.15) { const df = wrapPi(c.yaw - this.yaw), k = (this.fp ? 2.6 : 1.7) * smooth(0.9, 2, this.quiet) * smooth(0, 1.2, c.v) * (this.fp ? 1 : 1 - smooth(2.0, 2.9, Math.abs(df))); this.yaw = wrapPi(this.yaw + df * (1 - Math.exp(-k * dt))); this.pitch = damp(this.pitch, this.fp ? -0.3 : -0.16 - this.down, this.down > 0.1 ? 1.8 : 0.7, dt); }
    { const p = this.fp ? null : this.peer(); this.give = damp(this.give, p ? 1 : 0, 2.5, dt); if (p && this.quiet > 0.7 && !c.steer) { const r = wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - this.yaw), o = Math.abs(r) - 0.95; if (o > 0) this.yaw = wrapPi(this.yaw + Math.sign(r) * o * (1 - Math.exp(-2.2 * dt))); this.pitch = damp(this.pitch, -0.2, 1.2, dt); } }
    if (this.fp) this.up = this.aside = 0; else if (dt > 0 || this.fresh) { // hinter der Katze kein Platz: aus höherem oder leicht seitlichem Winkel schauen
      /* am Dach verdeckt oft der First die Katze */ const roof = c.mode === 'ground' && !c.aloft && !this.col.room && c.y > this.col.terrain(c.x, c.z) + 2.5; const ok = (u: number, a: number) => { const p = Math.max(-1.35, this.pitch - u), q = Math.cos(p), y = this.yaw + a, X = Math.sin(y) * q, Y = Math.sin(p), Z = Math.cos(y) * q, P = this.pv; let d = 0.12; for (; d < 0.78; d += 0.06) if (this.col.solid(P.x - X * d, P.y - Y * d, P.z - Z * d, 0.05 + d * 0.05)) break; if (d > 0.5 && roof) for (let i = 1; i < 7; i++) { const f = i / 7, e = f * 1.15; if (this.col.solid(lerp(c.x, P.x, f) - X * e, lerp(c.vis + 0.12, P.y, f) - Y * e, lerp(c.z, P.z, f) - Z * e, 0.01)) return 0.3 + f * 0.2; } return d; }; if (this.fresh) this.pv.set(c.x, c.vis + (land ? 0.27 : 0.3), c.z); let bu = 0, ba = 0, bd = ok(0, 0); if (bd < 0.7) { let bs = bd; for (const u of [0.25, 0.5, 0.75, 1.0, 1.25]) for (const a of [0, 0.35, -0.35, 0.7, -0.7]) { const d = ok(u, a), s = Math.min(d, 0.72) - u * 0.06 - Math.abs(a) * 0.1 - Math.abs(a - this.aside) * 0.03; if (s > bs + 0.02) { bs = s; bd = d; bu = u; ba = a; } } } if (this.fresh) { this.up = bu; this.aside = ba; } else { this.up = damp(this.up, bu, bu > this.up ? 7 : 2, dt); this.aside = damp(this.aside, ba, ba ? 5 : 2, dt); } }
    const yaw0 = this.yaw, pitch0 = this.pitch; this.yaw += this.aside; this.pitch = Math.max(Math.min(-1.35, this.pitch), this.pitch - this.up); const cp = Math.cos(this.pitch); this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); let fov: number; this.yaw = yaw0; this.pitch = pitch0;
    if (this.fp) {
      const e = c.rig.eye, s = Math.sin(c.yaw), q = Math.cos(c.yaw), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); // Kopfposition samt Wippen, seitlich gedämpft
      const f = Math.min(e.z, 0.2) - 0.13, X = c.x + s * f + q * e.x * 0.5 + sy * 0.02, Z = c.z + q * f - s * e.x * 0.5 + cy * 0.02, Y = c.vis + clamp(e.y, 0.13, 0.4) - 0.02; if (this.fresh || c.onTree) c.onTree ? c.rig.group.localToWorld(this.ep.copy(e)) : this.ep.set(X, Y, Z); else { this.ep.x = X; this.ep.z = Z; this.ep.y = damp(this.ep.y, Y, 26, dt); }
      this.cam.position.copy(this.ep); fov = land ? 90 : 100;
    } else {
      const lift = land ? 0.27 : 0.3; if (this.fresh) this.pv.set(c.x, c.vis + lift, c.z); else { this.pv.x = damp(this.pv.x, c.x, 22, dt); this.pv.z = damp(this.pv.z, c.z, 22, dt); this.pv.y = damp(this.pv.y, c.vis + lift, c.mode === 'air' ? 7 + Math.abs(c.vy) * 1.6 : 10, dt); }
      const want = (this.col.room ? lerp(1, 1.35, smooth(1, 5.5, c.v)) : lerp(1.15, 1.75, smooth(1, 5.5, c.v))) * (land ? 1 : 1.2) * (1 + 0.45 * smooth(1.5, 5, c.height)) * (1 + 0.3 * this.give), st = 0.05; let free = 0.03; const P = this.pv, D = this.dir, S = this.col; // der nachlaufende Blickpunkt darf selbst nie in einer Wand oder Decke stecken
      for (let k = 1; k <= 6 && S.solid(P.x, P.y, P.z, 0.05); k++) P.set(lerp(P.x, c.x, k / 6), lerp(P.y, c.vis + (k > 4 ? 0.13 : 0.2), k / 6), lerp(P.z, c.z, k / 6));
      for (let d = 0.12; d <= want + 0.001; d += st) { if (this.col.solid(P.x - D.x * d, P.y - D.y * d, P.z - D.z * d, 0.035 + Math.min(d, 1) * 0.05)) break; free = d; }
      /* Fühler links und rechts: nähert sich ein Hindernis, rückt die Kamera schon vorher sanft heran statt auf einmal */ let soft = free; if (!this.fresh && free > 0.3) for (const t of [-0.16, 0.16]) { const X = D.x * Math.cos(t) + D.z * Math.sin(t), Z = D.z * Math.cos(t) - D.x * Math.sin(t); let e = 0.12; for (; e < free; e += 0.1) if (S.solid(P.x - X * e, P.y - D.y * e, P.z - Z * e, 0.05 + Math.min(e, 1) * 0.08)) break; soft = Math.min(soft, Math.max(e - 0.1, free * 0.55, 0.3)); }
      this.d = this.fresh ? free : damp(Math.min(this.d, free < this.d ? Math.max(free, this.d - dt * 9) : this.d), soft, soft < this.d ? 7 : 2.6, dt); const put = () => { const x = P.x - D.x * this.d, z = P.z - D.z * this.d, g = S.terrain(x, z); this.cam.position.set(x, Math.max(P.y - D.y * this.d, (S.shore(x, z) >= 0 ? S.level(x, z) : g) + 0.09), z); }; put(); while (this.d > 0.05 && S.solid(this.cam.position.x, this.cam.position.y, this.cam.position.z, 0.045)) { this.d = Math.max(0.03, this.d - 0.05); put(); } { const C = this.cam.position, [u, w] = S.room ? [0, 0] : S.berth(C.x, C.y, C.z, 0.15), q = this.fresh ? 1 : 1 - Math.exp(-14 * dt); this.bx += (u - this.bx) * q; this.bz += (w - this.bz) * q; if ((this.bx || this.bz) && !S.solid(C.x + this.bx, C.y, C.z + this.bz, 0.045)) { C.x += this.bx; C.z += this.bz; } } fov = (land ? 56 : 72) + (this.col.room ? 6 : 0) + 7 * smooth(2.5, 6, c.v);
    }
    this.fov = this.fresh ? fov : damp(this.fov, fov, 6, dt); if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } this.fresh = false;
    this.cam.lookAt(this.cam.position.x + this.dir.x, this.cam.position.y + this.dir.y, this.cam.position.z + this.dir.z);
  }
  /** Katze ausblenden, wenn die Kamera im Engen zu nah kommt */
  get tooClose() { return !this.fp && this.d < 0.3; }
}
