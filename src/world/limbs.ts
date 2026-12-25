import type { Trunk } from '../collision';
import { trunkR } from '../collision';
import { rng, wrapPi } from '../util';
/** Dicke Äste der großen Bäume: eine Beschreibung für Bild und Kollision. Maße gelten für Größe 1, x/z drehen und wachsen mit dem Baum. */
export const BIG = { H: 11.4, r0: 0.34, tp: 0.93 };
/** Ast: Stützpunkte [x, y, z, Radius], vom Stamm nach außen */
export type LimbSpec = { az: number; h: number; p: number[][] };
const make = (v: number): { top: number[]; limbs: LimbSpec[] } => {
  const r = rng(71 + v * 19), limbs: LimbSpec[] = [], top = [(r() - 0.5) * 0.7, BIG.H, (r() - 0.5) * 0.7]; let az = r() * 6.28, h = 2.95;
  for (let i = 0; i < 10; i++) {
    const k = i / 9, L = (1 - k) * 4.3 + k * 1.7 - r() * 0.4, R = 0.165 * (1 - k) + 0.074 * k, f = (h - 0.35) / (BIG.H - 0.35), p: number[][] = []; let x = top[0] * f, z = top[2] * f, y = h, a = az, sl = 0.3 + r() * 0.12;
    for (let j = 0; j <= 5; j++) { p.push([x, y, z, R * (1 - 0.62 * (j / 5))]); const d = L / 5; x += Math.sin(a) * d; z += Math.cos(a) * d; y += sl * d; a += (r() - 0.5) * 0.36; sl = sl * 0.72 + (r() - 0.45) * 0.1; }
    limbs.push({ az, h, p }); az += 2.4 + (r() - 0.5) * 0.5; h += 0.84 - k * 0.24;
  }
  return { top, limbs };
};
export const SKEL = [make(0), make(1)];
export interface Limb { t: Trunk; az: number; h: number; /** Weltlage: x, y, z, Radius */ p: number[][]; /** waagrechte Länge bis zu jedem Stützpunkt */ s: number[]; /** so weit trägt der Ast */ walk: number }
export interface OnLimb { x: number; y: number; z: number; r: number; dx: number; dz: number; sl: number }
/** Äste eines Baumes in der Welt (einmal gerechnet) */
export function limbsOf(t: Trunk): Limb[] {
  if (!t.big) return []; const b = t.big; if (b.l) return b.l; const c = Math.cos(b.w), s = Math.sin(b.w), y0 = t.y ?? 0;
  return (b.l = SKEL[b.v].limbs.map((q) => { const p = q.p.map((k) => [t.x + (k[0] * c + k[2] * s) * b.sc, y0 + b.y0 + k[1] * b.sy, t.z + (k[2] * c - k[0] * s) * b.sc, k[3] * b.sc]), S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])); let w = S[S.length - 1]; for (let i = 1; i < p.length; i++) if (p[i][3] < 0.036) { const f = (p[i - 1][3] - 0.036) / (p[i - 1][3] - p[i][3]); w = S[i - 1] + (S[i] - S[i - 1]) * f; break; } return { t, az: wrapPi(q.az + b.w), h: q.h * b.sy + b.y0, p, s: S, walk: w - 0.12 }; }));
}
/** Stelle auf dem Ast, y = Oberkante */
export function limbAt(l: Limb, u: number, o = {} as OnLimb): OnLimb { let i = 1; while (i < l.s.length - 1 && u > l.s[i]) i++; const a = l.p[i - 1], b = l.p[i], d = l.s[i] - l.s[i - 1], f = (u - l.s[i - 1]) / d; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[2] + (b[2] - a[2]) * f; o.r = a[3] + (b[3] - a[3]) * Math.min(1, Math.max(0, f)); o.y = a[1] + (b[1] - a[1]) * f + o.r * 0.96; o.dx = (b[0] - a[0]) / d; o.dz = (b[2] - a[2]) / d; o.sl = (b[1] - a[1]) / d; return o; }
/** nächste Stelle u auf dem Ast und Abstand davon im Grundriss */
export function limbNear(l: Limb, x: number, z: number): [number, number] { let bd = 1e9, bu = 0; for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], ex = b[0] - a[0], ez = b[2] - a[2], q = ex * ex + ez * ez, f = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[2]) * ez) / q)), d = Math.hypot(x - a[0] - ex * f, z - a[2] - ez * f); if (d < bd) { bd = d; bu = l.s[i - 1] + f * Math.sqrt(q); } } return [bu, bd]; }
/** innerer Rand: davor beginnt der Stamm */
export const limbIn = (l: Limb) => trunkR(l.t, l.h) + 0.2;
