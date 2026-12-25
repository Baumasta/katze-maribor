import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapPi } from './util';
import { Collision } from './collision';
import { Cat } from './cat/cat';
/** Verfolgerkamera mit Hindernisprüfung und Katzenaugen-Sicht */
export class CamRig {
  yaw = 0; pitch = -0.16; fp = false; private d = 1.3; private quiet = 9; private down = 0; private ly = 0; private pv = new THREE.Vector3(); private ep = new THREE.Vector3(); private fresh = true; private fov = 60; private dir = new THREE.Vector3();
  constructor(private cam: THREE.PerspectiveCamera, private col: Collision, private cat: Cat) { this.reset(); }
  reset() { this.yaw = this.cat.yaw; this.pitch = this.fp ? -0.3 : -0.04; this.fresh = true; this.quiet = 9; }
  toggle() { this.fp = !this.fp; this.pitch = this.fp ? -0.3 : -0.16; this.yaw = this.fp ? this.cat.yaw : this.yaw; this.fresh = true; this.cat.rig.setFirstPerson(this.fp); }
  look(dx: number, dy: number) { if (!dx && !dy) return; this.yaw = wrapPi(this.yaw - dx); this.pitch = clamp(this.pitch - dy, this.fp ? -1.2 : -1.25, this.fp ? 1.1 : 0.55); this.quiet = 0; }
  update(dt: number) {
    const c = this.cat, land = this.cam.aspect > 1; this.quiet += dt;
    { const dy = c.vis - this.ly; this.ly = c.vis; this.down = damp(this.down, c.mode === 'ground' && !c.onTree && !c.onLimb && dt > 0 && c.v > 0.2 ? clamp((-dy / dt / c.v - 0.15) * 0.9, 0, 0.42) : 0, 3, dt); } // treppab steiler hinunterschauen
    // nach kurzer Pause sanft hinter die Katze schwenken
    if (this.quiet > 0.9 && c.steer && c.v > 0.15) { const df = wrapPi(c.yaw - this.yaw), k = (this.fp ? 2.6 : 1.7) * smooth(0.9, 2, this.quiet) * smooth(0, 1.2, c.v) * (this.fp ? 1 : 1 - smooth(2.0, 2.9, Math.abs(df))); this.yaw = wrapPi(this.yaw + df * (1 - Math.exp(-k * dt))); this.pitch = damp(this.pitch, this.fp ? -0.3 : -0.16 - this.down, this.down > 0.1 ? 1.8 : 0.7, dt); }
    const cp = Math.cos(this.pitch); this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); let fov: number;
    if (this.fp) {
      const e = c.rig.eye, s = Math.sin(c.yaw), q = Math.cos(c.yaw), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); // Kopfposition samt Wippen, seitlich gedämpft
      const f = Math.min(e.z, 0.2) - 0.13, X = c.x + s * f + q * e.x * 0.5 + sy * 0.02, Z = c.z + q * f - s * e.x * 0.5 + cy * 0.02, Y = c.vis + clamp(e.y, 0.13, 0.4) - 0.02; if (this.fresh || c.onTree) c.onTree ? c.rig.group.localToWorld(this.ep.copy(e)) : this.ep.set(X, Y, Z); else { this.ep.x = X; this.ep.z = Z; this.ep.y = damp(this.ep.y, Y, 26, dt); }
      this.cam.position.copy(this.ep); fov = land ? 90 : 100;
    } else {
      const lift = land ? 0.27 : 0.3; if (this.fresh) this.pv.set(c.x, c.vis + lift, c.z); else { this.pv.x = damp(this.pv.x, c.x, 22, dt); this.pv.z = damp(this.pv.z, c.z, 22, dt); this.pv.y = damp(this.pv.y, c.vis + lift, c.mode === 'air' ? 7 + Math.abs(c.vy) * 1.6 : 10, dt); }
      const want = (this.col.room ? lerp(1, 1.35, smooth(1, 5.5, c.v)) : lerp(1.15, 1.75, smooth(1, 5.5, c.v))) * (land ? 1 : 1.2) * (1 + 0.45 * smooth(1.5, 5, c.height)), st = 0.05; let free = 0.12; const P = this.pv, D = this.dir;
      for (let d = 0.12; d <= want + 0.001; d += st) { if (this.col.solid(P.x - D.x * d, P.y - D.y * d, P.z - D.z * d, 0.035 + Math.min(d, 1) * 0.05)) break; free = d; }
      this.d = this.fresh ? free : free < this.d ? free : damp(this.d, free, 3.2, dt); this.cam.position.set(P.x - D.x * this.d, Math.max(P.y - D.y * this.d, this.col.terrain(P.x - D.x * this.d, P.z - D.z * this.d) + (this.col.shore(P.x - D.x * this.d, P.z - D.z * this.d) >= 0 ? this.col.level(P.x - D.x * this.d, P.z - D.z * this.d) - this.col.terrain(P.x - D.x * this.d, P.z - D.z * this.d) : 0) + 0.09), P.z - D.z * this.d); fov = (land ? 56 : 72) + (this.col.room ? 6 : 0) + 7 * smooth(2.5, 6, c.v);
    }
    this.fov = this.fresh ? fov : damp(this.fov, fov, 6, dt); if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } this.fresh = false;
    this.cam.lookAt(this.cam.position.x + this.dir.x, this.cam.position.y + this.dir.y, this.cam.position.z + this.dir.z);
  }
  /** Katze ausblenden, wenn die Kamera im Engen zu nah kommt */
  get tooClose() { return !this.fp && this.d < 0.3; }
}
