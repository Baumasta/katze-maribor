import * as THREE from 'three';
import { buildCatGeometry } from '../cat/model';
import { CatRig, RigIn } from '../cat/rig';
import type { Look } from '../cat/look';
import { CURB, Collision } from '../collision';
import { clamp, damp, wrapPi, hyp } from '../util';
import { Actor } from '../cat/acts';
import { SUN } from '../world/sky';
/** Zehn erfundene Stadtkatzen mit eigenem Revier: Name, Fell, Augen, Halsband, scheu, Mitte des Reviers. Höchstens drei zugleich im Umkreis. */
type Town = Look & { shy: boolean; at: [number, number] };
export const TOWN: Town[] = [['Mimi', 'red', 'amber', 'blue', 0, 20, -14], ['Muri', 'black', 'green', 'none', 1, -60, -100], ['Bela', 'white', 'blue', 'red', 0, -150, 20], ['Lisa', 'calico', 'copper', 'none', 0, -470, 690], ['Maks', 'tuxedo', 'green', 'yellow', 0, -12, -56], ['Tiger', 'tabby', 'amber', 'none', 1, -250, -640], ['Žuža', 'cream', 'copper', 'none', 1, 110, 180], ['Felix', 'grey', 'amber', 'green', 0, -550, 770], ['Pika', 'tuxedo', 'blue', 'none', 1, -300, 330], ['Luna', 'grey', 'green', 'red', 0, 48, -480]].map(([name, coat, eyes, collar, shy, x, z]) => ({ name, coat, eyes, collar, shy: !!shy, at: [x, z] }) as Town);
export interface Stray { rig: CatRig; /** laufende Platzsuche: verbleibende Bilder und Art */ k: number; r: number; who: number; on: boolean; x: number; y: number; z: number; yaw: number; v: number; rate: number; /** nap = schläft in der Sonne, perch = sitzt oben, hop = springt, run = spielt oder läuft um die Wette */ st: 'sit' | 'walk' | 'greet' | 'flee' | 'nap' | 'perch' | 'hop' | 'run'; act: Actor; path: number[]; pi: number; pace: number; friend: boolean; hop: { x: number; y: number; z: number; X: number; Y: number; Z: number; T: number; then: 'greet' | 'flee' | 'walk' } | null; t: number; tx: number; tz: number; sit: number; cool: number; said: boolean; call: number; stuck: number }
export interface Me { x: number; y: number; z: number; v: number; onTree?: unknown; swim: number; sneaking?: boolean }
export class Strays {
  /** Versteck im Minispiel: dort sitzt die erste Katze still */ hideout: { x: number; z: number } | null = null; /** erzählende Katze der Geschichte an festem Platz */ cast: { name: string; x: number; z: number } | null = null; get hidden() { return this.hideout && this.list[0].on ? this.list[0] : null; }
  group = new THREE.Group(); list: Stray[] = []; greeted = 0; /** Sonnenschein: dann schlafen manche im Freien */ sunny = true; /** Vertrauen scheuer Katzen, 0 bis 1 */ trust = TOWN.map(() => 0); calmHint = (_name: string) => {}; tamed = () => {}; private warm = true; private me = { x: 0, z: 0 };
  constructor(private col: Collision, private sound: (k: 'meow' | 'chirrup', x: number, z: number, p: number) => void, private hello: (name: string) => void) {
    const g = buildCatGeometry(0.0079); for (let i = 0; i < 3; i++) { const rig = new CatRig(col, g); rig.group.visible = false; this.group.add(rig.group); this.list.push({ rig, k: 0, r: 0, who: -1, on: false, x: 0, y: 0, z: 0, yaw: 0, v: 0, rate: 0, st: 'sit', t: 0, tx: 0, tz: 0, sit: 1, cool: 0, said: false, call: 0, stuck: 0, act: new Actor(), path: [], pi: 0, pace: 0, friend: false, hop: null }); }
  }
  private free(x: number, z: number) { const C = this.col, g = C.terrain(x, z); return !C.road.has(x, z) && C.shore(x, z) < 0 && C.deck(x, z) === null && Math.abs(C.support(x, z, g + 90, 0.2) - g - CURB) < 0.06; }
  /** nächste freie Stelle zum Sitzen */
  near(x: number, z: number) { for (let r = 0; r < 9; r += 0.35) for (let k = 0, n = r ? Math.ceil(r * 8) : 1; k < n; k++) { const X = x + Math.sin((k / n) * 6.283) * r, Z = z + Math.cos((k / n) * 6.283) * r; if (this.free(X, Z) && this.free(X + 0.3, Z) && this.free(X - 0.3, Z) && this.free(X, Z + 0.3) && this.free(X, Z - 0.3)) return { x: X, z: Z }; } return null; }
  private line(ax: number, az: number, bx: number, bz: number) { const n = Math.ceil(hyp(bx - ax, bz - az) / 0.35); for (let i = 1; i <= n; i++) if (!this.free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }
  /** Platz zum Liegen: Mauer, Podest, Autodach (0,45 bis 2,3 m hoch), breit genug und frei darüber */
  private ledge(me: Me, near: number, far: number, bad: (x: number, z: number) => boolean, N = 46) {
    const C = this.col; for (let k = 0; k < N; k++) { const a = Math.random() * 6.283, d = near + Math.random() * (far - near), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, g = C.terrain(x, z); if (bad(x, z)) continue; const h = C.support(x, z, g + 2.45, 0.03); if (h < g + 0.45 || C.solid(x, h + 0.2, z, 0.12)) continue;
      for (let n = 0; n < 4; n++) { const w = n * 0.785, u = Math.sin(w), v = Math.cos(w), at = (p: number, q: number) => Math.abs(C.support(x + u * p + v * q, z + v * p - u * q, h + 0.3, 0.02) - h) < 0.05; if (at(0.2, 0) && at(-0.2, 0) && at(0, 0.07) && at(0, -0.07)) return { x, z, y: h, yaw: w + (Math.random() < 0.5 ? Math.PI : 0) }; } }
    return null;
  }
  private lit(x: number, y: number, z: number) { for (let d = 0.6; d < 26; d += d < 5 ? 0.6 : 1.6) if (this.col.solid(x + SUN.x * d, y + 0.15 + SUN.y * d, z + SUN.z * d, 0.05)) return false; return true; }
  private place(s: Stray, me: Me, cam: THREE.Vector3) {
    let w = -1, b = 1e9; TOWN.forEach((c, i) => { if (this.list.some((o) => o.on && o.who === i)) return; const d = hyp(c.at[0] - me.x, c.at[1] - me.z) + Math.random() * 160; if (d < b) { b = d; w = i; } }); if (w < 0) return;
    const near = this.warm ? 7 : 24, far = this.warm ? 34 : 50, bad = (x: number, z: number) => !this.warm && hyp(x - me.x, z - me.z) < 42 && (x - me.x) * cam.x + (z - me.z) * cam.z > 0.2 * hyp(x - me.x, z - me.z), /* die Suche geht über mehrere Bilder (s.k = verbleibende), sonst ruckt es */ last = this.warm || (s.k = s.k > 0 ? s.k - 1 : ((s.r = Math.random()), 14)) === 0, r = this.warm ? Math.random() : s.r;
    const set = (x: number, y: number, z: number, yaw: number, st: Stray['st']) => { s.rig.setLook(TOWN[w]); s.act.start(null); Object.assign(s, { k: 0, who: w, on: true, x, z, y, yaw, v: 0, st, t: st === 'sit' ? 1 + Math.random() * 5 : 40 + Math.random() * 60, sit: 1, cool: 0, said: false, call: 0, friend: false, hop: null, path: [], pace: 0 }); if (st === 'nap') s.act.start('nap'); else if (st === 'perch' && w % 2) s.act.start('loaf'); for (let i = 0; i < 12; i++) s.act.update(0.1); s.rig.reset(this.inp(s, 0)); };
    if (r < 0.45) { const p = this.ledge(me, near, Math.min(far, 40), bad, this.warm ? 46 : 4); if (p) { set(p.x, p.y, p.z, p.yaw, this.sunny && Math.random() < 0.3 ? 'nap' : 'perch'); return; } if (!last) return; }
    for (let k = this.warm ? 0 : last ? 9 : 8; k < (this.warm || last ? 14 : 9); k++) { const a = Math.random() * 6.283, d = near + Math.random() * (far - near), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if (bad(x, z) || !this.free(x, z)) continue; if (r > 0.72 && k < 9 && this.sunny) { if (this.lit(x, this.col.ground(x, z), z)) { set(x, this.col.ground(x, z), z, Math.random() * 6.283, 'nap'); return; } continue; } set(x, this.col.ground(x, z), z, Math.random() * 6.283, 'sit'); return; }
  }
  private inp(s: Stray, ly: number): RigIn { return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, v: s.v, vy: s.hop ? 2.4 - 9.8 * s.t : 0, yawRate: s.rate, mode: s.hop ? 'air' : 'ground', modeT: 1, pose: s.act.on ? s.act.P : null, sneak: 0, sit: s.sit, lookYaw: ly, lookPitch: 0, swim: 0, shake: 0 }; }
  /** Antwort auf ein Miauen */
  hear(me: Me) { for (const s of this.list) { if (this.cast && s === this.list[0]) continue; const d = hyp(s.x - me.x, s.z - me.z); if (!s.on || d > 32) continue; s.call = 0.7 + Math.random() * 0.7; if (!this.shy(s) && s.st !== 'flee' && s.st !== 'run' && !s.hop && d > 1) { s.act.start(null); if (s.st === 'perch' || (s.st === 'nap' && this.up(s))) this.down(s, me, 'greet'); else { s.st = 'greet'; s.t = 25; s.said = false; } s.cool = 0; } } }
  shy(s: Stray) { return TOWN[s.who].shy && this.trust[s.who] < 1; }
  name(s: Stray) { return TOWN[s.who].name; }
  private up(s: Stray) { return s.y > this.col.ground(s.x, s.z) + 0.3; }
  /** Katze, mit der man gerade etwas machen kann */
  mate(me: Me) { let b: Stray | null = null, bd = 1.35; for (const s of this.list) { if (!s.on || s.hop || s.st === 'flee' || s.st === 'run' || s.st === 'nap' || this.shy(s) || s === this.hidden || (this.cast && s === this.list[0])) continue; const d = hyp(s.x - me.x, s.z - me.z); if (d < bd && Math.abs(s.y - me.y) < 0.35) { bd = d; b = s; } } return b; }
  /** Nase an Nase */
  nose(s: Stray, me: Me) { s.act.start('nose'); s.st = 'greet'; s.t = 9; s.said = true; s.sit = 0; s.friend = true; s.yaw = Math.atan2(me.x - s.x, me.z - s.z); this.sound('chirrup', s.x, s.z, 1.1); }
  /** weglaufen lassen (Fangen) oder eine Strecke laufen (Wettlauf) */
  run(s: Stray, path: number[], pace: number) { s.act.start(null); s.st = 'run'; s.path = path; s.pi = 0; s.pace = pace; s.t = 99; }
  stop(s: Stray) { if (s.st === 'run') { s.st = 'sit'; s.t = 6; } s.path = []; s.pace = 0; s.cool = 4; }
  /** vom Podest auf eine freie Stelle am Boden springen */
  private down(s: Stray, me: Me, then: 'greet' | 'flee' | 'walk') {
    const C = this.col, a0 = Math.atan2(me.x - s.x, me.z - s.z) + (then === 'flee' ? Math.PI : 0); for (let k = 0; k < 16; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, r = 0.7 + (k % 3) * 0.3, X = s.x + Math.sin(a) * r, Z = s.z + Math.cos(a) * r; if (!this.free(X, Z) || C.solid(s.x + Math.sin(a) * r * 0.5, s.y + 0.35, s.z + Math.cos(a) * r * 0.5, 0.1)) continue; const Y = C.ground(X, Z), T = (2.4 + Math.sqrt(2.4 * 2.4 + 2 * 9.8 * Math.max(0, s.y - Y))) / 9.8; s.act.start(null); s.hop = { x: s.x, y: s.y, z: s.z, X, Y, Z, T, then }; s.st = 'hop'; s.t = 0; s.yaw = a; s.sit = 0; return; } s.cool = 6; s.st = 'perch'; s.t = 30;
  }
  update(dt: number, me: Me, cam: THREE.Camera, max: number, q: number) {
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir); let i = 0; this.me = me;
    const post = this.hideout ?? this.cast; if (post) { if (this.cast && !this.hideout && this.list[0].on && this.list[0].rig.group.visible && !(post.x === this.list[0].tx && post.z === this.list[0].tz)) { const j = this.list.findIndex((o) => !o.on || !o.rig.group.visible); if (j > 0) { const o = this.list[0]; this.list[0] = this.list[j]; this.list[j] = o; } }
      const s = this.list[0]; if (post.x !== s.tx || post.z !== s.tz || !s.on) { const w = this.hideout ? (s.on && s.who >= 0 ? s.who : 0) : TOWN.findIndex((c) => c.name === this.cast!.name); for (const o of this.list) if (o !== s && o.who === w) o.on = false; s.rig.setLook(TOWN[w]); s.act.start(null); Object.assign(s, { who: w, on: true, x: post.x, z: post.z, tx: post.x, tz: post.z, y: this.col.ground(post.x, post.z), yaw: this.hideout ? Math.random() * 6.283 : Math.atan2(me.x - post.x, me.z - post.z), v: 0, st: 'sit', sit: 1, call: 0, hop: null, path: [], friend: false }); for (let n = 0; n < 12; n++) s.act.update(0.1); s.rig.reset(this.inp(s, 0)); } s.t = 9; max = Math.max(max, 1); }
    if (this.warm) for (const s of this.list) if (!post || s !== this.list[0]) s.on = false;
    for (const s of this.list) {
      if (i++ >= max) { s.on = false; s.rig.group.visible = false; continue; } let dx = me.x - s.x, dz = me.z - s.z, d = hyp(dx, dz); if (post && s === this.list[0]) { s.rig.group.visible = d < 60; const w = wrapPi(Math.atan2(dx, dz) - s.yaw); if (!this.hideout && d < 6 && Math.abs(w) > 0.5) s.yaw = wrapPi(s.yaw + clamp(w, -1, 1) * Math.min(1, dt * 3)); s.rig.setShells(d > 10 ? 0 : d > 2.2 ? 1 : 2 + q); s.rig.caster.visible = d < 16; s.rig.update(this.inp(s, this.hideout ? Math.sin(me.x) * 0.3 : d < 14 ? clamp(w, -1.1, 1.1) : 0), dt); continue; } if (!s.on || d > 68) { s.on = s.rig.group.visible = false; if (this.warm || s.k > 0 || Math.random() < dt * 1.5) this.place(s, me, dir); continue; }
      s.act.update(dt); const who = TOWN[s.who], shy = this.shy(s), ground = !me.onTree && me.swim < 0.3; s.cool -= dt; s.t += s.st === 'hop' ? dt : -dt; if (s.call > 0 && (s.call -= dt) <= 0) { this.sound('meow', s.x, s.z, 0.82 + (s.who % 5) * 0.12); s.rig.meow(); }
      if (shy && s.st !== 'flee' && d < 8 && (me.v < 0.25 || (me.sneaking && me.v < 0.8))) { if (this.trust[s.who] === 0) this.calmHint(who.name); this.trust[s.who] = Math.min(1, this.trust[s.who] + dt / (d < 5 ? 6 : 10)); if (this.trust[s.who] === 1) { this.tamed(); s.cool = 0; } }
      if (s.st === 'hop' || s.st === 'run') { /* unten */ } else if (shy ? s.st !== 'flee' && d < (me.sneaking || me.v < 0.25 ? 1.5 : 3.6 + me.v * 0.6) : s.st !== 'greet' && s.st !== 'flee' && me.v > 5 && d < 1.6) { this.trust[s.who] = shy ? Math.max(0.01, this.trust[s.who] - 0.4) : this.trust[s.who]; if (this.up(s)) this.down(s, me, 'flee'); else { s.act.start(null); this.flee(s, me); } }
      else if (s.st === 'nap') { if (s.t < 0 || (d < 1.5 && me.v > 0.4) || !this.sunny) { s.act.start(this.up(s) ? null : 'stretch'); s.st = this.up(s) ? 'perch' : 'sit'; s.t = 4 + Math.random() * 20; } }
      else if (s.st === 'perch') { if (s.t < 0 && d > 6) this.down(s, me, 'walk'); }
      else if (!shy && s.st !== 'greet' && s.st !== 'flee' && s.cool <= 0 && d < 7.5 && me.v < 4 && ground && this.line(s.x, s.z, me.x - (dx / d) * 0.5, me.z - (dz / d) * 0.5)) { s.st = 'greet'; s.t = 14; s.said = false; }
      if (s.hop) { const h = s.hop, u = Math.min(1, s.t / h.T); s.x = h.x + (h.X - h.x) * u; s.z = h.z + (h.Z - h.z) * u; s.y = Math.max(h.Y, h.y + 2.4 * s.t - 4.9 * s.t * s.t); if (u >= 1) { s.hop = null; s.y = h.Y; s.v = 0.6; if (h.then === 'flee') this.flee(s, me); else if (h.then === 'greet') { s.st = 'greet'; s.t = 14; s.said = false; } else this.wander(s); } else { this.show(s, dt, cam, dir, q, 0); continue; } }
      let want = 0, face = s.yaw, sit = 0; const lx = me.x, lz = me.z;
      if (s.st === 'greet') { face = Math.atan2(dx, dz); const g = d - 0.62; want = g > 0.05 ? clamp(g * 1.8, 0.35, d > 2.2 ? 2.1 : 0.9) : 0; if (g < 0.25) { if (!s.said) { s.said = true; s.t = 7; this.greeted++; this.sound('chirrup', s.x, s.z, 0.9 + (s.who % 4) * 0.12); s.rig.meow(); this.hello(who.name); } sit = s.t < 5.2 ? 1 : 0; } if (s.t < 0 || !ground || d > 34) { s.cool = 45; this.wander(s); } }
      else if (s.st === 'walk' || s.st === 'flee') { const X = s.tx - s.x, Z = s.tz - s.z, r = hyp(X, Z); face = Math.atan2(X, Z); want = s.st === 'flee' ? 5 : 0.72; if (r < (s.st === 'flee' ? 0.8 : 0.25) || s.t < 0) { if (s.st === 'flee' && d < 13) this.flee(s, me); else { s.st = 'sit'; s.t = 4 + Math.random() * 10; } } }
      else if (s.st === 'run') { if (s.path.length) { while (s.pi < s.path.length - 2 && hyp(s.path[s.pi] - s.x, s.path[s.pi + 1] - s.z) < 0.7) s.pi += 2; const X = s.path[s.pi] - s.x, Z = s.path[s.pi + 1] - s.z, last = s.pi >= s.path.length - 2, r = hyp(X, Z); face = Math.atan2(X, Z); want = last && r < 0.4 ? 0 : s.pace; if (!want) { sit = 1; face = Math.atan2(dx, dz); } } else sit = 1; }
      else if (s.st === 'nap') { sit = 0; }
      else if (s.st === 'perch') { sit = s.act.k ? 0 : 1; }
      else { sit = s.act.k ? 0 : 1; if (s.t < 0) this.wander(s); }
      const turn = wrapPi(face - s.yaw), y0 = s.yaw; s.yaw = wrapPi(s.yaw + clamp(turn, -1, 1) * Math.min(1, dt * (s.st === 'flee' || s.st === 'run' ? 9 : 5))); s.rate = damp(s.rate, wrapPi(s.yaw - y0) / Math.max(dt, 1e-3), 10, dt); if (Math.abs(turn) > 1.1) want *= 0.3; s.sit = sit; s.v = damp(s.v, want, s.st === 'flee' || s.st === 'run' ? 7 : 4, dt); if (s.v < 0.03 && !want) s.v = 0;
      if (s.st !== 'nap' && s.st !== 'perch') {
      const p = { x: s.x + Math.sin(s.yaw) * s.v * dt, z: s.z + Math.cos(s.yaw) * s.v * dt }; this.col.push(p, 0.09, s.y, 0.13); dx = p.x - me.x; dz = p.z - me.z; d = hyp(dx, dz) || 1; if (d < 0.36 && Math.abs(me.y - s.y) < 0.4) { p.x += (dx / d) * (0.36 - d); p.z += (dz / d) * (0.36 - d); }
      const ok = !this.col.road.has(p.x, p.z) && this.col.shore(p.x, p.z) < 0, m = hyp(p.x - s.x, p.z - s.z); s.stuck = want > 0 && (!ok || m < s.v * dt * 0.3) ? s.stuck + dt : 0; if (ok) { s.x = p.x; s.z = p.z; } else s.v = Math.min(s.v, 0.2); if (s.stuck > 0.5) { s.stuck = 0; if (s.st === 'run') { if (s.path.length) s.pi = Math.min(s.pi + 2, s.path.length - 2); } else if (s.st === 'flee') this.flee(s, me); else { s.cool = Math.max(s.cool, 8); this.wander(s); } }
      s.y = damp(s.y, this.col.support(s.x, s.z, s.y + 0.16), 14, dt); }
      this.show(s, dt, cam, dir, q, d < 9 && s.st !== 'flee' && s.st !== 'walk' && s.st !== 'nap' && s.st !== 'run' ? clamp(wrapPi(Math.atan2(lx - s.x, lz - s.z) - s.yaw), -1.1, 1.1) : 0);
    } this.warm = false;
  }
  private show(s: Stray, dt: number, cam: THREE.Camera, dir: THREE.Vector3, q: number, look: number) {
    const dc = hyp(s.x - cam.position.x, s.z - cam.position.z), behind = (s.x - cam.position.x) * dir.x + (s.z - cam.position.z) * dir.z < -1.5; s.rig.group.visible = dc < 42 && !behind; if (!s.rig.group.visible) return;
    s.rig.setShells(dc > 13 ? 0 : dc > 6 ? 1 : 2 + q); s.rig.caster.visible = dc < 16; s.rig.update(this.inp(s, look), dt);
  }
  /** nach einem Ortswechsel sofort neu verteilen */
  refresh() { for (const s of this.list) s.on = false; this.warm = true; }
  private wander(s: Stray) { for (let k = 0; k < 14; k++) { const a = (this.shy(s) || k > 9 ? Math.random() * 6.283 : Math.atan2(this.me.x - s.x, this.me.z - s.z) + (Math.random() - 0.5) * 2.6), r = 2 + Math.random() * 7, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (this.line(s.x, s.z, x, z)) { Object.assign(s, { st: 'walk', t: 16, tx: x, tz: z }); return; } } s.st = 'sit'; s.t = 6; }
  private flee(s: Stray, me: Me) { const a0 = Math.atan2(s.x - me.x, s.z - me.z); let b = -9; for (let k = 0; k < 18; k++) { const a = a0 + (k - 8.5) * 0.3, r = 5 + Math.random() * 7, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, w = Math.cos(a - a0) * r; if (w > b && this.line(s.x, s.z, x, z)) { b = w; s.tx = x; s.tz = z; } } if (b < -8) { s.st = 'sit'; s.t = 1.2; s.cool = 3; return; } s.st = 'flee'; s.t = 5; }
  /** Strecke für den Wettlauf: 26 bis 44 m Luftlinie, über freien Boden erreichbar; Punkte x, z */
  route(x0: number, z0: number): number[] | null {
    const S = 0.6, N = 78, key = (i: number, j: number) => (i + N) * 512 + j + N, from = new Map<number, number>([[key(0, 0), -1]]), Q: [number, number][] = [[0, 0]], F = new Map<number, boolean>(), ok = (i: number, j: number) => { const k = key(i, j); let v = F.get(k); if (v === undefined) F.set(k, (v = this.free(x0 + i * S, z0 + j * S))); return v; }; const cand: [number, number, number][] = [], near: [number, number, number][] = [];
    for (let n = 0; n < Q.length && n < 9000; n++) { const [i, j] = Q[n], d = hyp(i, j) * S; if (d > 26 && d < 44) cand.push([i, j, n]); else if (d > 12 && d <= 26) near.push([i, j, n]); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = i + u, b = j + v, k = key(a, b); if (Math.abs(a) > N || Math.abs(b) > N || from.has(k) || !ok(a, b) || (u && v && (!ok(i + u, j) || !ok(i, j + v)))) continue; from.set(k, n); Q.push([a, b]); } }
    if (!cand.length) cand.push(...near.slice(-60)); /* enger Platz: kürzere Strecke */ if (!cand.length) return null; const e = cand[Math.floor(Math.random() * cand.length)], raw: number[][] = []; for (let n = e[2]; n >= 0; n = from.get(key(Q[n][0], Q[n][1]))!) raw.unshift([x0 + Q[n][0] * S, z0 + Q[n][1] * S]);
    // Ecken abkürzen, wo die gerade Linie frei ist
    const out: number[] = []; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 24); while (j > i + 1 && !this.line(raw[i][0], raw[i][1], raw[j][0], raw[j][1])) j--; out.push(...raw[j]); i = j; } return out;
  }
  /** Fluchtweg beim Fangen: weg vom Spieler, mit Haken */
  dodge(s: Stray, me: Me): number[] { const a0 = Math.atan2(s.x - me.x, s.z - me.z); let b = -9, r0 = [s.x, s.z]; for (let k = 0; k < 18; k++) { const a = a0 + (Math.random() - 0.5) * 3.6, r = 4 + Math.random() * 6, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, w = Math.cos(a - a0) * r + Math.random() * 3; if (w > b && this.line(s.x, s.z, x, z)) { b = w; r0 = [x, z]; } } return r0; }
}
