import { clamp, damp, lerp, smooth, wrapPi, hyp } from '../util';
import { Collision, CURB, Trunk, trunkR } from '../collision';
import { CatRig, RigIn } from './rig';
import { catUniforms } from './model';
import { Actor, ActName } from './acts';
import { E } from '../world/env';
import { Limb, limbAt, limbIn, limbNear, limbsOf, OnLimb } from '../world/limbs';
import { LEVEL, ripple, type Spray } from '../world/water';
export interface Move { x: number; y: number; jump: boolean; sneak: boolean; climb?: boolean }
export const START = { x: 7.7, z: -13.2, yaw: 2.25 };
import base from '../data/base.json';
/** Strömung der Drau in m/s (geschätzt, spielfreundlich langsam) */
const FLOW = 0.3;
/** Begehbares Gebiet: der ganze Kartenausschnitt mit etwas Rand */
export const AREA = { x0: base.box[0] + 5, x1: base.box[2] - 5, z0: base.box[1] + 5, z1: base.box[3] - 5 };
const GRAV = 9.81, STEP = 0.26, FLOAT = -0.19; // FLOAT: Höhe der Pfoten beim Schwimmen, Rücken knapp am Wasserspiegel
/** Bewegung, Sprung und Kollision der Katze (Darstellung: CatRig) */
export class Cat {
  x = 0; y = 0; z = 0; yaw = 0; v = 0; vy = 0; vis = 0; mode: RigIn['mode'] = 'ground'; onTree: { t: Trunk; a: number; h: number; back: boolean; air: number } | null = null; /** auf einem Ast: Stelle u nach außen, Blick s = 1 nach außen, -1 zum Stamm */ onLimb: { l: Limb; u: number; s: number; at: OnLimb } | null = null; /** Sprungziel eines gezielten Satzes */ private aim: { x: number; z: number; y: number; l?: Limb; u?: number } | null = null; /** Härte der letzten Landung 0..1 */ private hard = 0; /** kletterbarer Stamm in Reichweite */ near: Trunk | null = null; private goal: { t: Trunk; time: number } | null = null; t = 0; idle = 0; sit = 0; yawRate = 0; airV = 0; atEdge = false; jumpQ = 0; steer = false; stat = { target: 0 }; swim = 0; wet = 0; shake = 0; inWater = false; spray?: Spray; private dry = 0; private wave = 0; private due = false;
  constructor(private col: Collision, public rig: CatRig) { this.reset(); }
  reset() { this.place(START.x, START.z, START.yaw); }
  /** an eine Stelle setzen (Start, Schnellreise) */
  /** Regen und Schneefall am Standort (vom Wetter gesetzt) */ sky = [0, 0]; /** Schnee auf dem Rücken 0..1 */ snow = 0; onSnow?: (x: number, y: number, z: number) => void;
  place(x: number, z: number, yaw: number, y?: number) { Object.assign(this, { x, z, yaw, v: 0, vy: 0, mode: 'ground', t: 0, idle: 0, sit: 0, yawRate: 0, swim: 0, wet: 0, shake: 0, due: false, inWater: false, onTree: null, onLimb: null, aim: null, hard: 0, near: null, goal: null, nest: null, align: null, zoom: 0, pouncing: false, prey: null, held: false }); this.actor.start(null); this.y = this.vis = this.col.support(this.x, this.z, y ?? this.col.terrain(this.x, this.z) + 0.5); this.rig.reset(this.input(0, 0, 0)); }
  /** Standhöhe; im tiefen Teich trägt das Wasser */
  private floor(yMax: number) { this.level = this.col.level(this.x, this.z); const s = this.col.support(this.x, this.z, yMax, 0.06), f = this.level + FLOAT; return s < f && this.col.shore(this.x, this.z) >= 0 ? f : s; }
  /** Grundhöhe des Wassers unter der Katze */
  private level = 0;
  /** auf Baum oder Ast */ get aloft() { return !!(this.onTree || this.onLimb); }
  /** Dauer der Landung in s */ private get landT() { return lerp(0.22, 0.75, this.hard); }
  /** Höhe über dem Gelände beim Klettern, sonst 0 */ get height() { return this.onTree || this.onLimb || this.aim ? Math.max(0, this.y - this.col.terrain(this.x, this.z) - CURB) : 0; }
  private input(sneak: number, ly: number, lp: number): RigIn { const o = this.onTree; if (o) return { swim: 0, shake: 0, x: o.a * trunkR(o.t, 1), y: 0, z: o.h, yaw: 0, v: this.v, vy: 1.5, yawRate: 0, mode: o.air > 0 ? 'air' : 'ground', modeT: 1, sneak: 0, sit: 0, lookYaw: ly, lookPitch: lp, climb: o }; return { swim: this.swim, shake: this.shake > 0 ? smooth(0, 0.18, this.shake) * smooth(1.25, 1.05, this.shake) : 0, x: this.x, y: this.vis + this.swim * Math.sin(this.wave * 2.6) * 0.005, z: this.z, yaw: this.yaw, v: this.v, vy: this.vy, yawRate: this.yawRate, mode: this.mode, hard: this.hard, limb: this.onLimb?.l, modeT: clamp(this.mode === 'land' ? this.t / this.landT : this.t), sneak, sit: this.sit, lookYaw: ly, lookPitch: lp, pose: this.pose }; }
  private pose: RigIn['pose'] = null; readonly actor = new Actor(); /** Ziel der Lauerstellung (Beute), Sprung geht genau dorthin */ prey: { x: number; z: number; y: number } | null = null; /** Sprung auf Beute läuft */ pouncing = false; /** Übermut (Katzenminze), Restzeit in s */ zoom = 0; /** fest an einem Platz (Karton) */ nest: { x: number; z: number; y: number } | null = null;
  /** weich an diese Stelle rücken, solange die Haltung dauert */ align: { x: number; z: number; yaw: number } | null = null; /** schnurrt (gestreichelt) */ purr = false;
  /** gezielter Satz an eine Stelle */
  leap(x: number, z: number, y: number) { const d = hyp(x - this.x, z - this.z); this.actor.start(null); this.yaw = Math.atan2(x - this.x, z - this.z); this.vy = 2.6; const T = (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 - 2 * GRAV * (y - this.y)))) / GRAV; this.airV = this.v = d / T; this.mode = 'air'; this.t = 0; this.stat.target = 1; this.y += 0.01; }
  /** rutscht auf einem Geländer: Höhe gibt der Trick vor */ held = false;
  /** Absprung für Tricks: Steigtempo und Tempo nach vorne (negativ = rückwärts) */
  hop(up: number, v: number) { this.mode = 'air'; this.t = 0; this.vy = up; this.airV = this.v = v; this.stat.target = 0; this.y += 0.01; this.align = null; }
  /** um (dx, dz) versetzen, samt Pfoten, ohne durch Hindernisse zu gehen */
  shift(dx: number, dz: number) { const p = { x: this.x + dx, z: this.z + dz }; this.col.push(p, 0.12, this.y, 0.1); if (Math.abs(this.col.support(p.x, p.z, this.y + STEP, 0.06) - this.y) > STEP || this.col.wet(p.x, this.y, p.z) >= 0) return false; const ex = p.x - this.x, ez = p.z - this.z; this.x = p.x; this.z = p.z; for (const l of this.rig.legs) for (const q of [l.pos, l.from]) { q.x += ex; q.z += ez; } return hyp(ex, ez) > hyp(dx, dz) * 0.4; }
  /** Haltung beginnen; unterbricht sich bei Bewegung selbst */
  /** Was die Katze gerade verfolgt (Vogel, Maus, Geräusch), kommt aus `Life.attend` */ watch: { x: number; y: number; z: number } | null = null; private heard = { x: 0, y: 0, z: 0, t: 0 }; private gazeY = 0; private gazeP = 0; private sat = 0;
  /** Geräusch: Ohren zucken hin, in Ruhe schaut die Katze kurz nach */
  /** Blick zu einer Stelle für t Sekunden */ glance(x: number, y: number, z: number, t: number) { if (!this.watch) this.heard = { x, y, z, t }; }
  /** Donner aus Richtung a: kurz ducken, Ohren hin; im Lauf nur die Ohren */ startle(a: number) { this.rig.prick(wrapPi(a - this.yaw)); if (this.mode !== 'ground' || this.aloft || this.nest || this.actor.k || this.swim > 0.2) return; if (this.v < 0.6) { this.act('startle'); this.glance(this.x + Math.sin(a) * 20, this.y + 4, this.z + Math.cos(a) * 20, 4.5); } }
  hear(x: number, z: number) { const d = hyp(x - this.x, z - this.z); if (d < 0.8 || d > 25) return; this.rig.prick(wrapPi(Math.atan2(x - this.x, z - this.z) - this.yaw)); this.heard = { x, y: this.y + 0.3, z, t: 1.6 }; }
  /** Blick auf das Ziel, solange es vor der Katze liegt; im Lauf kaum */
  private gaze(dt: number) { this.heard.t -= dt; this.rig.keen = this.watch ? 1 : 0; const w = this.watch ?? (this.heard.t > 0 ? this.heard : null), k = this.actor.k || this.mode !== 'ground' || this.swim > 0.2 ? 0 : smooth(2.6, 0.6, this.v); let a = 0, p = 0, on = 0; if (w && k) { const dx = w.x - this.x, dz = w.z - this.z; a = wrapPi(Math.atan2(dx, dz) - this.yaw); if (Math.abs(a) < 1.9) { on = k; a = clamp(a, -1, 1); p = clamp(Math.atan2(w.y - this.y - 0.28, hyp(dx, dz)), -0.5, 0.5); } } this.gazeY = damp(this.gazeY, on ? a * on : 0, 7, dt); this.gazeP = damp(this.gazeP, on ? p * on : 0, 7, dt); return on; }
  act(k: ActName | null) { if (k && (this.mode !== 'ground' || this.onTree || this.onLimb || this.swim > 0.2)) return false; this.actor.start(k); this.align = null; if (k) this.idle = 0; return true; }
  private sn = 0; get sneaking() { return this.sn > 0.5; }
  /** Absprung berechnen: Kante bis 1,5 m vor der Katze suchen und genau dorthin springen */
  private launch(wish: number) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); this.mode = 'air'; this.t = 0; let h: number | null = null, d = 0; const over = (x: number, z: number) => this.col.over(x, this.y, z); /* Brücken: kein Sprung auf das Geländer */
    if (!over(this.x, this.z)) for (d = 0.16; d < 1.75; d += 0.05) { h = this.col.ledge(this.x + fx * d, this.z + fz * d, this.y + STEP, this.y + 1.56); if (h !== null) { if (over(this.x + fx * d, this.z + fz * d)) h = null; break; } }
    if (h !== null && wish > 0.3 && this.col.thin(this.x + fx * d, this.z + fz * d, h) && this.col.support(this.x + fx * (d + 0.55), this.z + fz * (d + 0.55), h, 0.05) < h - 0.3) { // dünner Zaun im Lauf: darüber hinweg
      const H = h - this.y, up = Math.sqrt(2 * GRAV * (H + 0.3)); this.vy = up; this.airV = Math.max(1.35, (d + 0.6) / ((2 * up) / GRAV)); this.stat.target = 0; return; }
    if (h !== null) { const H = h - this.y; this.vy = Math.sqrt(2 * GRAV * (H + 0.17)); const T = (this.vy + Math.sqrt(this.vy * this.vy - 2 * GRAV * H)) / GRAV; let in_ = 0.2; if (this.col.ledge(this.x + fx * (d + 0.2), this.z + fz * (d + 0.2), h - 0.02, h + 0.02) === null) in_ = this.col.thin(this.x + fx * d, this.z + fz * d, h) ? 0.04 : 0.12; this.airV = (d + in_) / T; this.stat.target = h; } else { this.vy = lerp(3.0, 3.5, smooth(1, 5, this.v)); this.airV = Math.max(this.v, wish > 0.1 ? 1.1 : 0.0); this.stat.target = 0; }
  }
  /** Dachwege: nächster Punkt. Läuft oder springt das Kind ungefähr dorthin, setzt die Katze an der Kante von selbst sicher über; daneben hält sie an, statt hinunterzufallen (hold: auch nach langem Drücken). t = Gültigkeit in s */
  guide: { x: number; y: number; z: number; t: number; hold: boolean } | null = null; private lean2 = 0;
  /** Landestelle auf dem Weg zum Punkt: erste ebene Stelle hinter Lücke oder Stufe */
  private across(a: number, gd: number, far: boolean) {
    const C = this.col, g = this.guide!, s = Math.sin(a), c = Math.cos(a), at = (o: number) => C.support(this.x + s * o, this.z + c * o, this.y + 2.1, 0.06), low = Math.min(this.y, g.y) - 1.6; let was = at(0.05), gap = far;
    for (let d = 0.2; d < Math.min(gd, 7.5); d += 0.15) { const h = at(d); if (!gap && Math.abs(h - was) > 0.4) gap = true; was = h; if (gap && d > 0.55 && h > low && Math.abs(at(d + 0.25) - h) < 0.35 && Math.abs(at(d - 0.12) - h) < 0.3 && (far ? d > 1.2 : true)) { const e = Math.min(gd, d + 0.15); return { x: this.x + s * e, y: at(e), z: this.z + c * e }; } } return gd < 8 ? { x: g.x, y: g.y, z: g.z } : null;
  }
  /** true = gesprungen; sonst Richtung, in die sie sicher weitergeht, oder null */
  private lead(m: Move, mag: number, dt: number): boolean | number | null {
    const g = this.guide!, C = this.col, dx = g.x - this.x, dz = g.z - this.z, gd = hyp(dx, dz), a = Math.atan2(dx, dz), w = this.wish ?? this.yaw, off = Math.abs(wrapPi(w - a)); if (gd < 0.25 || gd > 14) return null; const at = (b: number, o: number) => C.support(this.x + Math.sin(b) * o, this.z + Math.cos(b) * o, this.y + 2.1, 0.05), step = (b: number) => [0.22, 0.42].some((o) => { const h = at(b, o); return h < this.y - 0.5 || h > this.y + STEP + 0.02; }), jump = m.jump || this.jumpQ > 0, edge = step(a);
    if ((mag > 0.15 && off < 1.25 && edge) || (jump && off < 1.7)) { const p = this.across(a, gd, !edge); if (p) { this.jumpQ = 0; this.spring(p); return true; } }
    if (mag < 0.1) { this.lean2 = 0; return null; } const o = 0.24 + this.v * 0.14, h = Math.min(at(w, o), at(w, o * 0.6)); if (h > this.y - 0.8) { this.lean2 = Math.max(0, this.lean2 - dt); return null; } this.lean2 += dt; if (!g.hold && this.lean2 > 2.5) return null; return edge ? null : a;
  }
  update(dt: number, m: Move, camYaw: number, look: { yaw: number; pitch: number }, fp: boolean) {
    const A = this.actor; if (A.k) { if (A.lock) m = { ...m, x: 0, y: 0, jump: false, climb: false }; else if (A.free) m = { ...m, jump: false, climb: false }; else if (hyp(m.x, m.y) > (A.t < 0.4 ? 0.6 : 0.2) || m.jump || m.climb || this.mode !== 'ground' || this.swim > 0.3) { A.start(null); if (this.nest) { this.nest = null; if (hyp(m.x, m.y) > 0.1) this.yaw = wrapPi(camYaw - Math.atan2(m.x, m.y)); this.mode = 'air'; this.t = 0; this.vy = 2.5; this.airV = this.v = 1.45; this.stat.target = 0; this.y += 0.01; m = { ...m, jump: false }; } } }
    if (this.zoom > 0) this.zoom -= dt; const hunt = this.prey && m.sneak && this.v < 0.12 && hyp(m.x, m.y) < 0.15 && this.mode === 'ground' && !this.onTree; if (hunt && (!A.k || A.k === 'lurk')) A.start('lurk'); else if (A.k === 'lurk') A.start(null);
    if (!A.k) this.align = null; if (this.align) { const a = this.align, e = 1 - Math.exp(-9 * dt); this.x += (a.x - this.x) * e; this.z += (a.z - this.z) * e; this.yaw = wrapPi(this.yaw + wrapPi(a.yaw - this.yaw) * e); this.v = 0; }
    this.pose = A.update(dt);
    this.veil(dt); if (this.onTree) { this.onTrunk(dt, m, look, fp); return; } if (this.onLimb) { this.balance(dt, m, camYaw, look, fp); return; } this.near = this.mode === 'crouch' || this.swim > 0.2 || this.y > this.col.terrain(this.x, this.z) + 0.6 ? null : this.reach(); if (m.climb && this.near) this.goal = { t: this.near, time: 0 };
    if (this.goal) { const g = this.goal, dx = g.t.x - this.x, dz = g.t.z - this.z, d = hyp(dx, dz) - trunkR(g.t, 0.4), a = Math.atan2(dx, dz); g.time += dt; if (g.time > 1.6 || m.jump) this.goal = null; else { m = { ...m, jump: false, x: 0, y: d > 0.7 ? 0.82 : 0.6 }; camYaw = a; if (d < 0.42 && Math.abs(wrapPi(a - this.yaw)) < 0.6) { this.goal = null; this.mount(g.t); return; } } }
    const C = this.col, lv = (this.level = C.level(this.x, this.z)), d0 = this.y > lv + 0.06 ? -1 : C.shore(this.x, this.z), bed = d0 >= 0 ? C.ground(this.x, this.z) - lv : 1, deep = d0 >= 0 ? smooth(-0.03, FLOAT, bed) : 0; this.wave += dt; this.swim = damp(this.swim, d0 >= 0 && bed < FLOAT + 0.05 ? 1 : 0, 9, dt); if (deep > 0.35) m = { ...m, jump: false, sneak: false }; const mag = clamp(hyp(m.x, m.y)), onG = this.mode !== 'air'; this.t += dt; if (m.jump) this.jumpQ = 0.18; else this.jumpQ -= dt;
    // Zieltempo aus dem Ausschlag: Gehen, Trab, Galopp
    let want = mag < 0.08 ? 0 : mag < 0.5 ? lerp(0.25, 1.0, (mag - 0.08) / 0.42) : mag < 0.82 ? lerp(1.0, 2.6, (mag - 0.5) / 0.32) : lerp(2.6, 6.2, (mag - 0.82) / 0.18); this.sn = damp(this.sn, m.sneak ? 1 : 0, 7, dt); if (m.sneak) want = Math.min(want, 0.42);
    want = Math.min(want, lerp(6.2, 0.95, Math.min(1, deep * 1.6))) * (this.shake > 0 ? 0.15 : 1) * (this.zoom > 0 ? 1.3 : 1);
    if (this.mode === 'land') want *= 1 - 0.85 * this.hard;
    let dy = 0; if (this.aim) { /* gezielter Satz: Richtung bleibt */ } else if (mag > 0.08) { const c = Math.cos(camYaw), s = Math.sin(camYaw), wx = s * m.y - c * m.x, wz = c * m.y + s * m.x; this.wish = Math.atan2(wx, wz); if (this.veerT > 0) { this.veerT -= dt; this.wish = this.veer; } else if (this.wallOn) this.glide(dt); dy = wrapPi(this.wish - this.yaw); } else if (fp && Math.abs(wrapPi(camYaw - this.yaw)) > 0.7 && onG) dy = wrapPi(camYaw - this.yaw);
    if (this.guide && (this.guide.t -= dt) < 0) this.guide = null;
    if (this.guide && this.mode === 'ground' && !this.aim && this.swim < 0.1) { const r = this.lead(m, mag, dt); if (r === true) { this.after(dt, 0, 0); return; } if (typeof r === 'number') { dy = wrapPi(r - this.yaw); want = Math.min(want, 1); this.v = Math.min(this.v, 1); if (Math.abs(dy) > 0.5) { want = 0; this.v = Math.min(this.v, 0.1); } } else if (this.lean2 > 0 && (this.guide.hold || this.lean2 < 2.5)) { want = 0; this.v = 0; } }
    this.steer = mag > 0.08; if (!this.steer) { this.wish = null; this.veerT = 0; } const maxR = lerp(6.5, 3.6, smooth(0.8, 4.5, this.v)) * (onG ? 1 : 0.35), rate = clamp(dy * 7, -maxR, maxR); this.yawRate = damp(this.yawRate, rate, 14, dt); if (Math.abs(dy) < 0.004 && mag < 0.08) this.yawRate = damp(this.yawRate, 0, 20, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
    want *= lerp(1, 0.25, smooth(0.5, 2.2, Math.abs(dy)));
    if (this.mode === 'ground' || this.mode === 'land') { if (this.jumpQ > 0 && (this.mode === 'ground' || this.t > 0.1 + 0.4 * this.hard)) { this.mode = 'crouch'; this.t = 0; this.jumpQ = 0; } if (this.mode === 'land' && this.t > this.landT) this.mode = 'ground'; }
    if (this.mode === 'crouch') { want *= 0.8; if (this.t > (this.v > 2 ? 0.07 : 0.15)) { const to = this.y > this.col.terrain(this.x, this.z) + 1.3 && this.v < 3 ? this.seek(mag > 0.1 ? wrapPi(this.yaw + dy) : this.yaw, true) : null; if (to) { this.spring(to); return this.after(dt, 0, 0); } this.launch(mag); this.pouncing = false; const p = this.prey, d = p ? hyp(p.x - this.x, p.z - this.z) : 9; if (p && d < 3.4 && d > 0.15 && Math.abs(p.y - this.y) < 0.55 && Math.abs(wrapPi(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw)) < (d < 2 ? 4 : 2)) { this.yaw = Math.atan2(p.x - this.x, p.z - this.z); this.vy = lerp(1.7, 2.6, smooth(0.4, 2.2, d)); this.airV = Math.max(0.25, d - 0.17) / ((2 * this.vy) / GRAV); this.stat.target = 0; this.pouncing = true; } } }
    if (this.mode !== 'air') this.v = this.v < want ? Math.min(want, this.v + dt * lerp(3.2, 6.5, smooth(0.5, 2, want))) : Math.max(want, this.v - dt * (this.v > 2 ? 9 : 5)); else this.v = this.airV;
    // ---- Vorwärts, in kleinen Schritten gegen Durchtunneln ----
    let x0 = this.x, z0 = this.z; const dist = this.v * dt, n = Math.max(1, Math.ceil(dist / 0.06)), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), p = { x: 0, z: 0 }, st = this.mode === 'air' ? 0.05 : STEP; let nx = 0, nz = 0;
    for (let i = 0; i < n; i++) {
      this.x += (fx * dist) / n; this.z += (fz * dist) / n;
      if (!this.aim) for (const [o, r] of [[0.17, 0.085], [0, 0.1], [-0.15, 0.085]]) { p.x = this.x + fx * o; p.z = this.z + fz * o; const ax = p.x, az = p.z; if (C.push(p, r, this.y, st, 0.28, o > 0 && this.mode !== 'air' ? 0.055 : 0)) { this.x += p.x - ax; this.z += p.z - az; nx += p.x - ax; nz += p.z - az; } }
    }
    { const l = hyp(nx, nz); if (l > 1e-5 && this.mode === 'ground') { this.wallOn = true; this.wallX = nx / l; this.wallZ = nz / l; } else if (this.mode !== 'ground' && this.mode !== 'land') this.wallOn = false; }
    // Drau: langsame Strömung nach Osten, in der Flussmitte zieht es sanft zum Ufer zurück
    if (d0 > 1 && lv < -5 && this.swim > 0.3) { const e = 3, gx = C.shore(this.x + e, this.z) - C.shore(this.x - e, this.z), gz = C.shore(this.x, this.z + e) - C.shore(this.x, this.z - e), l = hyp(gx, gz) || 1, k = smooth(34, 44, d0), mx = this.x - x0, mz = this.z - z0, out = Math.max(0, (mx * gx + mz * gz) / l), bx = this.x, bz = this.z; this.x += FLOW * smooth(1.5, 12, d0) * dt - (gx / l) * k * (out + 0.35 * dt); this.z -= (gz / l) * k * (out + 0.35 * dt); p.x = this.x; p.z = this.z; if (C.push(p, 0.12, this.y, STEP)) { this.x = p.x; this.z = p.z; } x0 += this.x - bx; z0 += this.z - bz; /* Abdrift zählt nicht zum eigenen Tempo */ }
    // sanfte Grenze am Kartenrand
    const px = this.x - x0, pz = this.z - z0, soft = (o: number, d: number) => (d > 0 ? 0 : d) + (d > 0 ? d * (1 - smooth(-7, 0, o)) : 0), B = C.room ? { x0: C.room.x0 - 9, x1: C.room.x1 + 9, z0: C.room.z0 - 9, z1: C.room.z1 + 9 } : AREA, X1 = B.x1, Z1 = B.z1, oe = this.x - X1, ow = B.x0 - this.x, os = this.z - Z1, on = B.z0 - this.z; this.atEdge = Math.max(oe, ow, os, on) > -4;
    this.x = clamp(x0 + (px > 0 ? soft(oe, px) : -soft(ow, -px)), B.x0, X1); this.z = clamp(z0 + (pz > 0 ? soft(os, pz) : -soft(on, -pz)), B.z0, Z1);
    const real = hyp(this.x - x0, this.z - z0) / Math.max(dt, 1e-4); if (this.mode !== 'air' && real < this.v * 0.8) this.v = Math.max(real, Math.min(this.v, 0.12));
    // ---- Höhe ----
    if (this.mode === 'air') {
      const y0 = this.y; this.y += this.vy * dt - 0.5 * GRAV * dt * dt; this.vy = Math.max(-13, this.vy - GRAV * dt); if (C.room && this.y > y0) { const top = C.above(this.x, this.z, y0 + 0.27) - 0.29; if (this.y > top) { this.y = Math.max(y0, top); this.vy = Math.min(this.vy, 0); } } if (this.vy < 0 && this.catchLimb(y0)) return this.after(dt, 0, 0); if (this.aim && this.t > 1.6) this.aim = null; if (C.shore(this.x, this.z) < 0) this.y = Math.max(this.y, C.ground(this.x, this.z) - (this.vy > 0 ? 0 : 0.03)); const s = this.floor(this.y + (this.vy < 0 ? Math.max(0.07, y0 - this.y + 0.02) : 0.0));
      if (this.vy <= 0 && this.y <= s) { if (s <= this.level + 0.02 && C.shore(this.x, this.z) >= 0) { const k = Math.min(1, -this.vy / 4); this.spray?.burst(this.x, this.level + LEVEL, this.z, 14 + k * 50, 1.1, 1 + k * 2); ripple(this.x, this.z, 1 + k); if (s <= this.level + FLOAT + 1e-4) this.swim = 0.6; } this.y = s; this.mode = 'land'; this.t = 0; this.hard = smooth(4.6, 12, -this.vy); const A = this.aim; this.aim = null; if (A?.y && hyp(A.x - this.x, A.z - this.z) < 0.4 && Math.abs(A.y - s) < 0.3) { this.x = A.x; this.z = A.z; this.v = 0; } this.v = Math.min(this.v, this.stat.target ? 0.9 : lerp(9, 0.35, this.hard)); this.vy = 0; } this.vis = this.y;
    } else if (this.held) this.vis = this.y; else { const s = this.floor(this.y + STEP); if (s < this.y - 0.27) { this.mode = 'air'; this.t = 0; this.vy = 0; this.airV = Math.max(this.v, 0.7); this.stat.target = 0; } else { this.y = s; /* über einer Stufe liegt der Rumpf zwischen Vorder- und Hinterpfoten, daher steigt er weich mit */ let e = s; if (d0 < 0) { const at = (o: number) => C.support(this.x + fx * o, this.z + fz * o, s + STEP, 0.04), f = Math.max(at(0.13), at(0.2)), h = Math.max(at(-0.13), at(-0.19)); if (Math.abs(f - s) < STEP && Math.abs(h - s) < STEP) e = (f + h) / 2; } this.vis = damp(this.vis, e, e > this.vis ? 20 : 13, dt); if (Math.abs(this.vis - e) > 0.32) this.vis = e; } }
    this.water(dt, d0); this.unstick(dt, mag);
    // ---- Pause -> Sitzen ----
    this.idle = mag > 0.08 || d0 >= 0 || this.shake > 0 || this.mode !== 'ground' || m.sneak || A.k || Math.abs(dy) > 0.5 ? 0 : this.idle + dt; this.sit = this.idle > 3.2 ? 1 : 0; if (this.sit === 0 && this.idle === 0) this.sit = 0;
    if (this.sit) { this.sat += dt; if (this.sat > 16) { this.sat = -30; this.act('stretch'); } } else if (this.idle === 0 && !A.k) this.sat = 0;
    const seen = 1 - this.gaze(dt), turnLook = clamp((this.steer ? clamp(dy, -1.4, 1.4) * 0.5 : 0) + this.yawRate * 0.13, -0.85, 0.85), idleLook = this.idle > 0.6 ? Math.sin(this.idle * 0.7) * Math.sin(this.idle * 0.31 + 1) * 0.75 : 0;
    this.rig.update(this.input(this.sn, fp ? clamp(wrapPi(look.yaw - this.yaw), -0.9, 0.9) : turnLook + idleLook * seen + this.gazeY, fp ? look.pitch * 0.5 : idleLook * seen * 0.12 + this.gazeP), dt);
  }
  private wish: number | null = null; private sx = 0; private sz = 0; private st = 0; private sd: number[] = []; /** wie oft befreit wurde */ freed = 0;
  /** 3 s Eingabe ohne Fortkommen: ist die Katze ringsum eingeklemmt, sanft auf die nächste freie Stelle setzen */
  private veer = 0; private veerT = 0; /** berührte Wand und ihre Richtung von der Wand weg */ private wallOn = false; private wallX = 0; private wallZ = 0;
  /** Schräg gegen eine Wand gedrückt läuft die Katze an ihr entlang, statt fast stehen zu bleiben. Gerade darauf zu bleibt sie stehen;
   *  vor Niedrigem, auf das sie springen kann, und am Stamm wartet sie eine Sekunde. */
  private along = 0; private glide(dt: number) { this.along -= dt;
    const C = this.col, p = { x: this.x - this.wallX * 0.1, z: this.z - this.wallZ * 0.1 }; if (!C.push(p, 0.1, this.y, STEP)) { this.wallOn = false; return; }
    if (this.jumpQ > 0 || this.mode !== 'ground') return; const w = this.wish!, sx = Math.sin(w), sz = Math.cos(w), into = -(sx * this.wallX + sz * this.wallZ), side = sx * this.wallZ - sz * this.wallX; if (into < 0.05 || Math.abs(side) < (this.st > 0.9 || this.along > 0 ? 0.2 : 0.42)) return;
    if (this.along <= 0 && this.st < 1 && this.v < 0.6 && (this.near || C.support(this.x - this.wallX * 0.3, this.z - this.wallZ * 0.3, this.y + 2.2, 0.03) > this.y + STEP)) return;
    if (this.along <= 0) this.along = 1.5; const e = side > 0 ? 1 : -1; this.wish = Math.atan2(this.wallZ * e + this.wallX * 0.03, -this.wallX * e + this.wallZ * 0.03);
  }
  /** In einer Innenecke (geradeaus und schräg auf beiden Seiten zu) dreht die Katze nach kurzem Drücken von selbst zur nächsten offenen Seite */
  private corner(dy: number) {
    const C = this.col, Y = this.y, free = (a: number) => { for (let d = 0.2; d < 0.95; d += 0.15) { const x = this.x + Math.sin(a) * d, z = this.z + Math.cos(a) * d, p = { x, z }; if (C.push(p, 0.09, Y, STEP) || Math.abs(C.support(x, z, Y + STEP, 0.06) - Y) > 0.35) return false; } return true; }, w = this.yaw + dy; if (free(w) || free(w + 0.8) || free(w - 0.8)) return;
    for (let k = 1; k < 9; k++) for (const s of [1, -1]) { const a = w + s * k * 0.35 + s * 0.45; if (free(a)) { this.veer = wrapPi(a); this.veerT = 0.75; return; } }
  }
  private unstick(dt: number, mag: number) {
    if (mag < 0.25 || this.aim || this.held || this.actor.lock || this.swim > 0.5 || this.atEdge || hyp(this.x - this.sx, this.z - this.sz) > 0.14) { if (mag > 0.25 || this.mode === 'ground') { this.sx = this.x; this.sz = this.z; this.st = 0; this.sd.length = 0; } return; }
    if (this.st < 0.7 && this.st + dt >= 0.7 && this.mode === 'ground' && this.wish !== null) this.corner(wrapPi(this.wish - this.yaw)); this.st += dt; if (!this.sd.some((a) => Math.abs(wrapPi(a - this.yaw)) < 0.7)) this.sd.push(this.yaw); if (this.st < 3) return; this.st = 0; const p = { x: 0, z: 0 }, X = this.x, Z = this.z, Y = this.y, C = this.col, fits = (x: number, z: number, y: number, a: number) => { for (const o of [0.17, 0, -0.15]) { p.x = x + Math.sin(a) * o; p.z = z + Math.cos(a) * o; if (C.push(p, o ? 0.085 : 0.1, y, STEP)) return false; } return true; };
    // wie viele Richtungen sind frei? An einer bloßen Wand bleibt genug Platz zum Umdrehen
    let open = 0; for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832; let ok = true; for (let d = 0.06; d < 0.4 && ok; d += 0.08) ok = fits(X + Math.sin(a) * d, Z + Math.cos(a) * d, C.support(X + Math.sin(a) * d, Z + Math.cos(a) * d, Y + STEP, 0.08), a); if (ok) open++; } if (open > 2 && this.sd.length < 3 && this.mode !== 'air') return;
    for (let r = 0.35; r < 6; r += 0.25) for (let k = 0; k < 16; k++) { const a = this.yaw + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.3927, x = X + Math.sin(a) * r, z = Z + Math.cos(a) * r, y = C.support(x, z, Y + 0.45, 0.1); if (Math.abs(y - Y) > 0.6 || C.wet(x, Y, z) >= 0) continue; let ok = true; for (let q = 0; q < 6 && ok; q++) ok = fits(x, z, y, q * 1.047) && fits(x + Math.sin(a) * 0.2, z + Math.cos(a) * 0.2, y, a); if (!ok) continue; const from = this.input(0, 0, 0); this.x = this.sx = x; this.z = this.sz = z; this.y = this.vis = y; this.v = this.vy = 0; this.mode = 'ground'; this.sd.length = 0; this.freed++; this.rig.ease(from, this.input(0, 0, 0), 0.45); return; }
  }
  /** Kielspur, Nässe und Schütteln nach dem Bad */
  private water(dt: number, d0: number) {
    const now = d0 >= 0, sx = Math.sin(this.yaw), cz = Math.cos(this.yaw); this.inWater = now;
    if (now) { this.dry = 0; if (this.swim > 0.4) { this.wet = Math.min(1, this.wet + dt * 1.6); this.due = true; } const n = this.v > 0.12 ? 0.17 / (0.5 + this.v) : 0.75; if ((this.tick -= dt) < 0) { this.tick = n; const s = Math.sin(this.wave * 9) > 0 ? 1 : -1, f = this.swim > 0.4 ? 0.2 : 0.12; ripple(this.x + sx * f + cz * 0.045 * s, this.z + cz * f - sx * 0.045 * s, 0.32 + Math.min(0.75, this.v * 0.75)); if (this.v > 0.8 && this.swim < 0.4) this.spray?.burst(this.x + sx * 0.1, this.level + LEVEL, this.z + cz * 0.1, 5, 0.5, 0.9); } }
    else { this.dry += dt; if (this.due && this.dry > 0.55 && this.mode === 'ground') { this.due = false; this.shake = 1.25; } }
    if (this.shake > 0) { if (this.mode === 'crouch' || this.mode === 'air') this.shake = 0; else { this.shake -= dt; this.wet = Math.min(this.wet, Math.max(0.55, this.wet - dt * 0.35)); if (this.spray && this.shake > 0.2 && this.wet > 0.2) for (let i = 0; i < 4; i++) { const o = (Math.random() - 0.5) * 0.32, a = Math.random() * 6.283, r = 0.9 + Math.random() * 1.1, X = Math.cos(a) * cz, Z = -Math.cos(a) * sx; this.spray.emit(this.x + sx * o + X * 0.06, this.vis + 0.19, this.z + cz * o + Z * 0.06, X * r, 0.4 + Math.abs(Math.sin(a)) * 1.3, Z * r, 0.45); } } }
    else if (!now) { const r = this.sky[0] * 0.5; this.wet = this.wet < r ? Math.min(r, this.wet + dt / 22) : Math.max(r, this.wet - dt / 45); }
    // Schnee bleibt auf Rücken und Kopf liegen; Laufen, Springen, Schütteln und Wasser werfen ihn ab
    { const f = this.sky[1], o = this.snow; if (now) this.snow = 0; else if (f > 0.1) this.snow = Math.min(1, this.snow + (dt * f) / (this.v < 0.3 ? 26 : 50)); else this.snow = Math.max(0, this.snow - dt / (this.col.room ? 14 : 70)); if (this.v > 3) this.snow = Math.max(0, this.snow - dt / 9); if (this.mode === 'land' && this.t < 0.03 && this.vy <= 0) this.snow *= 0.6; if (this.snow > 0.92 && this.idle > 5 && this.mode === 'ground' && this.shake <= 0 && !this.sit) this.shake = 1.25; if (this.shake > 0.2 && this.shake < 1) this.snow = Math.max(0, this.snow - dt * 1.3); if (o - this.snow > 0.012 && !now && (this.shake > 0 || this.v > 3 || this.mode === 'land')) this.onSnow?.(this.x, this.vis + 0.22, this.z); }
    catUniforms.uWet.value = this.wet; catUniforms.uLev.value = now ? this.level + LEVEL : -999; catUniforms.uSnow.value = this.snow;
  }
  private tick = 0;
  /** passender Stamm vor der Katze */
  private reach() { const t = this.col.trunk(this.x, this.z, 1.1); if (!t || t.h < 1.6) return null; const a = Math.atan2(t.x - this.x, t.z - this.z); return Math.abs(wrapPi(a - this.yaw)) < 1.5 ? t : null; }
  /** Satz an den Stamm */
  private mount(t: Trunk) { const from = this.input(0, 0, 0), h = clamp(this.y - (t.y ?? 0) - CURB + 0.5, 0.5, 0.8); this.onTree = { t, a: Math.atan2(this.x - t.x, this.z - t.z), h, back: false, air: 0.3 }; this.v = 0; this.sit = this.idle = 0; this.near = null; this.rig.ease(from, this.input(0, 0, 0), 0.32); }
  /** Laub nahe der Kamera wird durchsichtig, sobald die Katze klettert (schwächer am Boden) */
  private veil(dt: number) { E[48] = this.x; E[49] = this.vis + 0.2; E[50] = this.z; E[51] = damp(E[51], this.onTree || this.onLimb || this.aim ? 1 : 0.8, 4, dt); }
  private after(dt: number, ly: number, lp: number) { this.rig.update(this.input(0, ly, lp), dt); }
  /** nächster Ast in Griffweite am Stamm */
  perch(): Limb | null { const o = this.onTree; if (!o || o.air > 0) return null; let b: Limb | null = null, bd = 0.62; for (const l of limbsOf(o.t)) { if (l.walk < limbIn(l) + 0.35) continue; const d = Math.abs(l.h - o.h - 0.12) + Math.abs(wrapPi(l.az - o.a)) * 0.12; if (d < bd) { bd = d; b = l; } } return b; }
  /** vom Stamm auf den Ast steigen */
  private stepOut(l: Limb) { const from = this.input(0, 0, 0); this.onTree = null; this.toLimb(l, limbIn(l) + 0.16, 1); this.rig.ease(from, this.input(0, 0, 0), 0.5); }
  private toLimb(l: Limb, u: number, s: number) { const at = limbAt(l, u); this.onLimb = { l, u, s, at }; this.mode = 'ground'; this.t = 0; this.v = this.vy = this.yawRate = this.idle = this.sit = 0; this.aim = null; this.near = null; this.x = at.x; this.z = at.z; this.y = this.vis = at.y; this.yaw = Math.atan2(at.dx * s, at.dz * s); }
  /** im Fallen auf einem Ast aufkommen */
  private catchLimb(y0: number) {
    const A = this.aim; if (!A && this.y < this.col.terrain(this.x, this.z) + 1.6) return false; const go = (l: Limb, d0: number) => { const [u, d] = limbNear(l, this.x, this.z), at = limbAt(l, u, this.lt); if (u > l.walk || u < limbIn(l) - 0.1 || d > at.r + d0 || this.y > at.y || y0 < at.y - 0.05) return false; const from = this.input(0, 0, 0), v = -this.vy; this.toLimb(l, u, Math.sin(this.yaw) * at.dx + Math.cos(this.yaw) * at.dz >= 0 ? 1 : -1); this.rig.ease(from, this.input(0, 0, 0), 0.22); this.mode = 'land'; this.t = 0; this.hard = smooth(4.6, 12, v); return true; };
    if (A?.l) return go(A.l, 0.4); if (A && A.y && this.t < 1.2) return false; for (const t of this.col.trees(this.x, this.z, 6)) for (const l of limbsOf(t)) if (go(l, 0.07)) return true; return false;
  }
  private lt = {} as OnLimb;
  /** Sprungziel in Blickrichtung: anderer Ast, Dach, Mauer oder Balkon */
  private seek(dir: number, treesOnly = false, wide = 0.85): Cat['aim'] { const C = this.col, dyn = C.dyn; C.dyn = []; try { return this.scan(dir, treesOnly, wide); } finally { C.dyn = dyn; } } // Fahrendes und Gehendes ist kein Ziel, es wäre beim Landen weg
  private scan(dir: number, treesOnly: boolean, wide: number): Cat['aim'] {
    let best: Cat['aim'] = null, bs = wide * 1.5 + 0.7; const C = this.col, own = this.onLimb?.l, X = this.x, Z = this.z, Y = this.y, rate = (x: number, z: number, y: number, extra: number) => { const dx = x - X, dz = z - Z, d = hyp(dx, dz), a = Math.abs(wrapPi(Math.atan2(dx, dz) - dir)), H = y - Y; return d < 0.55 || d > 3.3 || a > wide || H > 1.25 || H < -4 ? 9 : a * 1.5 + Math.abs(d - 1.5) * 0.35 + (H > 0 ? H * 0.3 : -H * 0.22) + extra; };
    const trees = C.trees(X, Z, 8.5), free = (x: number, z: number) => !trees.some((t) => { const ex = x - X, ez = z - Z, f = clamp(((t.x - X) * ex + (t.z - Z) * ez) / (ex * ex + ez * ez)); return f > 0.02 && f < 0.98 && hyp(X + ex * f - t.x, Z + ez * f - t.z) < trunkR(t, clamp(Y - (t.y ?? 0), 0, t.h)) + 0.13; });
    for (const t of trees) for (const l of limbsOf(t)) if (l !== own) for (let u = limbIn(l) + 0.12; u < l.walk; u += 0.2) { const p = limbAt(l, u, this.lt), s = rate(p.x, p.z, p.y, p.r < 0.05 ? 0.2 : 0); if (s < bs && free(p.x, p.z)) { bs = s; best = { x: p.x, z: p.z, y: p.y, l, u }; } }
    if (!treesOnly) for (const a of [0, -0.22, 0.22, -0.45, 0.45]) for (let d = 0.5; d < 3.2; d += 0.14) { const x = X + Math.sin(dir + a) * d, z = Z + Math.cos(dir + a) * d, h = C.support(x, z, Y + 1.2, 0); if (h < C.terrain(x, z) + 0.9 || C.wet(x, h, z) >= 0) continue; const s = rate(x, z, h, 0.25); if (s >= bs || !free(x, z)) continue; const q = { x, z }; if (C.push(q, 0.1, h, 0.08) || C.support(x + Math.sin(dir + a) * 0.1, z + Math.cos(dir + a) * 0.1, h + 0.1, 0) < h - 0.12) continue; bs = s; best = { x, z, y: h }; }
    return best ?? (wide < 1 && !treesOnly ? this.scan(dir, false, 1.5) : null);
  }
  /** gezielter Satz auf ein Ziel in der Höhe */
  private spring(p: NonNullable<Cat['aim']>) { const from = this.input(0, 0, 0), d = hyp(p.x - this.x, p.z - this.z), H = p.y - this.y; this.onLimb = this.onTree = null; this.yaw = Math.atan2(p.x - this.x, p.z - this.z); this.yawRate = 0; this.vy = Math.sqrt(2 * GRAV * (Math.max(0, H) + 0.24 + d * 0.05)); this.airV = this.v = d / ((this.vy + Math.sqrt(this.vy ** 2 - 2 * GRAV * H)) / GRAV); this.mode = 'air'; this.t = 0; this.idle = this.sit = 0; this.stat.target = p.l ? 0 : p.y; this.y += 0.01; this.vis = this.y; this.aim = p; this.rig.ease(from, this.input(0, 0, 0), 0.16); }
  /** auf dem Ast gehen, sitzen, balancieren: Stick wählt außen oder innen, Springen = Satz in Blickrichtung */
  private balance(dt: number, m: Move, camYaw: number, look: { yaw: number; pitch: number }, fp: boolean) {
    const o = this.onLimb!, l = o.l; this.t += dt; if (this.mode === 'land' && this.t > this.landT) this.mode = 'ground'; const mag = clamp(hyp(m.x, m.y)), A = Math.atan2(o.at.dx, o.at.dz); let al = 0, wd = this.yaw; if (mag > 0.08) { const c = Math.cos(camYaw), s = Math.sin(camYaw); wd = Math.atan2(s * m.y - c * m.x, c * m.y + s * m.x); al = Math.cos(wd - A); if (Math.abs(al) > 0.35) o.s = al > 0 ? 1 : -1; }
    if (m.jump && (this.mode === 'ground' || this.t > 0.15)) { const p = this.seek(mag > 0.15 ? wd : fp ? look.yaw : Math.abs(wrapPi(camYaw - this.yaw)) < 1.2 ? this.yaw : camYaw); if (p) this.spring(p); else { const from = this.input(0, 0, 0), dir = mag > 0.15 ? wd : this.yaw; this.onLimb = null; this.yaw = dir; this.mode = 'air'; this.t = 0; this.vy = 2.1; this.airV = this.v = 1.5; this.y += 0.02; this.stat.target = 0; this.aim = { x: 0, z: 0, y: 0 }; this.idle = this.sit = 0; this.rig.ease(from, this.input(0, 0, 0), 0.2); } this.after(dt, 0, 0); return; }
    const dy = wrapPi(o.s > 0 ? A - this.yaw : A + Math.PI - this.yaw), thin = smooth(0.04, 0.13, o.at.r); this.steer = mag > 0.08; this.yawRate = damp(this.yawRate, clamp(dy * 6, -3.4, 3.4), 12, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
    let want = Math.abs(al) > 0.2 ? lerp(0.25, 1.35, mag) * lerp(0.45, 1, thin) * Math.max(0, Math.cos(dy)) ** 3 : 0; if (m.sneak) want = Math.min(want, 0.35); if (this.mode === 'land') want = 0; this.v = this.v < want ? Math.min(want, this.v + 3 * dt) : Math.max(want, this.v - 5 * dt); this.sn = damp(this.sn, m.sneak ? 1 : 0, 7, dt);
    const u0 = o.u, lo = limbIn(l); o.u = clamp(o.u + this.v * o.s * dt, lo, l.walk); limbAt(l, o.u, o.at); const p = { x: o.at.x, z: o.at.z }; if (o.s > 0 && this.v > 0 && this.col.push(p, 0.1, o.at.y, 0.1)) { o.u = u0; limbAt(l, o.u, o.at); }
    this.v = Math.min(this.v, Math.abs(o.u - u0) / Math.max(dt, 1e-4) + 0.05); this.x = o.at.x; this.z = o.at.z; this.y = this.vis = o.at.y;
    if (o.u <= lo + 0.01 && o.s < 0 && al < -0.35 && Math.abs(dy) < 0.4) { const from = this.input(0, 0, 0); this.onLimb = null; this.onTree = { t: l.t, a: l.az + 0.5, h: l.h + 0.1, back: false, air: 0.22 }; this.v = 0; this.idle = this.sit = 0; this.rig.ease(from, this.input(0, 0, 0), 0.4); this.after(dt, 0, 0); return; } // zurück an den Stamm
    this.idle = mag > 0.08 || this.mode !== 'ground' || m.sneak || Math.abs(dy) > 0.3 ? 0 : this.idle + dt; this.sit = this.idle > 3.2 ? 1 : 0; const sway = (1 - thin) * 0.7 + 0.25, il = this.idle > 0.6 ? Math.sin(this.idle * 0.7) * 0.7 : 0; this.after(dt, fp ? clamp(wrapPi(look.yaw - this.yaw), -0.9, 0.9) : il, fp ? look.pitch * 0.5 : il ? -0.12 : -0.05 * sway);
    this.rig.group.rotateZ((Math.sin(this.t * 3.1) + Math.sin(this.t * 5.3) * 0.5) * 0.035 * sway * (1 - this.sit)); // Balance halten
  }
  private leave(jump: boolean) {
    const o = this.onTree!, from = this.input(0, 0, 0), s = Math.sin(o.a), c = Math.cos(o.a), R = trunkR(o.t, o.h) + (jump ? 0.3 : 0.34), ln = Math.max(0, o.h - 0.35); this.x = o.t.x + o.t.lx * ln + s * R; this.z = o.t.z + o.t.lz * ln + c * R; this.onTree = null; this.t = 0; this.yawRate = 0; this.yaw = wrapPi(jump ? o.a : o.a + Math.PI);
    if (jump) { this.y = this.vis = (o.t.y ?? 0) + o.h + 0.05; this.mode = 'air'; this.vy = 1.7; this.airV = 1.7; this.v = 1.7; this.stat.target = 0; if (o.h > 1.6) this.aim = { x: 0, z: 0, y: 0 }; } else { this.y = this.vis = this.col.support(this.x, this.z, this.col.terrain(this.x, this.z) + 0.45, 0.06); this.mode = 'ground'; this.v = 0; } const p = { x: this.x, z: this.z }; this.col.push(p, 0.1, this.y, STEP); this.x = p.x; this.z = p.z; this.rig.ease(from, this.input(0, 0, 0), jump ? 0.3 : 0.4);
  }
  /** am Stamm: Stick vor = hoch, zurück = rückwärts hinunter, seitlich = herum; Springen = abspringen */
  private onTrunk(dt: number, m: Move, look: { yaw: number; pitch: number }, fp: boolean) {
    const o = this.onTree!, top = Math.min(10.16, o.t.big ? o.t.h * 0.885 : o.t.h - 0.45); this.t += dt; if (o.air > 0) { o.air -= dt; this.v = 0; } else {
      const l = m.jump || m.climb ? this.perch() : null; if (l) { this.stepOut(l); this.after(dt, 0, 0); return; } if (m.jump) { this.leave(true); this.after(dt, 0, 0); return; }
      const up = Math.abs(m.y) > 0.12 ? clamp(m.y * 1.3, -1, 1) : 0, sd = Math.abs(m.x) > 0.35 && Math.abs(m.x) > Math.abs(m.y) ? m.x : 0, k = smooth(1.5, 9, o.h); let vh = up * (up > 0 ? lerp(1.25, 0.5, k) : lerp(0.95, 0.55, k)); if (vh > 0 && o.h >= top) vh = 0; // unten flott, oben vorsichtig
      let vs = sd * 0.35; if (vh) for (const q of limbsOf(o.t)) { const d = wrapPi(o.a - q.az), near = 0.55 - Math.abs(q.h - o.h - 0.05 - Math.sign(vh) * 0.12), w = 0.12 / trunkR(o.t, o.h) + 0.42; if (near > 0 && Math.abs(d) < w) { vs += (d >= 0 ? 1 : -1) * 0.55 * smooth(0, 0.2, near); if (near > 0.22 && Math.abs(d) < w * 0.6) vh *= 0.25; } } // um Äste herum
      this.vh = damp(this.vh, vh, 8, dt); o.h = Math.min(top, o.h + this.vh * dt); o.a = wrapPi(o.a + (vs / Math.max(0.14, trunkR(o.t, o.h))) * dt); o.back = this.vh < 0; this.v = hyp(this.vh, vs); this.steer = Math.abs(m.y) > 0.1; if (o.h < 0.34 && this.vh < 0) { this.vh = 0; this.leave(false); this.after(dt, 0, 0); return; }
    }
    const R = trunkR(o.t, o.h) + 0.24, ln = Math.max(0, o.h - 0.35); this.x = o.t.x + o.t.lx * ln + Math.sin(o.a) * R; this.z = o.t.z + o.t.lz * ln + Math.cos(o.a) * R; this.vis = this.y = (o.t.y ?? 0) + o.h - 0.02; this.yaw = wrapPi(o.a + Math.PI); this.rig.update(this.input(0, fp ? clamp(wrapPi(look.yaw - this.yaw), -0.9, 0.9) : this.v < 0.05 ? Math.sin(this.t * 0.8) * 0.7 : 0, 0), dt);
  }
  private vh = 0;
}
