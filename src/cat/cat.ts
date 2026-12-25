import { clamp, damp, lerp, smooth, wrapPi } from '../util';
import { Collision } from '../collision';
import { CatRig, RigIn } from './rig';
export interface Move { x: number; y: number; jump: boolean; sneak: boolean }
export const START = { x: 7.7, z: -13.2, yaw: 2.25 };
/** Begehbares Gebiet (Kartenausschnitt mit Rand; im Süden und Osten wie Etappe 1) */
export const AREA = { x0: -365, x1: 314, z0: -583, z1: 283, sw: { x1: -240, z1: 340 } }; // sw: Zipfel mit dem Spielplatz im Südwesten
const GRAV = 9.81, STEP = 0.24;
/** Bewegung, Sprung und Kollision der Katze (Darstellung: CatRig) */
export class Cat {
  x = 0; y = 0; z = 0; yaw = 0; v = 0; vy = 0; vis = 0; mode: RigIn['mode'] = 'ground'; t = 0; idle = 0; sit = 0; yawRate = 0; airV = 0; atEdge = false; jumpQ = 0; steer = false; stat = { target: 0 };
  constructor(private col: Collision, public rig: CatRig) { this.reset(); }
  reset() { Object.assign(this, { x: START.x, z: START.z, yaw: START.yaw, v: 0, vy: 0, mode: 'ground', t: 0, idle: 0, sit: 0, yawRate: 0 }); this.y = this.vis = this.col.support(this.x, this.z, 0.5); this.rig.reset(this.input(0, 0, 0)); }
  private input(sneak: number, ly: number, lp: number): RigIn { return { x: this.x, y: this.vis, z: this.z, yaw: this.yaw, v: this.v, vy: this.vy, yawRate: this.yawRate, mode: this.mode, modeT: clamp(this.mode === 'land' ? this.t / 0.22 : this.t), sneak, sit: this.sit, lookYaw: ly, lookPitch: lp }; }
  private sn = 0;
  /** Absprung berechnen: Kante bis 1,5 m vor der Katze suchen und genau dorthin springen */
  private launch(wish: number) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); this.mode = 'air'; this.t = 0; let h = -1, d = 0; for (d = 0.16; d < 1.75; d += 0.05) { h = this.col.ledge(this.x + fx * d, this.z + fz * d, this.y + STEP, this.y + 1.56); if (h > 0) break; }
    if (h > 0 && wish > 0.3 && this.col.thin(this.x + fx * d, this.z + fz * d, h) && this.col.support(this.x + fx * (d + 0.55), this.z + fz * (d + 0.55), h, 0.05) < h - 0.3) { // dünner Zaun im Lauf: darüber hinweg
      const H = h - this.y, up = Math.sqrt(2 * GRAV * (H + 0.3)); this.vy = up; this.airV = Math.max(1.35, (d + 0.6) / ((2 * up) / GRAV)); this.stat.target = 0; return; }
    if (h > 0) { const H = h - this.y; this.vy = Math.sqrt(2 * GRAV * (H + 0.17)); const T = (this.vy + Math.sqrt(this.vy * this.vy - 2 * GRAV * H)) / GRAV; let in_ = 0.2; if (this.col.ledge(this.x + fx * (d + 0.2), this.z + fz * (d + 0.2), h - 0.02, h + 0.02) < 0) in_ = this.col.thin(this.x + fx * d, this.z + fz * d, h) ? 0.04 : 0.12; this.airV = (d + in_) / T; this.stat.target = h; } else { this.vy = lerp(3.0, 3.5, smooth(1, 5, this.v)); this.airV = Math.max(this.v, wish > 0.1 ? 1.1 : 0.0); this.stat.target = 0; }
  }
  update(dt: number, m: Move, camYaw: number, look: { yaw: number; pitch: number }, fp: boolean) {
    const C = this.col, mag = clamp(Math.hypot(m.x, m.y)), onG = this.mode !== 'air'; this.t += dt; if (m.jump) this.jumpQ = 0.18; else this.jumpQ -= dt;
    // Zieltempo aus dem Ausschlag: Gehen, Trab, Galopp
    let want = mag < 0.08 ? 0 : mag < 0.5 ? lerp(0.25, 1.0, (mag - 0.08) / 0.42) : mag < 0.82 ? lerp(1.0, 2.6, (mag - 0.5) / 0.32) : lerp(2.6, 6.2, (mag - 0.82) / 0.18); this.sn = damp(this.sn, m.sneak ? 1 : 0, 7, dt); if (m.sneak) want = Math.min(want, 0.42);
    let dy = 0; if (mag > 0.08) { const c = Math.cos(camYaw), s = Math.sin(camYaw), wx = s * m.y - c * m.x, wz = c * m.y + s * m.x; dy = wrapPi(Math.atan2(wx, wz) - this.yaw); } else if (fp && Math.abs(wrapPi(camYaw - this.yaw)) > 0.7 && onG) dy = wrapPi(camYaw - this.yaw);
    this.steer = mag > 0.08; const maxR = lerp(6.5, 3.6, smooth(0.8, 4.5, this.v)) * (onG ? 1 : 0.35), rate = clamp(dy * 7, -maxR, maxR); this.yawRate = damp(this.yawRate, rate, 14, dt); if (Math.abs(dy) < 0.004 && mag < 0.08) this.yawRate = damp(this.yawRate, 0, 20, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
    want *= lerp(1, 0.25, smooth(0.5, 2.2, Math.abs(dy)));
    if (this.mode === 'ground' || this.mode === 'land') { if (this.jumpQ > 0 && (this.mode === 'ground' || this.t > 0.1)) { this.mode = 'crouch'; this.t = 0; this.jumpQ = 0; } if (this.mode === 'land' && this.t > 0.22) this.mode = 'ground'; }
    if (this.mode === 'crouch') { want *= 0.8; if (this.t > (this.v > 2 ? 0.07 : 0.15)) this.launch(mag); }
    if (this.mode !== 'air') this.v = this.v < want ? Math.min(want, this.v + dt * lerp(3.2, 6.5, smooth(0.5, 2, want))) : Math.max(want, this.v - dt * (this.v > 2 ? 9 : 5)); else this.v = this.airV;
    // ---- Vorwärts, in kleinen Schritten gegen Durchtunneln ----
    const dist = this.v * dt, n = Math.max(1, Math.ceil(dist / 0.06)), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), x0 = this.x, z0 = this.z, p = { x: 0, z: 0 }, st = this.mode === 'air' ? 0.05 : STEP;
    for (let i = 0; i < n; i++) {
      this.x += (fx * dist) / n; this.z += (fz * dist) / n;
      for (const [o, r] of [[0.17, 0.085], [0, 0.1], [-0.15, 0.085]]) { p.x = this.x + fx * o; p.z = this.z + fz * o; const ax = p.x, az = p.z; if (C.push(p, r, this.y, st)) { this.x += p.x - ax; this.z += p.z - az; } }
    }
    // sanfte Grenze am Kartenrand
    const px = this.x - x0, pz = this.z - z0, soft = (o: number, d: number) => (d > 0 ? 0 : d) + (d > 0 ? d * (1 - smooth(-7, 0, o)) : 0), X1 = z0 > AREA.z1 + 0.01 ? AREA.sw.x1 : AREA.x1, Z1 = x0 < AREA.sw.x1 ? AREA.sw.z1 : AREA.z1, oe = this.x - X1, ow = AREA.x0 - this.x, os = this.z - Z1, on = AREA.z0 - this.z; this.atEdge = Math.max(oe, ow, os, on) > -4;
    this.x = clamp(x0 + (px > 0 ? soft(oe, px) : -soft(ow, -px)), AREA.x0, X1); this.z = clamp(z0 + (pz > 0 ? soft(os, pz) : -soft(on, -pz)), AREA.z0, Z1);
    const real = Math.hypot(this.x - x0, this.z - z0) / Math.max(dt, 1e-4); if (this.mode !== 'air' && real < this.v * 0.8) this.v = Math.max(real, Math.min(this.v, 0.12));
    // ---- Höhe ----
    if (this.mode === 'air') {
      this.y += this.vy * dt - 0.5 * GRAV * dt * dt; this.vy -= GRAV * dt; const s = C.support(this.x, this.z, this.y + (this.vy < 0 ? 0.07 : 0.0) - this.vy * dt * 0, 0.06);
      if (this.vy <= 0 && this.y <= s) { this.y = s; this.mode = 'land'; this.t = 0; this.v = Math.min(this.v, this.stat.target ? 0.9 : 9); this.vy = 0; } this.vis = this.y;
    } else { const s = C.support(this.x, this.z, this.y + STEP, 0.06); if (s < this.y - 0.2) { this.mode = 'air'; this.t = 0; this.vy = 0; this.airV = Math.max(this.v, 0.7); this.stat.target = 0; } else { this.y = s; this.vis = damp(this.vis, s, 13, dt); if (Math.abs(this.vis - s) > 0.25) this.vis = s; } }
    // ---- Pause -> Sitzen ----
    this.idle = mag > 0.08 || this.mode !== 'ground' || m.sneak || Math.abs(dy) > 0.5 ? 0 : this.idle + dt; this.sit = this.idle > 3.2 ? 1 : 0; if (this.sit === 0 && this.idle === 0) this.sit = 0;
    const turnLook = clamp(this.yawRate * 0.22, -0.7, 0.7), idleLook = this.idle > 0.6 ? Math.sin(this.idle * 0.7) * Math.sin(this.idle * 0.31 + 1) * 0.75 : 0;
    this.rig.update(this.input(this.sn, fp ? clamp(wrapPi(look.yaw - this.yaw), -0.9, 0.9) : turnLook + idleLook, fp ? look.pitch * 0.5 : idleLook * 0.12), dt);
  }
}
