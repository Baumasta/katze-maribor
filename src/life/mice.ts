import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Fx } from './fx';
import { rgb, WHITE } from '../world/geo';
import { clamp, damp, wrapPi } from '../util';
import { Body, Swarm, swarmMaterial } from './swarm';
/** Mäuse: trippeln um ihr Loch (Hausmauer, Baumfuß, Tonne), schnuppern, fliehen bei Lärm. Gefangene werden kurz gehalten und laufen davon. */
export const MICE = ['grey', 'brown', 'white', 'spot', 'gold'] as const; export type MouseKind = (typeof MICE)[number];
export const MOUSE_PTS: Record<MouseKind, number> = { grey: 10, brown: 15, spot: 20, white: 25, gold: 100 };
const COLS: Record<MouseKind, string[]> = { grey: ['#8d8a87', '#c9c4bd', '#d7a49b', '#8d8a87'], brown: ['#8a5f3c', '#e4d5bd', '#d7a08c', '#8a5f3c'], white: ['#f1ece4', '#fbf8f2', '#eeb0ab', '#f1ece4'], spot: ['#f0eae0', '#fbf8f2', '#dfa39a', '#4a3a30'], gold: ['#f0b226', '#ffe08a', '#f7c9a0', '#f0b226'] };
type St = 'sniff' | 'run' | 'flee' | 'in' | 'held';
interface Mouse { k: MouseKind; x: number; y: number; z: number; yaw: number; v: number; st: St; t: number; hx: number; hz: number; hy: number; hn: number; wall: boolean; fear: number; up: number; ph: number; tx: number; tz: number; cols: Float32Array; away: boolean; tries: number }
export class Mice {
  group = new THREE.Group(); list: Mouse[] = []; private sw: Swarm; private holes: Swarm; private time = 0; /** Mausejagd: mehr Mäuse, näher */ rush = false; held: Mouse | null = null; onCatch = (_k: MouseKind) => {}; onMiss = () => {}; onSqueak = (_x: number, _z: number) => {}; private scan = 0;
  constructor(private city: City, private fx: Fx) {
    const b = new Body(), leg = (y: number, z: number, ph: number) => [y, z, 0.9, ph]; b.set(1).loft([[0, 0.021, -0.043, 0.006, 0.006], [0, 0.024, -0.034, 0.0165, 0.016], [0, 0.026, -0.016, 0.0205, 0.021], [0, 0.0245, 0.006, 0.0175, 0.018], [0, 0.0255, 0.022, 0.0135, 0.0135], [0, 0.025, 0.036, 0.0095, 0.0095], [0, 0.0225, 0.047, 0.0045, 0.0045]], 9); b.set(4).ball([0, 0.036, -0.018], [0.0145, 0.0125, 0.017], 8, 5); b.set(2).ball([0, 0.0155, -0.006], [0.0145, 0.0095, 0.029], 8, 5);
    for (const s of [-1, 1]) { b.set(3).ball([s * 0.0105, 0.0405, 0.018], [0.0088, 0.0095, 0.0024], 8, 5); b.set(1).ball([s * 0.0108, 0.0408, 0.0166], [0.01, 0.0108, 0.0024], 8, 5); b.set(0, rgb('#120e0d')).ball([s * 0.0079, 0.0305, 0.0345], [0.0028, 0.0032, 0.003], 6, 4); for (const [z, p] of [[0.017, 0], [-0.024, 3.14]]) b.set(3, WHITE, leg(0.014, z, p + (s > 0 ? 3.14 : 0))).loft([[s * 0.0105, 0.013, z, 0.0042, 0.0042], [s * 0.0115, 0.0035, z + 0.002, 0.0026, 0.0026], [s * 0.0115, 0.002, z + 0.009, 0.0022, 0.0018]], 5); b.set(0, rgb('#efe9df')); for (let i = 0; i < 2; i++) b.tri([s * 0.004, 0.0235, 0.044], [s * 0.004, 0.0229, 0.044], [s * 0.021, 0.027 - i * 0.008, 0.038]); }
    b.set(3).ball([0, 0.0232, 0.0505], [0.0026, 0.0023, 0.0022], 6, 4); b.set(3, WHITE, [0.02, -0.04, 0, 7]).loft([[0, 0.02, -0.04, 0.0032, 0.0032], [0, 0.014, -0.055, 0.0026, 0.0026], [0, 0.009, -0.075, 0.0021, 0.0021], [0, 0.007, -0.095, 0.0016, 0.0016], [0, 0.008, -0.115, 0.0008, 0.0008]], 5);
    // an: x Laufphase, y Laufstärke, z aufgerichtet, w Schwanz
    this.sw = new Swarm(b.build(), swarmMaterial('if(j1.w>6.5){ float d=max(0.,-.04-P.z); P.x+=sin(an.w+d*48.)*d*.5; } else if(j1.z>0.) P=rx(P,vec3(0.,j1.xy),-sin(an.x+j1.w)*.8*an.y); if(j1.w<6.5) P=rx(P,vec3(0.,.014,-.03),-an.z*1.15*smoothstep(-.034,.01,P.z));'), 16);
    const h = new Body(); h.set(0, rgb('#120f0d')); const n = 10, R = 0.052; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, c = ((i + 1) / n) * Math.PI; h.tri([0, 0, 0.004], [Math.cos(a) * R, Math.sin(a) * R * 1.25, 0.004], [Math.cos(c) * R, Math.sin(c) * R * 1.25, 0.004]); } h.set(0, rgb('#6d6459')); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, c = ((i + 1) / n) * Math.PI, p = (w: number, r: number, z: number): [number, number, number] => [Math.cos(w) * r, Math.sin(w) * r * 1.25, z]; h.quad(p(a, R, 0.007), p(a, R * 1.17, 0.003), p(c, R * 1.17, 0.003), p(c, R, 0.007)); }
    this.holes = new Swarm(h.build(), swarmMaterial(''), 16, false); this.group.add(this.sw.mesh, this.holes.mesh);
  }
  private free(x: number, z: number, r = 0.12) { const C = this.city.col, g = C.ground(x, z); return C.shore(x, z) < 0 && C.deck(x, z) === null && !C.road.has(x, z) && C.support(x, z, g + 3, r) < g + 0.02; }
  /** Platz für ein Loch im Ring um die Katze: Fuß einer Mauer oder eines Stamms */
  private nest(cat: Cat): [number, number, number, boolean] | null {
    const C = this.city.col, w = Math.random() * 6.283, d = this.rush ? 4 + Math.random() * 13 : 9 + Math.random() * 24, x = cat.x + Math.sin(w) * d, z = cat.z + Math.cos(w) * d; if (!this.free(x, z, 0.2)) return null;
    const tr = C.trunk(x, z, 2.5); if (tr) { const a = Math.atan2(x - tr.x, z - tr.z), r = tr.r0 * 1.5 + 0.03, q = [tr.x + Math.sin(a) * r, tr.z + Math.cos(a) * r]; return this.free(q[0] + Math.sin(a) * 0.3, q[1] + Math.cos(a) * 0.3) ? [q[0], q[1], a, false] : null; }
    for (let k = 0; k < 8; k++) { const a = k * 0.785, sx = Math.sin(a), sz = Math.cos(a); for (let s = 0.2; s < 3; s += 0.2) { const X = x + sx * s, Z = z + sz * s, g = C.ground(X, Z); if (!C.solid(X, g + 0.5, Z, 0.03)) continue; const p = { x: x + sx * (s - 0.2), z: z + sz * (s - 0.2) }, q = { ...p }; if (!C.push(q, 0.4, g, 0.1)) break; const n = Math.atan2(q.x - p.x, q.z - p.z), e = { ...p }; for (let i = 0; i < 30; i++) { const nx = e.x - Math.sin(n) * 0.01, nz = e.z - Math.cos(n) * 0.01; if (C.solid(nx, g + 0.3, nz, 0.012)) break; e.x = nx; e.z = nz; } return this.free(e.x + Math.sin(n) * 0.35, e.z + Math.cos(n) * 0.35) && C.solid(e.x - Math.sin(n) * 0.08, g + 0.12, e.z - Math.cos(n) * 0.08, 0.02) ? [e.x, e.z, n, true] : null; } } return null;
  }
  private make(h: [number, number, number, boolean]): Mouse { const r = Math.random(), k: MouseKind = r < 0.03 ? 'gold' : r < 0.12 ? 'white' : r < 0.28 ? 'spot' : r < 0.55 ? 'brown' : 'grey', cols = new Float32Array(12); COLS[k].forEach((c, i) => cols.set(rgb(c), i * 3)); return { k, x: h[0], z: h[1], y: this.city.col.ground(h[0], h[1]), yaw: h[2], v: 0, st: 'in', t: 0.5 + Math.random() * 3, hx: h[0], hz: h[1], hy: this.city.col.ground(h[0] + Math.sin(h[2]) * 0.05, h[1] + Math.cos(h[2]) * 0.05), hn: h[2], wall: h[3], fear: 0, up: 0, ph: Math.random() * 9, tx: 0, tz: 0, cols, away: false, tries: 0 }; }
  clear() { this.list = []; this.held = null; }
  update(dt: number, cat: Cat, q: number) {
    this.time += dt; const L = this.list, max = (this.rush ? 9 : 5) + q, C = this.city.col; for (let i = L.length - 1; i >= 0; i--) { const m = L[i]; if (Math.hypot(m.hx - cat.x, m.hz - cat.z) > (this.rush ? 30 : 48) && m !== this.held && Math.hypot(m.x - cat.x, m.z - cat.z) > 14) L.splice(i, 1); }
    if (L.length < max && (this.scan -= dt) < 0) { this.scan = this.rush ? 0.04 : 0.2; const h = this.nest(cat); if (h && !L.some((m) => Math.hypot(m.hx - h[0], m.hz - h[1]) < (this.rush ? 1.5 : 4))) L.push(this.make(h)); }
    let prey: Mouse | null = null, pd = 2.5; const fx = Math.sin(cat.yaw), fz = Math.cos(cat.yaw), airborne = cat.mode === 'air' || cat.mode === 'land'; if (!cat.onTree && cat.swim < 0.2 && !this.held) for (const m of L) { if (m.st === 'in' || Math.abs(m.y - cat.y) > 0.5) continue; const dx = m.x - cat.x, dz = m.z - cat.z, d = Math.hypot(dx, dz); if (d < pd && (dx * fx + dz * fz) / d > 0.6) { pd = d; prey = m; } } cat.prey = prey;
    this.sw.begin(); this.holes.begin();
    for (const m of L) {
      const dx = cat.x - m.x, dz = cat.z - m.z, d = Math.hypot(dx, dz); m.t -= dt;
      if (m.st === 'held') { const k = 0.262; m.x = cat.x + fx * k; m.z = cat.z + fz * k; m.y = cat.vis + 0.012; m.yaw = cat.yaw + 1.6 + Math.sin(this.time * 6) * 0.12; m.up = 0.3; if (m.t < 0 || !cat.actor.k) { this.held = null; m.st = 'flee'; m.t = 5; m.away = true; const a = cat.yaw + (Math.random() < 0.5 ? 0.9 : -0.9); m.yaw = a; this.onSqueak(m.x, m.z); } }
      else if (m.st === 'in') { if (m.t < 0 && d > (this.rush ? 1.6 : 2.6) + cat.v) { m.st = 'run'; m.away = false; m.fear = 0; m.x = m.hx + Math.sin(m.hn) * 0.03; m.z = m.hz + Math.cos(m.hn) * 0.03; m.yaw = m.hn; this.pick(m); } }
      else {
        // Gehör: Schleichen ist fast lautlos, Rennen weithin hörbar; die Maus richtet sich zuerst auf
        const loud = cat.onTree || cat.pouncing ? 0 : cat.sneaking ? 0.42 + cat.v * 0.7 : cat.v < 0.1 ? 0.8 : 1.5 + cat.v * 1.15, near = clamp((loud - d) / 0.5 + 0.35), see = !cat.sneaking && d < 2 && Math.cos(Math.atan2(dx, dz) - m.yaw) > 0.3 ? 0.5 : 0; m.fear = clamp(m.fear + dt * (near + see > 0.02 ? (near + see) * (this.rush ? 1.5 : 2) : -0.4));
        if (m.st !== 'flee' && (m.fear > 0.95 || (cat.mode === 'land' && d < 1.1))) { m.st = 'flee'; m.t = 6; this.onSqueak(m.x, m.z); if (d < 1.6 && airborne) this.onMiss(); }
        if (m.st === 'sniff') { m.v = damp(m.v, 0, 16, dt); m.up = damp(m.up, m.fear > 0.3 ? 1 : 0.35 * Math.max(0, Math.sin(m.ph * 1.7)), 9, dt); if (m.t < 0 && m.fear < 0.3) this.pick(m); }
        else {
          m.up = damp(m.up, 0, 14, dt); const fl = m.st === 'flee', gx = fl ? m.hx + Math.sin(m.hn) * 0.02 : m.tx, gz = fl ? m.hz + Math.cos(m.hn) * 0.02 : m.tz, X = gx - m.x, Z = gz - m.z, D = Math.hypot(X, Z); let a = Math.atan2(X, Z); if (fl && d < 1.1 && D > 0.5) { const away = Math.atan2(-dx, -dz); a += clamp(wrapPi(away - a), -1.1, 1.1) * (1.1 - d); } if (fl) a += Math.sin(m.ph * 5) * 0.25 * clamp(D);
          m.yaw = wrapPi(m.yaw + clamp(wrapPi(a - m.yaw), -1, 1) * dt * (fl ? 13 : 9)); m.v = damp(m.v, (fl ? (m.k === 'gold' ? 4.1 : 3.1) : 1.1) * (Math.abs(wrapPi(a - m.yaw)) > 1.2 ? 0.35 : 1), 12, dt); const st = m.v * dt, p = { x: m.x + Math.sin(m.yaw) * st, z: m.z + Math.cos(m.yaw) * st }; if (D > 0.25) C.push(p, 0.03, m.y, 0.14, 0.1); if (C.shore(p.x, p.z) < 0) { if (st > 0 && Math.hypot(p.x - m.x, p.z - m.z) < st * 0.3) m.tries += dt; m.x = p.x; m.z = p.z; } else m.tries += dt;
          if (fl) { if (D < 0.07 || m.t < 0 || m.tries > 1.5) { m.st = 'in'; m.tries = 0; m.t = this.rush ? 1.5 + Math.random() * 3 : 7 + Math.random() * 12; m.fear = 0; if (m.away) { const n = this.list.indexOf(m); m.t = 1e9; if (n >= 0) m.hx = 1e6; } } } else if (D < 0.06 || m.t < 0) { m.st = 'sniff'; m.t = 0.7 + Math.random() * 2.6; }
        }
        // Fang: Pfoten landen auf der Maus
        if (airborne && cat.vy < 1.2 && !this.held) { const px = cat.x + fx * 0.17 - m.x, pz = cat.z + fz * 0.17 - m.z; if (Math.hypot(px, pz) < (cat.pouncing ? 0.27 : 0.2) && Math.abs(cat.y - m.y) < 0.2) { this.held = m; m.st = 'held'; m.t = 1.35; cat.v = 0; cat.airV = 0; cat.y = Math.max(cat.y, m.y); cat.mode = 'ground'; cat.vy = 0; cat.pouncing = false; cat.act('hold'); this.onCatch(m.k); this.fx.burst('star', m.k === 'gold' ? 22 : 8, m.x, m.y + 0.1, m.z, { c: m.k === 'gold' ? [1, 0.8, 0.2] : [1, 0.92, 0.6], s: 0.07, v: 1.1, g: 1.4, T: 1 }); } }
      }
      m.ph += dt * (m.st === 'sniff' || m.st === 'held' ? 1.6 : 1) + m.v * dt * 3; if (m.st !== 'in' && m.st !== 'held') m.y = damp(m.y, C.support(m.x, m.z, m.y + 0.16, 0.01), 22, dt); if (Math.hypot(m.hx - cat.x, m.hz - cat.z) < 45) this.holes.put(m.hx, m.hy - 0.004, m.hz, m.hn, m.wall ? 1 : 0.8, 0, 0, 0, 0, undefined, m.wall ? 0 : 0.5);
      if (m.st !== 'in' && d < 45) { const go = clamp(m.v / 0.7); this.sw.put(m.x, m.y + Math.abs(Math.sin(m.ph * 9)) * 0.006 * go, m.z, m.yaw, 1.3, m.ph * 9, go, m.up, this.time * (m.st === 'held' ? 7 : 3) + m.ph, m.cols); if (m.k === 'gold' && Math.random() < dt * 7) this.fx.emit('spark', m.x + (Math.random() - 0.5) * 0.12, m.y + 0.05 + Math.random() * 0.08, m.z + (Math.random() - 0.5) * 0.12, { c: [1, 0.85, 0.3], s: 0.05, T: 0.6, v: [0, 0.12, 0] }); }
    } for (let i = L.length - 1; i >= 0; i--) if (L[i].hx > 9e5) L.splice(i, 1); this.sw.end(); this.holes.end();
  }
  /** nächstes Ziel: kurze Strecke rund ums Loch, gern an der Mauer entlang */
  private pick(m: Mouse) { for (let i = 0; i < 12; i++) { const w = m.hn + (Math.random() - 0.5) * 2.9, r = 0.35 + Math.random() * (this.rush ? 2.6 : 2.2), x = m.hx + Math.sin(w) * r, z = m.hz + Math.cos(w) * r; if (this.free(x, z, 0.05) && Math.abs(this.city.col.ground(x, z) - m.y) < 0.5) { m.tx = x; m.tz = z; m.st = 'run'; m.t = 2.5; return; } } m.st = 'sniff'; m.t = 1; }
}
