import * as THREE from 'three';
import { rgb, RGB, WHITE } from '../world/geo';
import { clamp, damp, smooth, wrapPi } from '../util';
import type { Collision } from '../collision';
import { Body, Swarm } from './swarm';
import { fineMan } from './man';
import { gear, BOT, HAIR, SKIN, TOP, manGeo, type People } from './people';
/** Schulkinder auf dem Vorplatz: frei erfunden. Unterricht und Pause wechseln (Glocke), nach 17 Uhr und nachts leer. */
type Do = 'go' | 'run' | 'talk' | 'hop' | 'sit' | 'home' | 'leave';
interface Kid { kind: number; s: number; x: number; z: number; y: number; yaw: number; v: number; vmax: number; path: number[][]; do: Do; t: number; ph: number; amp: number; sit: number; /** gleitend */ seat: number; low: number; pet: number; shy: number; cols: Float32Array; bag: Float32Array; bagOn: boolean; gone: boolean; face: number; stuck: number }
/** Knoten auf freier Fläche; 0 = Schultür im Portal, 1 = Zugang von der Prešernova */
const YARD = [[-21.7, -56.4], [-9.9, -56.4], [-24.4, -24.6], [-24.4, -20.4], [-19.6, -21.2], [-19.6, -26.4], [-12.7, -24.9], [-12.7, -32], [-19.2, -34.2], [-19.4, -38.8], [-14.0, -42], [-19.2, -43.4], [-14.9, -45.8], [-15, -50], [-30, -24.6], [-35, -24.4], [-40.4, -23], [-44, -26.5], [-13.4, -53.6], [-18.6, -47.6], [-15.2, -56.4], [-18.6, -51.8]];
/** Sitzplätze auf den Bänken: x, z, Blick */
const YSEAT = [[-11.9, -49, -1.5708], [-11.9, -48, -1.5708], [-11.9, -46.4, -1.5708], [-11.9, -41, -1.5708], [-11.9, -39.8, -1.5708], [-11.9, -38.2, -1.5708], [-39.6, -26.4, 0], [-38.4, -26.4, 0], [-36.6, -26.4, 0], [-32.6, -26.4, 0], [-31, -26.4, 0]];
/** Schule innen (x ab 3000): Wege durch Aula, Gang, Klassen, Bibliothek, Turnsaal; Bankplätze */
const o = 3000, HALL = [[0, 6], [0, -9.4], [3.4, 5.2], [3.4, -3.6], [-3, 4.6], [-3, -3.8], [7.6, 0.2], [10.6, 0.1], [10.7, -2.7], [13.8, 0.2], [13.8, 3.6], [18.6, 0.2], [20.6, 0.2], [20.6, 3.2], [26.7, 0.1], [26.7, -2.8], [31.6, 0.1], [-8, 3.8], [-11, 3.8], [-16, 3], [-21, 1], [0, -6], [-8, -9.4], [-16, -9.4]].map(([x, z]) => [x + o, z]);
const HSEAT = [[4.4, -6.5, 0], [5.6, -6.5, 0], [-4.2, 6.3, 3.1416], [-5.1, 6.3, 3.1416]].map(([x, z, a]) => [x + o, z, a]);
let N = YARD, SEAT = YSEAT;
const BAG = ['#d8463a', '#2f6fc0', '#e07ab0', '#4a9a4e', '#7a4ab0', '#e9a52c', '#26a0a8'].map(rgb), HOP = [-16.4, -46.9];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Schulglocke: Sekunden Unterricht und Pause */
const LESSON = 70, BREAK = 100;
export class Pupils {
  group = new THREE.Group(); kids: Kid[] = []; private sw: Swarm[]; private bag: Swarm; private seen: number[][] | null = null; private clock = 0; pause = true; private was = false; private warm = true; private noise = 2; snd = (_k: string, _x: number, _z: number, _g?: number) => {};
  constructor(private col: Collision, private people: People) {
    const b = new Body(); b.set(1, WHITE, [0, 0, 0, 0]).loft([[0, 1.06, -0.19, 0.13, 0.075], [0, 1.12, -0.2, 0.155, 0.095], [0, 1.36, -0.19, 0.15, 0.09], [0, 1.46, -0.17, 0.1, 0.06]], 9); b.set(1, [0.72, 0.72, 0.72]).loft([[0, 1.09, -0.29, 0.1, 0.035], [0, 1.24, -0.29, 0.1, 0.035]], 8); for (const s of [-1, 1]) b.set(0, rgb('#2a2c32')).loft([[s * 0.1, 1.4, -0.12, 0.018, 0.018], [s * 0.115, 1.475, 0.0, 0.02, 0.014], [s * 0.115, 1.38, 0.115, 0.02, 0.012], [s * 0.125, 1.18, 0.125, 0.018, 0.01], [s * 0.15, 1.1, -0.06, 0.014, 0.014]], 5); b.set(2, WHITE).quad([-0.09, 1.3, -0.292], [0.09, 1.3, -0.292], [0.09, 1.33, -0.29], [-0.09, 1.33, -0.29]);
    this.sw = [0, 1].map((k) => new Swarm(manGeo(k), people.mat, 24)); this.sw.push(...[0, 1].map((k) => new Swarm(fineMan(k), people.matF, 16, true, manGeo(k)))); this.bag = new Swarm(b.build(), people.mat, 40); this.group.add(...this.sw.map((s) => s.mesh), this.bag.mesh); }
  /** Katze ist im Haus: Kinder gehen drinnen ihren Wegen nach */ hall = false;
  setInside(on: boolean) { this.hall = on; N = on ? HALL : YARD; SEAT = on ? HSEAT : YSEAT; this.seen = null; this.kids.length = 0; this.warm = true; this.was = on; if (on) this.pause = true; }
  /** Trick „High Five“: nächstes Kind mit freiem Weg herbitten */
  call(cat: { x: number; z: number }, clear: (m: { x: number; z: number }) => boolean): Kid | null { let b: Kid | null = null, bd = 6; for (const k of this.kids) { const d = Math.hypot(k.x - cat.x, k.z - cat.z); if (d < bd && k.do !== 'leave' && k.do !== 'home' && k.do !== 'hop' && clear(k)) { bd = d; b = k; } } if (b) { for (const k of this.kids) k.pet = 0; b.pet = 7; b.shy = 0; b.sit = 0; b.t = 9; b.path = []; b.do = 'talk'; } return b; }
  private free(x: number, z: number, r = 0.26) { const g = this.col.ground(x, z); return this.col.support(x, z, g + 3, r) < g + 0.2; }
  private line(x0: number, z0: number, x1: number, z1: number, from = 0) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.35); for (let i = from; i <= n; i++) if (!this.free(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false; return true; }
  private graph() { return (this.seen ??= N.map((a, i) => N.map((_, j) => j).filter((j) => j !== i && this.line(a[0], a[1], N[j][0], N[j][1])))); }
  /** kürzester Weg über die Knoten */
  private route(x: number, z: number, to: number): number[][] | null { const G = this.graph(), D = N.map(() => 1e9), P = N.map(() => -1), open = new Set<number>(); N.forEach((n, i) => { const d = Math.hypot(n[0] - x, n[1] - z); if (d < 16 && (d < 0.4 || this.line(x, z, n[0], n[1], 3))) { D[i] = d; open.add(i); } }); while (open.size) { let u = -1; for (const i of open) if (u < 0 || D[i] < D[u]) u = i; open.delete(u); if (u === to) break; for (const j of G[u]) { const d = D[u] + Math.hypot(N[u][0] - N[j][0], N[u][1] - N[j][1]); if (d < D[j]) { D[j] = d; P[j] = u; open.add(j); } } } if (D[to] > 1e8) return null; const r: number[][] = []; for (let u = to; u >= 0; u = P[u]) r.unshift(N[u]); return r; }
  private make(at: number): Kid { const R = Math.random, cols = new Float32Array(13), kind = R() < 0.5 ? 1 : 0; cols[12] = gear(kind, R, true); [pick(TOP), pick(BOT), pick(HAIR), pick(SKIN)].map(rgb).forEach((c: RGB, k) => cols.set(c, k * 3)); const bag = new Float32Array(12).fill(1); bag.set(pick(BAG), 0); bag.set([0.95, 0.95, 0.9], 3); const x = N[at][0] + (R() - 0.5) * 0.5, z = N[at][1]; return { kind, s: 0.66 + R() * 0.2, x, z, y: this.col.ground(x, z), yaw: at ? -1.57 : 1.57, v: 0, vmax: 1.1 + R() * 0.5, path: [], do: 'go', t: 0, ph: R() * 6, amp: 0, sit: 0, seat: 0, low: 0, pet: 0, shy: R() * 8, cols, bag, bagOn: R() < 0.55, gone: false, face: 0, stuck: 0 }; }
  /** neue Beschäftigung */
  private next(k: Kid) {
    const r = Math.random(); k.sit = 0; k.stuck = 0; if (k.do === 'home' || k.do === 'leave') { k.gone = true; return; }
    const go = (i: number, d: Do, end?: number[]) => { const p = this.route(k.x, k.z, i); if (!p) { const n = N.slice(2).sort((a, b) => Math.hypot(a[0] - k.x, a[1] - k.z) - Math.hypot(b[0] - k.x, b[1] - k.z))[0]; k.path = [n]; k.do = 'go'; return; } if (end) p.push(end); k.path = p; k.do = d; };
    if (r < 0.2) { const free = SEAT.filter((s) => !this.kids.some((o) => o !== k && Math.hypot(o.x - s[0], o.z - s[1]) < 0.7 && o.do === 'sit' || o.path.at(-1) === s)); if (free.length) { const s = pick(free), i = N.reduce((b, n, j) => (j > 1 && Math.hypot(n[0] - s[0], n[1] - s[1]) < Math.hypot(N[b][0] - s[0], N[b][1] - s[1]) ? j : b), 2); return go(i, 'sit', s); } }
    if (!this.hall && r < 0.3 && !this.kids.some((o) => o !== k && o.do === 'hop')) return go(12, 'hop', HOP);
    const i = 2 + Math.floor(Math.random() * (N.length - 2)), a = Math.random() * 6.28, e = [N[i][0] + Math.cos(a) * 0.8, N[i][1] + Math.sin(a) * 0.8]; go(i, r < 0.62 ? 'run' : 'go', this.line(N[i][0], N[i][1], e[0], e[1]) ? e : undefined);
  }
  update(dt: number, cat: { x: number; z: number; y: number; v: number }, hour: number, night: number, rain: number, max: number) {
    dt = clamp(dt, 0, 0.1); for (const s of this.sw) s.begin(); this.bag.begin(); const d0 = Math.hypot(cat.x + 24, cat.z + 34), on = this.hall || d0 < 110 && this.col.support(-16.2, -43.6, 9, 0.1) > this.col.ground(-16.2, -43.6) + 0.3; if (!on) { this.kids.length = 0; this.warm = true; for (const s of this.sw) s.end(); this.bag.end(); return; }
    const open = this.hall || hour >= 7 && hour < 17 && night < 0.6; this.clock += dt; if (open && !this.hall && this.clock > (this.pause ? BREAK : LESSON)) { this.clock = 0; this.pause = !this.pause; this.snd('school', -21, -36, 1); } if (open && !this.was) { this.pause = true; this.clock = 0; if (!this.warm && !this.hall) this.snd('school', -21, -36, 1); } if (!open && this.was) for (const k of this.kids) { const p = this.route(k.x, k.z, 1); k.sit = 0; if (p) { k.path = p; k.do = 'leave'; k.bagOn = true; } else k.gone = true; } this.was = open;
    const want = !open ? 0 : Math.round(max * (this.pause ? 1 : 0.2) * (1 - 0.7 * rain)), K = this.kids; if (this.warm) { for (let i = 0; i < want; i++) { const k = this.make(2 + Math.floor(Math.random() * (N.length - 2))); this.next(k); K.push(k); } this.warm = false; }
    if (K.length < want && Math.random() < dt * 1.4) { const k = this.make(Math.random() < (hour < 8.2 ? 0.9 : 0.12) ? 1 : 0); if (Math.hypot(k.x - cat.x, k.z - cat.z) > 1.2) { if (k.x > -12 && !this.hall) k.bagOn = true; this.next(k); K.push(k); } } let over = open ? K.filter((k) => k.do !== 'home').length - want : 0;
    for (const k of K) if (over > 0 && k.do !== 'home' && k.do !== 'leave' && k.pet <= 0 && Math.random() < dt * 0.6) { const p = this.route(k.x, k.z, 0); if (p) { k.path = p; k.do = 'home'; k.sit = 0; over--; } }
    const P = this.people; for (const k of K) {
      const dx = cat.x - k.x, dz = cat.z - k.z, d = Math.hypot(dx, dz); let v = 0, face = k.yaw, hop = 0; k.shy -= dt;
      // Katze: stehen bleiben, schauen, bei ruhiger Katze hinhocken und streicheln
      if (k.pet <= 0 && k.shy < 0 && !k.sit && P.calm > 1.2 && !P.hand && d < 3.2 && d > 0.4 && Math.abs(cat.y - k.y) < 0.3 && k.do !== 'leave' && !K.some((o) => o.pet > 0) && !P.men.some((m) => m.pet > 0)) { k.shy = 5; if (Math.random() < 0.7) k.pet = 7; }
      const near = d < 1.7 && k.do !== 'hop'; if (k.pet > 0) { k.pet -= dt; face = Math.atan2(dx, dz); const g = d - 0.62 * (0.55 + 0.45 * k.s); const ask = P.guest === k; if (P.calm <= 0 || d > (ask ? 7 : 3.6)) k.pet = 0; else if (g > 0.04 && k.low < 0.1) { v = Math.min(ask ? 1.7 : 0.8, g * 2 + 0.15); k.pet = Math.max(k.pet, 6); } const dn = k.pet > 0.7 && g < 0.08 ? 1 : 0; k.low = damp(k.low, dn, 4.5, dt); if (k.low > 0.75 && dn) { P.hand = { x: cat.x, y: cat.y, z: cat.z }; k.ph += dt * 4.4; } if (k.pet <= 0) k.shy = 30; }
      else { k.low = damp(k.low, 0, 5, dt); const q = k.path[0];
        if (q) { const X = q[0] - k.x, Z = q[1] - k.z, D = Math.hypot(X, Z); face = Math.atan2(X, Z); v = k.do === 'run' ? 2.9 : k.vmax; if (k.do !== 'run') v = Math.min(v, 0.5 + D * 1.6); if (D < (k.path.length > 1 ? 0.45 : 0.14)) { k.path.shift(); if (!k.path.length) { if (k.do === 'sit') { k.sit = 1; const s = SEAT.find((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < 0.01)!; k.face = s[2]; k.t = 14 + Math.random() * 22; } else if (k.do === 'hop') k.t = 9; else if (k.do === 'home' || k.do === 'leave') k.gone = true; else { k.t = 1 + Math.random() * 9; k.do = 'talk'; const o = K.filter((e) => e !== k && Math.hypot(e.x - k.x, e.z - k.z) < 3)[0]; k.face = o ? Math.atan2(o.x - k.x, o.z - k.z) : Math.random() * 6.28; } } } if (near && v) { v = 0; face = Math.atan2(dx, dz); k.stuck += dt; if (k.stuck > 4) v = d > 0.6 ? 0.7 : 0; } }
        else { k.t -= dt; face = near && !k.sit ? Math.atan2(dx, dz) : k.face; if (k.do === 'hop') { const u = 1 - k.t / 9, w = u < 0.5 ? u * 2 : 2 - u * 2; hop = Math.abs(Math.sin(w * 7 * Math.PI)) * 0.16; k.z = HOP[1] - w * 4.8; k.x = HOP[0]; face = u < 0.5 ? Math.PI : 0; } if (k.t <= 0) { this.next(k); } } }
      // einander und der Katze ausweichen
      if (v > 0) for (const o of K) { if (o === k) continue; const a = o.x - k.x, b = o.z - k.z, D = Math.hypot(a, b); if (D < 0.75 && D > 0.01 && a * Math.sin(face) + b * Math.cos(face) > 0) { face += 0.9; v *= 0.7; break; } }
      if (!k.sit) for (const o of K) { if (o === k || o.sit) continue; const a = k.x - o.x, b = k.z - o.z, D = Math.hypot(a, b); if (D < 0.5 && D > 0.001) { const q = ((0.5 - D) * dt * 2) / D, X = k.x + a * q, Z = k.z + b * q; if (this.free(X, Z, 0.16)) { k.x = X; k.z = Z; } } }
      const w = wrapPi(face - k.yaw); k.yaw = wrapPi(k.yaw + clamp(w, -1.2, 1.2) * dt * (k.do === 'run' ? 8 : 6)); k.v = damp(k.v, Math.abs(w) > 1.1 ? v * 0.25 : v, 6, dt); const st = k.v * dt, X = k.x + Math.sin(k.yaw) * st, Z = k.z + Math.cos(k.yaw) * st; if (st > 0 && !k.sit) { if ((Math.hypot(cat.x - X, cat.z - Z) > 0.42 || Math.hypot(cat.x - X, cat.z - Z) > d) && (this.free(X, Z, 0.16) || !this.free(k.x, k.z, 0.16) || k.path.length < 2)) { k.x = X; k.z = Z; } else { k.v = 0; if ((k.stuck += dt) > 3) { k.path = []; k.do = k.do === 'home' || k.do === 'leave' ? k.do : 'talk'; k.t = 0.1; } } }
      k.y = damp(k.y, this.col.ground(k.x, k.z), 14, dt); k.ph += (st * 4.4) / k.s; k.amp = damp(k.amp, clamp(k.v / (1.15 * k.s), 0, 1.5), 7, dt); k.seat = damp(k.seat, k.sit, 6, dt); const bob = k.sit ? 0 : Math.abs(Math.cos(k.ph)) * 0.02 * k.amp - 0.02 * k.amp, y = k.y + bob + hop - (k.seat > 0.01 ? (0.87 * k.s - 0.45) * k.seat : 0.4 * k.s * k.low), an = k.seat > 0.01 ? k.seat : k.low > 0.01 ? k.low + smooth(0.3, 1, k.low) : 0;
      this.sw[k.kind + (P.fine && d < P.nah ? 2 : 0)].put(k.x, y, k.z, k.yaw, k.s, k.ph, k.amp, an, 1.26, k.cols); if (k.bagOn) this.bag.put(k.x, y, k.z, k.yaw, k.s, 0, 0, an, 1, k.bag);
    }
    if (K.some((k) => k.gone)) this.kids = K.filter((k) => !k.gone); for (const s of this.sw) s.end(); this.bag.end();
    if ((this.noise -= dt) < 0 && K.length > 2) { const k = pick(K); this.noise = 0.5 + Math.random() * (24 / K.length); this.snd('kid', k.x, k.z, k.do === 'run' ? 1 : 0.6); }
  }
}
