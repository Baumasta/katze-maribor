import { clamp, damp, lerp, smooth, wrapPi } from '../util';
import { Collision, CURB, Trunk, trunkR } from '../collision';
import { CatRig, RigIn } from './rig';
import { catUniforms } from './model';
import { Actor, ActName } from './acts';
import { LEVEL, ripple, type Spray } from '../world/water';
export interface Move { x: number; y: number; jump: boolean; sneak: boolean; climb?: boolean }
export const START = { x: 7.7, z: -13.2, yaw: 2.25 };
import base from '../data/base.json';
/** Strömung der Drau in m/s (geschätzt, spielfreundlich langsam) */
const FLOW = 0.3;
/** Begehbares Gebiet: der ganze Kartenausschnitt mit etwas Rand */
export const AREA = { x0: base.box[0] + 5, x1: base.box[2] - 5, z0: base.box[1] + 5, z1: base.box[3] - 5 };
const GRAV = 9.81, STEP = 0.24, FLOAT = -0.19; // FLOAT: Höhe der Pfoten beim Schwimmen, Rücken knapp am Wasserspiegel
/** Bewegung, Sprung und Kollision der Katze (Darstellung: CatRig) */
export class Cat {
  x = 0; y = 0; z = 0; yaw = 0; v = 0; vy = 0; vis = 0; mode: RigIn['mode'] = 'ground'; onTree: { t: Trunk; a: number; h: number; back: boolean; grip: number; air: number } | null = null; /** kletterbarer Stamm in Reichweite */ near: Trunk | null = null; private goal: { t: Trunk; time: number } | null = null; t = 0; idle = 0; sit = 0; yawRate = 0; airV = 0; atEdge = false; jumpQ = 0; steer = false; stat = { target: 0 }; swim = 0; wet = 0; shake = 0; inWater = false; spray?: Spray; private dry = 0; private wave = 0; private due = false;
  constructor(private col: Collision, public rig: CatRig) { this.reset(); }
  reset() { this.place(START.x, START.z, START.yaw); }
  /** an eine Stelle setzen (Start, Schnellreise) */
  place(x: number, z: number, yaw: number, y?: number) { Object.assign(this, { x, z, yaw, v: 0, vy: 0, mode: 'ground', t: 0, idle: 0, sit: 0, yawRate: 0, swim: 0, wet: 0, shake: 0, due: false, inWater: false, onTree: null, near: null, goal: null, nest: null, align: null, zoom: 0, pouncing: false, prey: null, held: false }); this.actor.start(null); this.y = this.vis = this.col.support(this.x, this.z, y ?? this.col.terrain(this.x, this.z) + 0.5); this.rig.reset(this.input(0, 0, 0)); }
  /** Standhöhe; im tiefen Teich trägt das Wasser */
  private floor(yMax: number) { this.level = this.col.level(this.x, this.z); const s = this.col.support(this.x, this.z, yMax, 0.06), f = this.level + FLOAT; return s < f && this.col.shore(this.x, this.z) >= 0 ? f : s; }
  /** Grundhöhe des Wassers unter der Katze */
  private level = 0;
  private input(sneak: number, ly: number, lp: number): RigIn { const o = this.onTree; if (o) return { swim: 0, shake: 0, x: o.a * trunkR(o.t, 1), y: 0, z: o.h, yaw: 0, v: this.v, vy: 1.5, yawRate: 0, mode: o.air > 0 ? 'air' : 'ground', modeT: 1, sneak: 0, sit: 0, lookYaw: ly, lookPitch: lp, climb: o }; return { swim: this.swim, shake: this.shake > 0 ? smooth(0, 0.18, this.shake) * smooth(1.25, 1.05, this.shake) : 0, x: this.x, y: this.vis + this.swim * Math.sin(this.wave * 2.6) * 0.005, z: this.z, yaw: this.yaw, v: this.v, vy: this.vy, yawRate: this.yawRate, mode: this.mode, modeT: clamp(this.mode === 'land' ? this.t / 0.22 : this.t), sneak, sit: this.sit, lookYaw: ly, lookPitch: lp, pose: this.pose }; }
  private pose: RigIn['pose'] = null; readonly actor = new Actor(); /** Ziel der Lauerstellung (Beute), Sprung geht genau dorthin */ prey: { x: number; z: number; y: number } | null = null; /** Sprung auf Beute läuft */ pouncing = false; /** Übermut (Katzenminze), Restzeit in s */ zoom = 0; /** fest an einem Platz (Karton) */ nest: { x: number; z: number; y: number } | null = null;
  /** weich an diese Stelle rücken, solange die Haltung dauert */ align: { x: number; z: number; yaw: number } | null = null; /** schnurrt (gestreichelt) */ purr = false;
  /** gezielter Satz an eine Stelle */
  leap(x: number, z: number, y: number) { const d = Math.hypot(x - this.x, z - this.z); this.actor.start(null); this.yaw = Math.atan2(x - this.x, z - this.z); this.vy = 2.6; const T = (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 - 2 * GRAV * (y - this.y)))) / GRAV; this.airV = this.v = d / T; this.mode = 'air'; this.t = 0; this.stat.target = 1; this.y += 0.01; }
  /** rutscht auf einem Geländer: Höhe gibt der Trick vor */ held = false;
  /** Absprung für Tricks: Steigtempo und Tempo nach vorne (negativ = rückwärts) */
  hop(up: number, v: number) { this.mode = 'air'; this.t = 0; this.vy = up; this.airV = this.v = v; this.stat.target = 0; this.y += 0.01; this.align = null; }
  /** um (dx, dz) versetzen, samt Pfoten, ohne durch Hindernisse zu gehen */
  shift(dx: number, dz: number) { const p = { x: this.x + dx, z: this.z + dz }; this.col.push(p, 0.12, this.y, 0.1); if (Math.abs(this.col.support(p.x, p.z, this.y + STEP, 0.06) - this.y) > STEP || this.col.shore(p.x, p.z) >= 0) return false; const ex = p.x - this.x, ez = p.z - this.z; this.x = p.x; this.z = p.z; for (const l of this.rig.legs) for (const q of [l.pos, l.from]) { q.x += ex; q.z += ez; } return Math.hypot(ex, ez) > Math.hypot(dx, dz) * 0.4; }
  /** Haltung beginnen; unterbricht sich bei Bewegung selbst */
  act(k: ActName | null) { if (k && (this.mode !== 'ground' || this.onTree || this.swim > 0.2)) return false; this.actor.start(k); this.align = null; if (k) this.idle = 0; return true; }
  private sn = 0; get sneaking() { return this.sn > 0.5; }
  /** Absprung berechnen: Kante bis 1,5 m vor der Katze suchen und genau dorthin springen */
  private launch(wish: number) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); this.mode = 'air'; this.t = 0; let h = -1, d = 0; for (d = 0.16; d < 1.75; d += 0.05) { h = this.col.ledge(this.x + fx * d, this.z + fz * d, this.y + STEP, this.y + 1.56); if (h > 0) break; }
    if (h > 0 && wish > 0.3 && this.col.thin(this.x + fx * d, this.z + fz * d, h) && this.col.support(this.x + fx * (d + 0.55), this.z + fz * (d + 0.55), h, 0.05) < h - 0.3) { // dünner Zaun im Lauf: darüber hinweg
      const H = h - this.y, up = Math.sqrt(2 * GRAV * (H + 0.3)); this.vy = up; this.airV = Math.max(1.35, (d + 0.6) / ((2 * up) / GRAV)); this.stat.target = 0; return; }
    if (h > 0) { const H = h - this.y; this.vy = Math.sqrt(2 * GRAV * (H + 0.17)); const T = (this.vy + Math.sqrt(this.vy * this.vy - 2 * GRAV * H)) / GRAV; let in_ = 0.2; if (this.col.ledge(this.x + fx * (d + 0.2), this.z + fz * (d + 0.2), h - 0.02, h + 0.02) < 0) in_ = this.col.thin(this.x + fx * d, this.z + fz * d, h) ? 0.04 : 0.12; this.airV = (d + in_) / T; this.stat.target = h; } else { this.vy = lerp(3.0, 3.5, smooth(1, 5, this.v)); this.airV = Math.max(this.v, wish > 0.1 ? 1.1 : 0.0); this.stat.target = 0; }
  }
  update(dt: number, m: Move, camYaw: number, look: { yaw: number; pitch: number }, fp: boolean) {
    const A = this.actor; if (A.k) { if (A.lock) m = { ...m, x: 0, y: 0, jump: false, climb: false }; else if (A.free) m = { ...m, jump: false, climb: false }; else if (Math.hypot(m.x, m.y) > (A.t < 0.4 ? 0.6 : 0.2) || m.jump || m.climb || this.mode !== 'ground' || this.swim > 0.3) { A.start(null); if (this.nest) { this.nest = null; if (Math.hypot(m.x, m.y) > 0.1) this.yaw = wrapPi(camYaw - Math.atan2(m.x, m.y)); this.mode = 'air'; this.t = 0; this.vy = 2.5; this.airV = this.v = 1.45; this.stat.target = 0; this.y += 0.01; m = { ...m, jump: false }; } } }
    if (this.zoom > 0) this.zoom -= dt; const hunt = this.prey && m.sneak && this.v < 0.12 && Math.hypot(m.x, m.y) < 0.15 && this.mode === 'ground' && !this.onTree; if (hunt && (!A.k || A.k === 'lurk')) A.start('lurk'); else if (A.k === 'lurk') A.start(null);
    if (!A.k) this.align = null; if (this.align) { const a = this.align, e = 1 - Math.exp(-9 * dt); this.x += (a.x - this.x) * e; this.z += (a.z - this.z) * e; this.yaw = wrapPi(this.yaw + wrapPi(a.yaw - this.yaw) * e); this.v = 0; }
    this.pose = A.update(dt);
    if (this.onTree) { this.onTrunk(dt, m, look, fp); return; } this.near = this.mode === 'crouch' || this.swim > 0.2 || this.y > this.col.terrain(this.x, this.z) + 0.6 ? null : this.reach(); if (m.climb && this.near) this.goal = { t: this.near, time: 0 };
    if (this.goal) { const g = this.goal, dx = g.t.x - this.x, dz = g.t.z - this.z, d = Math.hypot(dx, dz) - trunkR(g.t, 0.4), a = Math.atan2(dx, dz); g.time += dt; if (g.time > 1.6 || m.jump) this.goal = null; else { m = { ...m, jump: false, x: 0, y: d > 0.7 ? 0.82 : 0.6 }; camYaw = a; if (d < 0.42 && Math.abs(wrapPi(a - this.yaw)) < 0.6) { this.goal = null; this.mount(g.t); return; } } }
    const C = this.col, lv = (this.level = C.level(this.x, this.z)), d0 = this.y > lv + 0.06 ? -1 : C.shore(this.x, this.z), bed = d0 >= 0 ? C.ground(this.x, this.z) - lv : 1, deep = d0 >= 0 ? smooth(-0.03, FLOAT, bed) : 0; this.wave += dt; this.swim = damp(this.swim, d0 >= 0 && bed < FLOAT + 0.05 ? 1 : 0, 9, dt); if (deep > 0.35) m = { ...m, jump: false, sneak: false }; const mag = clamp(Math.hypot(m.x, m.y)), onG = this.mode !== 'air'; this.t += dt; if (m.jump) this.jumpQ = 0.18; else this.jumpQ -= dt;
    // Zieltempo aus dem Ausschlag: Gehen, Trab, Galopp
    let want = mag < 0.08 ? 0 : mag < 0.5 ? lerp(0.25, 1.0, (mag - 0.08) / 0.42) : mag < 0.82 ? lerp(1.0, 2.6, (mag - 0.5) / 0.32) : lerp(2.6, 6.2, (mag - 0.82) / 0.18); this.sn = damp(this.sn, m.sneak ? 1 : 0, 7, dt); if (m.sneak) want = Math.min(want, 0.42);
    want = Math.min(want, lerp(6.2, 0.95, Math.min(1, deep * 1.6))) * (this.shake > 0 ? 0.15 : 1) * (this.zoom > 0 ? 1.3 : 1);
    let dy = 0; if (mag > 0.08) { const c = Math.cos(camYaw), s = Math.sin(camYaw), wx = s * m.y - c * m.x, wz = c * m.y + s * m.x; dy = wrapPi(Math.atan2(wx, wz) - this.yaw); } else if (fp && Math.abs(wrapPi(camYaw - this.yaw)) > 0.7 && onG) dy = wrapPi(camYaw - this.yaw);
    this.steer = mag > 0.08; const maxR = lerp(6.5, 3.6, smooth(0.8, 4.5, this.v)) * (onG ? 1 : 0.35), rate = clamp(dy * 7, -maxR, maxR); this.yawRate = damp(this.yawRate, rate, 14, dt); if (Math.abs(dy) < 0.004 && mag < 0.08) this.yawRate = damp(this.yawRate, 0, 20, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
    want *= lerp(1, 0.25, smooth(0.5, 2.2, Math.abs(dy)));
    if (this.mode === 'ground' || this.mode === 'land') { if (this.jumpQ > 0 && (this.mode === 'ground' || this.t > 0.1)) { this.mode = 'crouch'; this.t = 0; this.jumpQ = 0; } if (this.mode === 'land' && this.t > 0.22) this.mode = 'ground'; }
    if (this.mode === 'crouch') { want *= 0.8; if (this.t > (this.v > 2 ? 0.07 : 0.15)) { this.launch(mag); this.pouncing = false; const p = this.prey, d = p ? Math.hypot(p.x - this.x, p.z - this.z) : 9; if (p && d < 2.6 && d > 0.15 && Math.abs(p.y - this.y) < 0.4 && Math.abs(wrapPi(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw)) < 0.9) { this.yaw = Math.atan2(p.x - this.x, p.z - this.z); this.vy = lerp(1.7, 2.6, smooth(0.4, 2.2, d)); this.airV = Math.max(0.25, d - 0.17) / ((2 * this.vy) / GRAV); this.stat.target = 0; this.pouncing = true; } } }
    if (this.mode !== 'air') this.v = this.v < want ? Math.min(want, this.v + dt * lerp(3.2, 6.5, smooth(0.5, 2, want))) : Math.max(want, this.v - dt * (this.v > 2 ? 9 : 5)); else this.v = this.airV;
    // ---- Vorwärts, in kleinen Schritten gegen Durchtunneln ----
    let x0 = this.x, z0 = this.z; const dist = this.v * dt, n = Math.max(1, Math.ceil(dist / 0.06)), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), p = { x: 0, z: 0 }, st = this.mode === 'air' ? 0.05 : STEP;
    for (let i = 0; i < n; i++) {
      this.x += (fx * dist) / n; this.z += (fz * dist) / n;
      for (const [o, r] of [[0.17, 0.085], [0, 0.1], [-0.15, 0.085]]) { p.x = this.x + fx * o; p.z = this.z + fz * o; const ax = p.x, az = p.z; if (C.push(p, r, this.y, st)) { this.x += p.x - ax; this.z += p.z - az; } }
    }
    // Drau: langsame Strömung nach Osten, in der Flussmitte zieht es sanft zum Ufer zurück
    if (d0 > 1 && lv < -5 && this.swim > 0.3) { const e = 3, gx = C.shore(this.x + e, this.z) - C.shore(this.x - e, this.z), gz = C.shore(this.x, this.z + e) - C.shore(this.x, this.z - e), l = Math.hypot(gx, gz) || 1, k = smooth(34, 44, d0), mx = this.x - x0, mz = this.z - z0, out = Math.max(0, (mx * gx + mz * gz) / l), bx = this.x, bz = this.z; this.x += FLOW * smooth(1.5, 12, d0) * dt - (gx / l) * k * (out + 0.35 * dt); this.z -= (gz / l) * k * (out + 0.35 * dt); p.x = this.x; p.z = this.z; if (C.push(p, 0.12, this.y, STEP)) { this.x = p.x; this.z = p.z; } x0 += this.x - bx; z0 += this.z - bz; /* Abdrift zählt nicht zum eigenen Tempo */ }
    // sanfte Grenze am Kartenrand
    const px = this.x - x0, pz = this.z - z0, soft = (o: number, d: number) => (d > 0 ? 0 : d) + (d > 0 ? d * (1 - smooth(-7, 0, o)) : 0), B = C.room ? { x0: C.room.x0 - 9, x1: C.room.x1 + 9, z0: C.room.z0 - 9, z1: C.room.z1 + 9 } : AREA, X1 = B.x1, Z1 = B.z1, oe = this.x - X1, ow = B.x0 - this.x, os = this.z - Z1, on = B.z0 - this.z; this.atEdge = Math.max(oe, ow, os, on) > -4;
    this.x = clamp(x0 + (px > 0 ? soft(oe, px) : -soft(ow, -px)), B.x0, X1); this.z = clamp(z0 + (pz > 0 ? soft(os, pz) : -soft(on, -pz)), B.z0, Z1);
    const real = Math.hypot(this.x - x0, this.z - z0) / Math.max(dt, 1e-4); if (this.mode !== 'air' && real < this.v * 0.8) this.v = Math.max(real, Math.min(this.v, 0.12));
    // ---- Höhe ----
    if (this.mode === 'air') {
      this.y += this.vy * dt - 0.5 * GRAV * dt * dt; this.vy -= GRAV * dt; if (C.shore(this.x, this.z) < 0) this.y = Math.max(this.y, C.ground(this.x, this.z) - (this.vy > 0 ? 0 : 0.03)); const s = this.floor(this.y + (this.vy < 0 ? 0.07 : 0.0));
      if (this.vy <= 0 && this.y <= s) { if (s <= this.level + 0.02 && C.shore(this.x, this.z) >= 0) { const k = Math.min(1, -this.vy / 4); this.spray?.burst(this.x, this.level + LEVEL, this.z, 14 + k * 50, 1.1, 1 + k * 2); ripple(this.x, this.z, 1 + k); if (s <= this.level + FLOAT + 1e-4) this.swim = 0.6; } this.y = s; this.mode = 'land'; this.t = 0; this.v = Math.min(this.v, this.stat.target ? 0.9 : 9); this.vy = 0; } this.vis = this.y;
    } else if (this.held) this.vis = this.y; else { const s = this.floor(this.y + STEP); if (s < this.y - 0.2) { this.mode = 'air'; this.t = 0; this.vy = 0; this.airV = Math.max(this.v, 0.7); this.stat.target = 0; } else { this.y = s; this.vis = damp(this.vis, s, 13, dt); if (Math.abs(this.vis - s) > 0.25) this.vis = s; } }
    this.water(dt, d0);
    // ---- Pause -> Sitzen ----
    this.idle = mag > 0.08 || d0 >= 0 || this.shake > 0 || this.mode !== 'ground' || m.sneak || A.k || Math.abs(dy) > 0.5 ? 0 : this.idle + dt; this.sit = this.idle > 3.2 ? 1 : 0; if (this.sit === 0 && this.idle === 0) this.sit = 0;
    const turnLook = clamp(this.yawRate * 0.22, -0.7, 0.7), idleLook = this.idle > 0.6 ? Math.sin(this.idle * 0.7) * Math.sin(this.idle * 0.31 + 1) * 0.75 : 0;
    this.rig.update(this.input(this.sn, fp ? clamp(wrapPi(look.yaw - this.yaw), -0.9, 0.9) : turnLook + idleLook, fp ? look.pitch * 0.5 : idleLook * 0.12), dt);
  }
  /** Kielspur, Nässe und Schütteln nach dem Bad */
  private water(dt: number, d0: number) {
    const now = d0 >= 0, sx = Math.sin(this.yaw), cz = Math.cos(this.yaw); this.inWater = now;
    if (now) { this.dry = 0; if (this.swim > 0.4) { this.wet = Math.min(1, this.wet + dt * 1.6); this.due = true; } const n = this.v > 0.12 ? 0.17 / (0.5 + this.v) : 0.75; if ((this.tick -= dt) < 0) { this.tick = n; const s = Math.sin(this.wave * 9) > 0 ? 1 : -1, f = this.swim > 0.4 ? 0.2 : 0.12; ripple(this.x + sx * f + cz * 0.045 * s, this.z + cz * f - sx * 0.045 * s, 0.32 + Math.min(0.75, this.v * 0.75)); if (this.v > 0.8 && this.swim < 0.4) this.spray?.burst(this.x + sx * 0.1, this.level + LEVEL, this.z + cz * 0.1, 5, 0.5, 0.9); } }
    else { this.dry += dt; if (this.due && this.dry > 0.55 && this.mode === 'ground') { this.due = false; this.shake = 1.25; } }
    if (this.shake > 0) { if (this.mode === 'crouch' || this.mode === 'air') this.shake = 0; else { this.shake -= dt; this.wet = Math.max(0.55, this.wet - dt * 0.35); if (this.spray && this.shake > 0.2) for (let i = 0; i < 4; i++) { const o = (Math.random() - 0.5) * 0.32, a = Math.random() * 6.283, r = 0.9 + Math.random() * 1.1, X = Math.cos(a) * cz, Z = -Math.cos(a) * sx; this.spray.emit(this.x + sx * o + X * 0.06, this.vis + 0.19, this.z + cz * o + Z * 0.06, X * r, 0.4 + Math.abs(Math.sin(a)) * 1.3, Z * r, 0.45); } } }
    else if (!now) this.wet = Math.max(0, this.wet - dt / 45);
    catUniforms.uWet.value = this.wet;
  }
  private tick = 0;
  /** passender Stamm vor der Katze */
  private reach() { const t = this.col.trunk(this.x, this.z, 1.1); if (!t || t.h < 1.6) return null; const a = Math.atan2(t.x - this.x, t.z - this.z); return Math.abs(wrapPi(a - this.yaw)) < 1.5 ? t : null; }
  /** Satz an den Stamm */
  private mount(t: Trunk) { const from = this.input(0, 0, 0), h = clamp(this.y - (t.y ?? 0) - CURB + 0.5, 0.5, 0.8); this.onTree = { t, a: Math.atan2(this.x - t.x, this.z - t.z), h, back: false, grip: 7, air: 0.3 }; this.v = 0; this.sit = this.idle = 0; this.near = null; this.rig.ease(from, this.input(0, 0, 0), 0.32); }
  private leave(jump: boolean) {
    const o = this.onTree!, from = this.input(0, 0, 0), s = Math.sin(o.a), c = Math.cos(o.a), R = trunkR(o.t, o.h) + (jump ? 0.3 : 0.34); this.x = o.t.x + s * R; this.z = o.t.z + c * R; this.onTree = null; this.t = 0; this.yawRate = 0; this.yaw = wrapPi(jump ? o.a : o.a + Math.PI);
    if (jump) { this.y = this.vis = (o.t.y ?? 0) + o.h + 0.05; this.mode = 'air'; this.vy = 1.7; this.airV = 1.7; this.v = 1.7; this.stat.target = 0; } else { this.y = this.vis = this.col.support(this.x, this.z, this.col.terrain(this.x, this.z) + 0.45, 0.06); this.mode = 'ground'; this.v = 0; } const p = { x: this.x, z: this.z }; this.col.push(p, 0.1, this.y, STEP); this.x = p.x; this.z = p.z; this.rig.ease(from, this.input(0, 0, 0), jump ? 0.3 : 0.4);
  }
  /** am Stamm: Stick vor = hoch, zurück = rückwärts hinunter, seitlich = herum; Springen = abspringen */
  private onTrunk(dt: number, m: Move, look: { yaw: number; pitch: number }, fp: boolean) {
    const o = this.onTree!, top = Math.min(2.05, o.t.h - 0.45); this.t += dt; if (o.air > 0) { o.air -= dt; this.v = 0; } else {
      if (m.jump) { this.leave(true); return; } const up = Math.abs(m.y) > 0.12 ? clamp(m.y * 1.3, -1, 1) : 0, sd = Math.abs(m.x) > 0.35 && Math.abs(m.x) > Math.abs(m.y) ? m.x : 0; if (up <= 0 || o.h >= top - 0.01) o.grip -= dt; let vh = up * (up > 0 ? 0.62 : 0.5); if (o.grip < 0) vh = Math.min(vh, -0.42); // Kraft lässt nach: rutscht rückwärts hinunter
      if (vh > 0 && o.h >= top) vh = 0; const vs = sd * 0.3; this.vh = damp(this.vh, vh, 8, dt); o.h = Math.min(top, o.h + this.vh * dt); o.a += (vs / trunkR(o.t, o.h)) * dt; o.back = this.vh < 0; this.v = Math.hypot(this.vh, vs); this.steer = Math.abs(m.y) > 0.1; if (o.h < 0.34 && this.vh < 0) { this.vh = 0; this.leave(false); return; }
    }
    const R = trunkR(o.t, o.h) + 0.24; this.x = o.t.x + Math.sin(o.a) * R; this.z = o.t.z + Math.cos(o.a) * R; this.vis = this.y = (o.t.y ?? 0) + o.h - 0.02; this.yaw = wrapPi(o.a + Math.PI); this.rig.update(this.input(0, fp ? clamp(wrapPi(look.yaw - this.yaw), -0.9, 0.9) : this.v < 0.05 ? Math.sin(this.t * 0.8) * 0.7 : 0, 0), dt);
  }
  private vh = 0;
}
