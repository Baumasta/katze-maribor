import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Swarm } from '../life/swarm';
import { Key, t } from '../i18n';
import { clamp, wrapPi, hyp } from '../util';
/** Vögel aus dem Versteck beobachten: anschleichen, still halten, hinschauen; wer zu nahe kommt oder läuft, verscheucht sie */
const KIND: [string, number, number[][]][] = [['robin', 0.62, [[0.42, 0.34, 0.24], [0.85, 0.36, 0.1], [0.4, 0.32, 0.22]]], ['bbird', 0.95, [[0.05, 0.05, 0.055], [0.05, 0.05, 0.055], [0.06, 0.06, 0.065]]], ['tit', 0.58, [[0.8, 0.74, 0.2], [0.07, 0.08, 0.1], [0.36, 0.44, 0.42]]], ['blue', 0.52, [[0.86, 0.8, 0.3], [0.2, 0.42, 0.78], [0.24, 0.42, 0.68]]], ['finch', 0.62, [[0.72, 0.42, 0.34], [0.42, 0.5, 0.6], [0.34, 0.28, 0.24]]]];
interface Bird { k: number; x: number; y: number; z: number; yaw: number; ph: number; t: number; v: number; /** Flug 0..1, sonst -1 */ f: number; T: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number; see: number; cols: Float32Array }
const NEED = 2;
export class Watch {
  private sw: Swarm | null = null; private list: Bird[] = []; private seen = new Set<number>(); private bell = () => {}; private on = false; say = ''; /** Kinderspiel: 0–3 */ soft = 0; private flee = 0; private hid = 0; private hide = false;
  constructor(private city: City, private cat: Cat, private life: Life, private yaw: () => number) {}
  get done() { return this.seen.size; }
  get next() { const c = this.cat; return this.list.filter((b) => !this.seen.has(b.k) && b.f < 0).sort((a, b) => hyp(a.x - c.x, a.z - c.z) - hyp(b.x - c.x, b.z - c.z))[0] ?? null; }
  begin(bell: () => void) { this.bell = bell; this.on = true; this.seen.clear(); this.say = ''; if (!this.sw) { this.sw = this.life.doves.kin(8); this.life.group.add(this.sw.mesh); } this.list = KIND.map(([, , q], k) => { const cols = new Float32Array(12).fill(1); q.forEach((c, i) => cols.set(c, i * 3)); const p = this.spot(8, 17, 0) ?? [this.cat.x + 9, this.cat.z + k * 2]; return { k, x: p[0], y: this.city.col.ground(p[0], p[1]), z: p[1], yaw: k, ph: k * 2, t: 1, v: 0, f: -1, T: 1, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, see: 0, cols }; }); }
  end() { if (!this.on) return; this.on = false; this.list = []; if (this.sw) { this.sw.begin(); this.sw.end(); } }
  private spot(lo: number, hi: number, keep: number, from = this.cat as { x: number; z: number }): [number, number] | null { const C = this.city.col; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = lo + Math.random() * (hi - lo), x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d, g = C.terrain(x, z); if (hyp(x - this.cat.x, z - this.cat.z) < keep || C.shore(x, z) >= 0 || C.road.has(x, z) || C.support(x, z, g + 3, 0.3) > g + 0.25 || this.list.some((b) => hyp((b.f < 0 ? b.x : b.bx) - x, (b.f < 0 ? b.z : b.bz) - z) < 4)) continue; return [x, z]; } return null; }
  update(dt: number) {
    if (!this.on || !this.sw) return; const c = this.cat, C = this.city.col, S = this.sw; let best: Bird | null = null, bd = 1e9; this.flee -= dt; if ((this.hid -= dt) < 0) { this.hid = 0.25; this.hide = c.v < 0.7 && Array.from({ length: 10 }, (_, i) => i * 0.628).some((a) => { const x = c.x + Math.sin(a) * 0.55, z = c.z + Math.cos(a) * 0.55; return C.support(x, z, c.y + 1.2, 0.05) > c.y + 0.3 || C.solid(x, c.y + 0.3, z, 0.12); }); } S.begin();
    for (const b of this.list) { b.ph += dt; const d = hyp(b.x - c.x, b.z - c.z), scare = (c.sneaking ? 1 : 1.4 + c.v * 0.9) * (1 - this.soft * 0.15) * (this.hide ? 0.6 : 1), name = KIND[b.k];
      if (b.f < 0 && d < scare) { const p = this.spot(7, 13, 7, b) ?? this.spot(9, 18, 7); if (p) { b.f = 0; [b.ax, b.ay, b.az] = [b.x, b.y, b.z]; [b.bx, b.bz] = p; b.by = C.ground(p[0], p[1]); b.T = hyp(b.bx - b.x, b.bz - b.z) / 5.5 + 0.7; b.yaw = Math.atan2(b.bx - b.x, b.bz - b.z); b.see = 0; if (!this.seen.has(b.k)) this.flee = 1.8; } }
      let fly = 0, peck = 0; if (b.f >= 0) { b.f += dt / b.T; const u = clamp(b.f), e = u * u * (3 - 2 * u); b.x = b.ax + (b.bx - b.ax) * e; b.z = b.az + (b.bz - b.az) * e; b.y = b.ay + (b.by - b.ay) * e + Math.sin(Math.PI * u) * 2.4; fly = 1; if (b.f >= 1) { b.f = -1; b.y = b.by; b.t = 1; } }
      else { if ((b.t -= dt) < 0) { b.v = Math.random() < 0.5 ? 0.5 : 0; b.t = b.v ? 0.3 + Math.random() * 0.4 : 0.8 + Math.random() * 1.8; if (b.v) b.yaw += (Math.random() - 0.5) * 2.2; } const x = b.x + Math.sin(b.yaw) * b.v * dt, z = b.z + Math.cos(b.yaw) * b.v * dt, g = C.terrain(x, z); if (C.shore(x, z) < 0 && C.support(x, z, g + 3, 0.1) < g + 0.25 && !C.road.has(x, z)) { b.x = x; b.z = z; } else b.yaw += 1.7; b.y = C.ground(b.x, b.z) + (b.v ? Math.abs(Math.sin(b.ph * 13)) * 0.035 : 0); peck = b.v ? 0 : Math.max(0, Math.sin(b.ph * 2.7)) ** 3; if (!this.seen.has(b.k) && d < bd && Math.abs(wrapPi(Math.atan2(b.x - c.x, b.z - c.z) - this.yaw())) < 1.25) { bd = d; best = b; } }
      S.put(b.x, b.y, b.z, b.yaw, name[1], peck, 0, fly, Math.sin(b.ph * 46) * 1.3, b.cols, fly && b.f < 0.4 ? 0.45 : 0); }
    S.end(); const n = (b: Bird) => t(('o_' + KIND[b.k][0]) as Key), still = c.v < 0.5 && c.mode === 'ground';
    if (best && bd < 8) { c.watch = { x: best.x, y: best.y + 0.1, z: best.z }; if (still) { best.see += dt * (this.hide ? 2 : c.sneaking ? 1.5 : 1); this.say = `${n(best)} ${Math.min(100, Math.round((best.see / NEED) * 100))} %${this.hide ? ' · ' + t('hidden') : ''}`; if (best.see >= NEED) { this.seen.add(best.k); this.say = `✓ ${n(best)}`; this.life.fx.burst('star', 8, best.x, best.y + 0.3, best.z, { c: [1, 0.86, 0.4], s: 0.07, v: 0.6, T: 1 }); this.bell(); this.life.toys.snd('chirp' as 'rustle', best.x, best.z, 0.6); } } else this.say = t('beStill'); }
    else this.say = this.flee > 0 ? t('scared') : t(bd < 16 ? 'closer' : 'lookFor');
  }
}
