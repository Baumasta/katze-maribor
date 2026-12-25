import * as THREE from 'three';
import { buildCatGeometry } from '../cat/model';
import { CatRig, RigIn } from '../cat/rig';
import type { Look } from '../cat/look';
import { CURB, Collision } from '../collision';
import { clamp, damp, wrapPi } from '../util';
/** Andere Katzen der Stadt (erfunden): zutrauliche kommen grüßen, scheue laufen weg. Höchstens drei zugleich im Umkreis. */
const TOWN: (Look & { shy: boolean })[] = [['Mimi', 'red', 'amber', 'blue', 0], ['Muri', 'black', 'green', 'none', 1], ['Bela', 'white', 'blue', 'red', 0], ['Lisa', 'calico', 'copper', 'none', 0], ['Maks', 'tuxedo', 'green', 'yellow', 0], ['Tiger', 'tabby', 'amber', 'none', 1], ['Žuža', 'red', 'copper', 'none', 1], ['Felix', 'black', 'amber', 'green', 0], ['Pika', 'tuxedo', 'blue', 'none', 1], ['Luna', 'calico', 'green', 'red', 0]].map(([name, coat, eyes, collar, shy]) => ({ name, coat, eyes, collar, shy: !!shy }) as Look & { shy: boolean });
interface Stray { rig: CatRig; who: number; on: boolean; x: number; y: number; z: number; yaw: number; v: number; rate: number; st: 'sit' | 'walk' | 'greet' | 'flee'; t: number; tx: number; tz: number; sit: number; cool: number; said: boolean; call: number; stuck: number }
export interface Me { x: number; y: number; z: number; v: number; onTree?: unknown; swim: number }
export class Strays {
  /** Versteck im Minispiel: dort sitzt die erste Katze still */ hideout: { x: number; z: number } | null = null; get hidden() { return this.hideout && this.list[0].on ? this.list[0] : null; }
  group = new THREE.Group(); list: Stray[] = []; greeted = 0; private warm = true; private me = { x: 0, z: 0 };
  constructor(private col: Collision, private sound: (k: 'meow' | 'chirrup', x: number, z: number, p: number) => void, private hello: (name: string) => void) {
    const g = buildCatGeometry(0.0066); for (let i = 0; i < 3; i++) { const rig = new CatRig(col, g); rig.group.visible = false; this.group.add(rig.group); this.list.push({ rig, who: -1, on: false, x: 0, y: 0, z: 0, yaw: 0, v: 0, rate: 0, st: 'sit', t: 0, tx: 0, tz: 0, sit: 1, cool: 0, said: false, call: 0, stuck: 0 }); }
  }
  private free(x: number, z: number) { const C = this.col, g = C.terrain(x, z); return !C.road.has(x, z) && C.shore(x, z) < 0 && C.deck(x, z) === null && Math.abs(C.support(x, z, g + 3, 0.2) - g - CURB) < 0.06; }
  private line(ax: number, az: number, bx: number, bz: number) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.35); for (let i = 1; i <= n; i++) if (!this.free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; }
  private place(s: Stray, me: Me, cam: THREE.Vector3) {
    for (let k = 0; k < 12; k++) { const a = Math.random() * 6.283, d = this.warm ? 9 + Math.random() * 30 : 24 + Math.random() * 28, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if ((!this.warm && d < 42 && Math.sin(a) * cam.x + Math.cos(a) * cam.z > 0.2) || !this.free(x, z)) continue; let w = 0; do w = Math.floor(Math.random() * TOWN.length); while (this.list.some((o) => o.on && o.who === w)); s.rig.setLook(TOWN[w]); Object.assign(s, { who: w, on: true, x, z, y: this.col.ground(x, z), yaw: Math.random() * 6.283, v: 0, st: 'sit', t: 1 + Math.random() * 5, sit: 1, cool: 0, said: false, call: 0 }); s.rig.reset(this.inp(s, 0)); return; }
  }
  private inp(s: Stray, ly: number): RigIn { return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, v: s.v, vy: 0, yawRate: s.rate, mode: 'ground', modeT: 1, sneak: 0, sit: s.sit, lookYaw: ly, lookPitch: 0, swim: 0, shake: 0 }; }
  /** Antwort auf ein Miauen */
  hear(me: Me) { for (const s of this.list) { const d = Math.hypot(s.x - me.x, s.z - me.z); if (!s.on || d > 32) continue; s.call = 0.7 + Math.random() * 0.7; if (!TOWN[s.who].shy && s.st !== 'flee' && d > 1) { s.st = 'greet'; s.t = 25; s.said = false; s.cool = 0; } } }
  update(dt: number, me: Me, cam: THREE.Camera, max: number, q: number) {
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir); let i = 0; this.me = me;
    { const h = this.hideout, s = this.list[0]; if (h) { if (h.x !== s.tx || h.z !== s.tz || !s.on) { const w = s.on && s.who >= 0 ? s.who : 0; s.rig.setLook(TOWN[w]); Object.assign(s, { who: w, on: true, x: h.x, z: h.z, tx: h.x, tz: h.z, y: this.col.ground(h.x, h.z), yaw: Math.random() * 6.283, v: 0, st: 'sit', sit: 1, call: 0 }); s.rig.reset(this.inp(s, 0)); } s.t = 9; max = Math.max(max, 1); } }
    for (const s of this.list) {
      if (i++ >= max) { s.on = false; s.rig.group.visible = false; continue; } let dx = me.x - s.x, dz = me.z - s.z, d = Math.hypot(dx, dz); if (this.hideout && s === this.list[0]) { s.rig.group.visible = d < 60; s.rig.update(this.inp(s, Math.sin(me.x) * 0.3), dt); continue; } if (!s.on || d > 68) { s.on = s.rig.group.visible = false; if (this.warm || Math.random() < dt * 1.5) this.place(s, me, dir); continue; }
      const who = TOWN[s.who], ground = !me.onTree && me.swim < 0.3; s.cool -= dt; s.t -= dt; if (s.call > 0 && (s.call -= dt) <= 0) { this.sound('meow', s.x, s.z, 0.82 + (s.who % 5) * 0.12); s.rig.meow(); }
      if (who.shy ? s.st !== 'flee' && d < 3.6 + me.v * 0.6 : s.st !== 'greet' && s.st !== 'flee' && me.v > 5 && d < 1.6) this.flee(s, me); else if (!who.shy && s.st !== 'greet' && s.st !== 'flee' && s.cool <= 0 && d < 7.5 && me.v < 4 && ground && this.line(s.x, s.z, me.x - (dx / d) * 0.5, me.z - (dz / d) * 0.5)) { s.st = 'greet'; s.t = 14; s.said = false; }
      let want = 0, face = s.yaw, sit = 0; const lx = me.x, lz = me.z;
      if (s.st === 'greet') { face = Math.atan2(dx, dz); const g = d - 0.62; want = g > 0.05 ? clamp(g * 1.8, 0.35, d > 2.2 ? 2.1 : 0.9) : 0; if (g < 0.25) { if (!s.said) { s.said = true; s.t = 7; this.greeted++; this.sound('chirrup', s.x, s.z, 0.9 + (s.who % 4) * 0.12); s.rig.meow(); this.hello(who.name); } sit = s.t < 5.2 ? 1 : 0; } if (s.t < 0 || !ground || d > 34) { s.cool = 45; this.wander(s); } }
      else if (s.st === 'walk' || s.st === 'flee') { const X = s.tx - s.x, Z = s.tz - s.z, r = Math.hypot(X, Z); face = Math.atan2(X, Z); want = s.st === 'flee' ? 5 : 0.72; if (r < (s.st === 'flee' ? 0.8 : 0.25) || s.t < 0) { if (s.st === 'flee' && d < 13) this.flee(s, me); else { s.st = 'sit'; s.t = 4 + Math.random() * 10; } } }
      else { sit = 1; if (s.t < 0) this.wander(s); }
      const turn = wrapPi(face - s.yaw), y0 = s.yaw; s.yaw = wrapPi(s.yaw + clamp(turn, -1, 1) * Math.min(1, dt * (s.st === 'flee' ? 9 : 5))); s.rate = damp(s.rate, wrapPi(s.yaw - y0) / Math.max(dt, 1e-3), 10, dt); if (Math.abs(turn) > 1.1) want *= 0.3; s.sit = sit; s.v = damp(s.v, want, s.st === 'flee' ? 7 : 4, dt); if (s.v < 0.03 && !want) s.v = 0;
      const p = { x: s.x + Math.sin(s.yaw) * s.v * dt, z: s.z + Math.cos(s.yaw) * s.v * dt }; this.col.push(p, 0.09, s.y, 0.13); dx = p.x - me.x; dz = p.z - me.z; d = Math.hypot(dx, dz) || 1; if (d < 0.36 && Math.abs(me.y - s.y) < 0.4) { p.x += (dx / d) * (0.36 - d); p.z += (dz / d) * (0.36 - d); }
      const ok = !this.col.road.has(p.x, p.z) && this.col.shore(p.x, p.z) < 0, m = Math.hypot(p.x - s.x, p.z - s.z); s.stuck = want > 0 && (!ok || m < s.v * dt * 0.3) ? s.stuck + dt : 0; if (ok) { s.x = p.x; s.z = p.z; } else s.v = Math.min(s.v, 0.2); if (s.stuck > 0.5) { s.stuck = 0; if (s.st === 'flee') this.flee(s, me); else { s.cool = Math.max(s.cool, 8); this.wander(s); } }
      s.y = damp(s.y, this.col.support(s.x, s.z, s.y + 0.16), 14, dt); const dc = Math.hypot(s.x - cam.position.x, s.z - cam.position.z), behind = (s.x - cam.position.x) * dir.x + (s.z - cam.position.z) * dir.z < -1.5; s.rig.group.visible = dc < 42 && !behind; if (!s.rig.group.visible) continue;
      s.rig.setShells(dc > 13 ? 0 : dc > 6 ? 1 : 2 + q); s.rig.caster.visible = dc < 16; s.rig.update(this.inp(s, d < 9 && s.st !== 'flee' && s.st !== 'walk' ? clamp(wrapPi(Math.atan2(lx - s.x, lz - s.z) - s.yaw), -1.1, 1.1) : 0), dt);
    } this.warm = false;
  }
  /** nach einem Ortswechsel sofort neu verteilen */
  refresh() { for (const s of this.list) s.on = false; this.warm = true; }
  private wander(s: Stray) { for (let k = 0; k < 14; k++) { const a = (TOWN[s.who].shy || k > 9 ? Math.random() * 6.283 : Math.atan2(this.me.x - s.x, this.me.z - s.z) + (Math.random() - 0.5) * 2.6), r = 2 + Math.random() * 7, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (this.line(s.x, s.z, x, z)) { Object.assign(s, { st: 'walk', t: 16, tx: x, tz: z }); return; } } s.st = 'sit'; s.t = 6; }
  private flee(s: Stray, me: Me) { const a0 = Math.atan2(s.x - me.x, s.z - me.z); let b = -9; for (let k = 0; k < 18; k++) { const a = a0 + (k - 8.5) * 0.3, r = 5 + Math.random() * 7, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, w = Math.cos(a - a0) * r; if (w > b && this.line(s.x, s.z, x, z)) { b = w; s.tx = x; s.tz = z; } } if (b < -8) { s.st = 'sit'; s.t = 1.2; s.cool = 3; return; } s.st = 'flee'; s.t = 5; }
}
