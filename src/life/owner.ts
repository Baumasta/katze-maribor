import * as THREE from 'three';
import type { Cat } from '../cat/cat';
import { rgb } from '../world/geo';
import { clamp, hyp, wrapPi } from '../util';
import type { Own, Seat } from './people';
import type { Toys } from './toys';
/** Besitzerin der Katze (frei erfunden, ohne Namen): wartet im Hausflur von Nr. 24, stellt den Napf hin und streichelt.
 *  Sie ist ein fester Platz in `People` (Seat mit `own`); hier steht nur, was sie tut. Lage im Raum: x0/z0 = Nullpunkt des Hauses. */
const cols = () => { const c = new Float32Array(13); ['#c9657a', '#3c5474', '#7b5230', '#e3b08c'].forEach((h, i) => c.set(rgb(h), i * 3)); c[12] = 128; return c; };
export const lady = (id: number, x: number, z: number, y: number, yaw: number): Seat & { own: Own } => ({ id, x, z, y, yaw, up: true, any: true, own: { kind: 3, s: 0.96, girth: 2.96, age: 0.12, cols: cols(), low: 0, hand: false, go: 0 } });
/** Abstand zur Katze beim Streicheln */ export const NEAR = 0.76 * (0.55 + 0.45 * 0.96);
type St = 'wait' | 'bring' | 'eat' | 'pet';
export class Owner {
  seat: Seat & { own: Own }; st: St = 'wait'; /** bekommt die Katze jetzt einen vollen Napf? */ want = () => true; /** aufgefressen */ fed = () => {}; private t = 0; private met = false; private done = false; private ate = 0; private still = 0; private rest = 0; private bowl: THREE.Object3D; private food: THREE.Object3D;
  /** Platz des Napfs */ private readonly F: number[]; private readonly H: number[];
  constructor(private x0: number, private z0: number, bowl: THREE.Object3D, food: THREE.Object3D, private toys: Toys) { this.H = [x0 + 2.64, z0 - 0.4]; this.F = [x0 + 2.12, z0 - 0.3]; this.seat = lady(27000, this.H[0], this.H[1], 0, -Math.PI / 2); this.bowl = bowl; this.food = food; bowl.visible = false; }
  /** im Flur, auf ihrer Höhe */ private here(c: Cat) { return c.y < 0.6 && c.x < this.x0 + 5.1; }
  private walk(x: number, z: number, dt: number, near = 0.03) { const s = this.seat, dx = x - s.x, dz = z - s.z, d = hyp(dx, dz); if (d < near) return true; if (s.own.low > 0) { s.own.low = 0; return false; } const v = Math.min(0.8 * dt, d); s.x += (dx / d) * v; s.z += (dz / d) * v; s.own.go += v; this.turn(d > 0.25 ? Math.atan2(dx, dz) : s.yaw, dt); return false; }
  private turn(a: number, dt: number) { const s = this.seat; s.yaw = wrapPi(s.yaw + clamp(wrapPi(a - s.yaw), -1, 1) * Math.min(1, dt * 5)); }
  private go(st: St) { this.st = st; this.t = 0; }
  update(dt: number, cat: Cat) {
    const s = this.seat, o = s.own, dx = cat.x - s.x, dz = cat.z - s.z, d = hyp(dx, dz), here = this.here(cat); this.t += dt; this.rest -= dt; this.still = here && cat.v < 0.08 && cat.mode === 'ground' ? this.still + dt : 0; o.hand = false;
    if (!here) { if (this.st !== 'eat') { if (this.st !== 'wait') this.go('wait'); if (this.t > 1.5 && this.walk(this.H[0], this.H[1], dt)) this.turn(-Math.PI / 2, dt); } o.low = 0; return; }
    if (this.st === 'wait') { o.low = 0; this.turn(Math.atan2(dx, dz), dt); if (!this.met) { if (this.t < 0.7) return; this.met = true; this.toys.tell(this.want() ? 'oHungry' : 'oHello'); }
      if (!this.done && this.want()) this.go('bring'); else if (this.rest < 0 && this.still > 0.8) this.go('pet'); return; }
    if (this.st === 'bring') { /* hinhocken, dabei kommt der Napf aus der Hand auf den Boden */
      if (!this.bowl.visible) { if (!this.walk(this.H[0], this.H[1], dt)) { this.t = 0; return; } o.low = 1; this.turn(Math.atan2(this.F[0] - s.x, this.F[1] - s.z), dt); if (this.t > 0.55) { this.bowl.visible = this.food.visible = true; this.t = 0; } return; }
      const k = Math.min(1, this.t / 0.6), e = k * k * (3 - 2 * k); this.bowl.position.y = 0.34 * (1 - e); if (k >= 1) { this.toys.snd('soft', this.F[0], this.F[1], 0.8); this.ate = 0; this.go('eat'); } return; }
    if (this.st === 'eat') { /* Hinlaufen genügt: nahe beim Napf frisst die Katze von selbst */
      const bx = this.F[0] - cat.x, bz = this.F[1] - cat.z, b = hyp(bx, bz), A = cat.actor; /* sie bleibt hocken und schaut zu, solange die Katze da ist: so ist ihr Gesicht im Bild */ if (b > 2.2) o.low = 0; else if (b < 1.6) o.low = 1; this.turn(Math.atan2(dx, dz) - 0.3 * o.low, dt);
      if (A.k === 'eat') { this.ate += dt; const q = clamp(1 - this.ate / 4.2, 0.02, 1); this.food.scale.set(0.35 + 0.65 * q, q, 0.35 + 0.65 * q); } else if (this.t > 0.7 && b < 1.5 && cat.mode === 'ground' && !A.lock && (this.still > 0.25 || b < 0.5) && this.ate < 4.2 && cat.act('eat')) { const a = b > 0.05 ? Math.atan2(bx, bz) : cat.yaw; cat.align = { x: this.F[0] - Math.sin(a) * 0.285, z: this.F[1] - Math.cos(a) * 0.285, yaw: a }; this.toys.snd('lick', cat.x, cat.z, 0.7); }
      if (this.ate >= 4.2 && A.k !== 'eat') { this.done = true; this.food.visible = false; this.fed(); this.still = 0; if (Math.abs(d - NEAR) > 0.1) o.low = 0; this.go('pet'); } return; }
    // streicheln: neben die Katze gehen, hinhocken; steht sie auf und geht, steht auch die Besitzerin wieder auf
    if (this.t > 11 || (cat.v > 0.3 && this.t > 0.4) || d > 3.4) { o.low = 0; this.rest = this.t > 11 ? 9 : 1.5; this.go('wait'); return; }
    if (!o.low) { const a0 = Math.atan2(-dx, -dz); let X = s.x, Z = s.z; for (let i = 0; i < 16; i++) { const a = a0 + Math.ceil(i / 2) * 0.4 * (i % 2 ? 1 : -1), x = cat.x + Math.sin(a) * NEAR, z = cat.z + Math.cos(a) * NEAR; if (x > this.x0 + 0.75 && x < this.x0 + 4.6 && z > this.z0 - 0.95 && z < this.z0 + 0.72 && !(this.bowl.visible && hyp(x - this.F[0], z - this.F[1]) < 0.3)) { X = x; Z = z; break; } } if (!this.walk(X, Z, dt, 0.05)) return; const a = Math.atan2(dx, dz) - 0.3; this.turn(a, dt); if (Math.abs(wrapPi(a - s.yaw)) < 0.2) o.low = 1; return; }
    this.turn(Math.atan2(dx, dz) - 0.3, dt); o.hand = true;
  }
}
/** Begrüßung vor dem Haus, nur beim allerersten Spielstart: sie hockt neben der Katze, streichelt, geht dann hinein */
export class Welcome {
  seat: Seat & { own: Own }; /** Sprechfeld noch offen */ talk = true; private t = 0; /** erst am Gehsteig entlang bis vor das Gartentor, dann gerade zur Tür */ private gate = false;
  constructor(cat: Cat, private ground: (x: number, z: number) => number, private door: { x: number; z: number }) { const a = Math.atan2(door.x - cat.x, door.z - cat.z) + 0.25, x = cat.x + Math.sin(a) * NEAR, z = cat.z + Math.cos(a) * NEAR; this.seat = lady(27001, x, z, ground(x, z), a + Math.PI - 0.3); this.seat.own.low = 1; }
  /** false = sie ist im Haus */
  update(dt: number, cat: Cat): boolean {
    const s = this.seat, o = s.own, d = hyp(cat.x - s.x, cat.z - s.z); if (this.talk) { o.hand = d < 1.1; if (d > 2.4) this.talk = false; return true; }
    o.hand = false; o.low = 0; if ((this.t += dt) < 0.8) return true; const G = this.gate ? this.door : { x: this.door.x - 5.4, z: this.door.z }, dx = G.x - s.x, dz = G.z - s.z, r = hyp(dx, dz); if (this.t > 25 || (this.gate && r < 0.3)) return false; if (r < 0.25) { this.gate = true; return true; }
    const w = wrapPi(Math.atan2(dx, dz) - s.yaw), v = Math.abs(w) > 0.6 ? 0 : Math.min(1.15 * dt, r); s.yaw = wrapPi(s.yaw + clamp(w, -1, 1) * Math.min(1, dt * 5)); s.x += (dx / r) * v; s.z += (dz / r) * v; o.go += v; const y = this.ground(s.x, s.z); s.y += (y - s.y) * Math.min(1, dt * 12); return true;
  }
}
