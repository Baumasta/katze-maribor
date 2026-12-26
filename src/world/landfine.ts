import { Geo, L, rgb, RGB, V3, WHITE } from './geo';
import { Collision, CURB } from '../collision';
import { relief } from './relief';
import { GLOW } from './env';
import { lamps } from './props';
import { hash2 } from '../util';
import type { Key } from '../i18n';
/** Feinere Bauteile der Wahrzeichen: Eckquader, Gesimse, Rundbogenfries, Fensterrosette, Strebepfeiler, Reliefs. Lage und Form geschätzt */
export interface Wall { k: string; h: number; tower: boolean; len: number; N: V3; P: (s: number, y: number, d: number) => V3; yT: number; occ: number; trim: RGB; wall: RGB }
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const plate = (g: Geo, P: Wall['P'], s0: number, s1: number, y0: number, y1: number, d: number, l: number, c: RGB, sc = 2) => { // Platte mit sichtbaren Rändern
  g.quad(P(s0, y0, d), P(s1, y0, d), P(s1, y1, d), P(s0, y1, d), l, c, [s0 / sc, y0 / sc, s1 / sc, y1 / sc]); g.quad(P(s0, y1, d), P(s1, y1, d), P(s1, y1, 0), P(s0, y1, 0), l, c, [s0 / sc, 0, s1 / sc, d / sc]); g.quad(P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, d), P(s0, y0, d), l, mul(c, 0.7), [s0 / sc, 0, s1 / sc, d / sc]); g.quad(P(s0, y0, 0), P(s0, y0, d), P(s0, y1, d), P(s0, y1, 0), l, mul(c, 0.85), [0, y0 / sc, d / sc, y1 / sc]); g.quad(P(s1, y0, d), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, d), l, mul(c, 0.85), [0, y0 / sc, d / sc, y1 / sc]);
};
/** Rechteckfenster mit Rahmen, Verdachung und Sohlbank */
export function sash(g: Geo, w: Wall, s: number, y: number, W: number, H: number, hood: 0 | 1 | 2) {
  const { P, trim } = w, a = W / 2, n = Math.floor(Math.abs(P(s, 0, 0)[0] * 1.7 + P(s, 0, 0)[2] * 0.9 + y)) % 17, u = 1 + (n % 5); plate(g, P, s - a - 0.16, s + a + 0.16, y - 0.16, y + H + 0.16, 0.05, L.plaster, trim); g.quad(P(s - a, y, 0.06), P(s + a, y, 0.06), P(s + a, y + H, 0.06), P(s - a, y + H, 0.06), L.glass, WHITE, [u + 0.12, 5.12, u + 0.88, 5.9]);
  const bar = (x0: number, x1: number, y0: number, y1: number) => g.quad(P(x0, y0, 0.075), P(x1, y0, 0.075), P(x1, y1, 0.075), P(x0, y1, 0.075), L.plain, rgb('#efeae0')); bar(s - 0.03, s + 0.03, y, y + H); bar(s - a, s + a, y + H * 0.66, y + H * 0.66 + 0.05); for (const e of [-1, 1]) bar(s + e * (a - 0.03) - 0.03, s + e * (a - 0.03) + 0.03, y, y + H);
  plate(g, P, s - a - 0.24, s + a + 0.24, y - 0.27, y - 0.15, 0.15, L.granite, trim); if (hood) { plate(g, P, s - a - 0.26, s + a + 0.26, y + H + 0.2, y + H + 0.33, 0.18, L.plaster, trim); if (hood === 2) { const t = g.v(P(s, y + H + 0.78, 0.14), w.N, 0, 0, L.plaster, trim), l = g.v(P(s - a - 0.24, y + H + 0.33, 0.14), w.N, 0, 0, L.plaster, trim), r = g.v(P(s + a + 0.24, y + H + 0.33, 0.14), w.N, 0, 0, L.plaster, trim); g.i.push(l, r, t); } }
}
export function refine(g: Geo, w: Wall, col: Collision, y0: number) {
  const { k, P, N, len, yT, occ, trim } = w, room = yT - occ;
  // Eckquader, abwechselnd lang und kurz
  if ((k === 'dom' && (w.tower || w.h > 20)) || k === 'grad' || k === 'vod' || k === 'zid' || (k === 'rat' && w.tower)) if (len > 3 && room > 3) { const st = k === 'vod' || k === 'zid', c = st ? rgb('#cbbfa6') : mul(trim, 0.94); for (let y = Math.max(0.95, occ + 0.1), i = 0; y < yT - 0.7; y += 0.52, i++) { const a = i % 2 ? 0.42 : 0.72, m = 0.93 + 0.1 * hash2(i, len); for (const [s0, s1] of [[0, a], [len - a, len]]) plate(g, P, s0, s1, y + 0.02, y + 0.5, 0.045, st ? L.granite : L.stone, mul(c, m)); } }
  // Gurtgesimse
  if (w.tower && len > 2.2) for (const f of k === 'dom' ? [0.24, 0.46, 0.66, 0.82] : k === 'frz' ? [0.3, 0.52, 0.74] : k === 'rat' ? [0.62, 0.8] : []) { const y = w.h * f; if (y > occ + 0.5 && y < yT - 2) plate(g, P, -0.12, len + 0.12, y, y + 0.24, 0.16, L.plaster, trim); }
  if (k === 'grad' && len > 3) for (const y of [4.9, 9]) if (y > occ + 0.5 && y < yT - 2) plate(g, P, -0.06, len + 0.06, y, y + 0.2, 0.1, L.plaster, trim);
  if (k === 'frz' && len > 2.4 && room > 2.5) { // Lisenen und Rundbogenfries aus Ziegel
    const B = rgb('#a24a2c'); for (const [a, b] of [[0, 0.62], [len - 0.62, len]]) plate(g, P, a, b, occ + 0.05, yT - 0.35, 0.16, L.brick, B, 2); const n = Math.max(2, Math.round((len - 1.3) / 0.95)), W = (len - 1.24) / n; plate(g, P, 0.62, len - 0.62, yT - 0.72, yT - 0.36, 0.16, L.brick, B, 2);
    for (let i = 0; i < n; i++) { const c = 0.62 + W * (i + 0.5), r = W * 0.4, y = yT - 0.72; for (let q = 0; q < 5; q++) { const a0 = (q / 5) * Math.PI, a1 = ((q + 1) / 5) * Math.PI, e = (a: number, m: number): V3 => P(c + Math.cos(a) * m, y - W * 0.5 + Math.sin(a) * m * 1.15, 0.14); g.quad(e(a0, r), e(a0, r + 0.13), e(a1, r + 0.13), e(a1, r), L.plaster, trim); } plate(g, P, 0.62 + W * i - 0.09, 0.62 + W * i + 0.09, y - W * 0.5 - 0.22, y - W * 0.5, 0.15, L.plaster, trim); }
    if (N[0] > 0.9 && w.h === 25 && len > 8) { // Schauseite: Rosette
      const c = len / 2, y = 14.6, ring = (r0: number, r1: number, d: number, l: number, q: RGB) => { for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, b = ((i + 1) / 32) * 6.2832; g.quad(P(c + Math.cos(a) * r0, y + Math.sin(a) * r0, d), P(c + Math.cos(a) * r1, y + Math.sin(a) * r1, d), P(c + Math.cos(b) * r1, y + Math.sin(b) * r1, d), P(c + Math.cos(b) * r0, y + Math.sin(b) * r0, d), l, q); } };
      ring(0, 2, 0.1, L.glass, WHITE); ring(2, 2.2, 0.26, L.plaster, trim); ring(2.2, 2.55, 0.2, L.brick, B); ring(0.42, 0.56, 0.16, L.plaster, trim); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; g.tube(P(c + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, 0.14), P(c + Math.cos(a) * 1.55, y + Math.sin(a) * 1.55, 0.14), 0.05, 0.05, 5, L.plaster, trim); for (let q = 0; q < 6; q++) { const u = a - 0.26 + q * 0.087, v = u + 0.087, m = (t: number) => 1.55 + 0.38 * Math.sin(((t - a + 0.26) / 0.52) * Math.PI); g.tube(P(c + Math.cos(u) * m(u), y + Math.sin(u) * m(u), 0.14), P(c + Math.cos(v) * m(v), y + Math.sin(v) * m(v), 0.14), 0.04, 0.04, 4, L.plaster, trim); } }
      for (let i = -1; i <= 1; i++) { const s = c + i * 1.5, H = i ? 1.7 : 2.4; plate(g, P, s - 0.55, s + 0.55, 18.2, 18.2 + H, 0.1, L.plaster, trim); g.quad(P(s - 0.38, 18.35, 0.115), P(s + 0.38, 18.35, 0.115), P(s + 0.38, 18.05 + H, 0.115), P(s - 0.38, 18.05 + H, 0.115), L.brick, mul(B, 0.6)); } }
  }
  if (k === 'syn' && len > 5 && occ === 0) { // Strebepfeiler mit schräger Abdeckung
    const n = Math.floor(len / 4.8), a = Math.atan2(N[0], N[2]); for (let i = 0; i <= n; i++) { const s = 0.6 + ((len - 1.2) * i) / Math.max(1, n), o = P(s, 0, 0), D = 0.75, H = 4.3; const Q = (e: number, y: number, d: number) => P(s + e, y, d); g.quad(Q(-0.42, -2.5, D), Q(0.42, -2.5, D), Q(0.42, H, D), Q(-0.42, H, D), L.stone, w.wall, [0, 0, 0.3, 2]); g.quad(Q(-0.42, -2.5, 0), Q(-0.42, -2.5, D), Q(-0.42, H, D), Q(-0.42, H + 1, 0), L.stone, mul(w.wall, 0.9), [0, 0, 0.25, 2]); g.quad(Q(0.42, -2.5, D), Q(0.42, -2.5, 0), Q(0.42, H + 1, 0), Q(0.42, H, D), L.stone, mul(w.wall, 0.9), [0, 0, 0.25, 2]); g.quad(Q(-0.48, H, D + 0.07), Q(0.48, H, D + 0.07), Q(0.48, H + 1.06, 0), Q(-0.48, H + 1.06, 0), L.granite, trim); col.box(o[0] + N[0] * 0.37, o[2] + N[2] * 0.37, 0.42, 0.38, a, y0 - 2.5, y0 + H + 0.4); } }
}
/** Schießscharten der Wehrtürme: Steinrahmen mit dunklem Schlitz */
export const slit = (g: Geo, w: Wall, s: number, y: number, tall: boolean) => { const a = tall ? 0.14 : 0.42, b = tall ? 0.95 : 0.26; plate(g, w.P, s - a - 0.2, s + a + 0.2, y - 0.2, y + b + 0.2, 0.07, L.granite, w.trim); g.quad(w.P(s - a, y, 0.08), w.P(s + a, y, 0.08), w.P(s + a, y + b, 0.08), w.P(s - a, y + b, 0.08), L.plain, rgb('#1d1a17')); };
/** Wappenrelief mit zwei Löwen an der Brüstung des Rathausbalkons (vereinfacht) */
export function lions(g: Geo, x: number, y: number, z: number) {
  const W = rgb('#efeadf'), S = rgb('#d3cbb9'); g.box([x, y, z], 0, -1.25, 1.25, 0, 0.74, 0, 0.07, L.granite, S, 1, false); const blob = (px: number, py: number, rx: number, ry: number, d = 0.07) => { const n = 12, c = g.v([x + px, y + py, z + 0.07 + d], [0, 0, 1], 0, 0, L.plaster, W); const k = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832; return g.v([x + px + Math.cos(a) * rx, y + py + Math.sin(a) * ry, z + 0.07], [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.7], 0, 0, L.plaster, W); }); for (let i = 0; i < n; i++) g.i.push(c, k[i], k[(i + 1) % n]); };
  blob(0, 0.38, 0.26, 0.3); g.box([x, y + 0.2, z + 0.1], 0, -0.13, 0.13, 0, 0.3, 0, 0.03, L.plain, rgb('#a8332b'), 1, false); g.box([x, y + 0.24, z + 0.13], 0, -0.07, 0.07, 0, 0.2, 0, 0.01, L.plain, W); for (const e of [-1, 1]) { blob(e * 0.72, 0.36, 0.24, 0.15); blob(e * 0.5, 0.53, 0.14, 0.14, 0.1); blob(e * 0.42, 0.33, 0.12, 0.05); blob(e * 0.62, 0.17, 0.05, 0.13); blob(e * 0.88, 0.18, 0.06, 0.14); blob(e * 1.04, 0.46, 0.04, 0.17); }
}
/** Infotafeln: Schlüssel, Platz, Blickrichtung (Tafel schaut zum Weg) */
export const BOARDS: { id: string; x: number; z: number; a: number }[] = [
  { id: 'dom', x: -508.6, z: 521.2, a: 0 }, { id: 'burg', x: -205, z: 309, a: 1.6 }, { id: 'rat', x: -461, z: 654, a: 0 }, { id: 'pest', x: -479, z: 672, a: 1.2 }, { id: 'trta', x: -563, z: 777, a: 0 }, { id: 'vod', x: -248, z: 794.5, a: 3.1 }, { id: 'sod', x: -781, z: 745, a: 1.6 }, { id: 'syn', x: -317.2, z: 750.4, a: -2.9 }, { id: 'frz', x: -99, z: 385, a: 1.6 }, { id: 'most', x: -422, z: 716, a: 3.14 },
];
export const boardTitle = (id: string) => `v_${id}` as Key, boardText = (id: string) => `x_${id}` as Key;
export function buildBoards(g: Geo, col: Collision) {
  const S = rgb('#4a5055'), W = rgb('#f3efe4'), B = rgb('#1f5fa8'), T = rgb('#8b8f92'); for (const { x, z, a } of BOARDS) { const y = relief.h(x, z) + CURB, s = Math.sin(a), c = Math.cos(a), Q = (u: number, v: number, d: number): V3 => [x + c * u + s * d, v, z - s * u + c * d]; g.lift = y; for (const e of [-0.36, 0.36]) g.tube(Q(e, -0.5, -0.03), Q(e, 0.98, -0.12), 0.024, 0.024, 7, L.plain, S);
    const pan = (u0: number, u1: number, t0: number, t1: number, d: number, q: RGB) => { const p = (u: number, t: number): V3 => Q(u, 0.62 + t * 0.52, 0.07 - t * 0.24 + d); g.quad(p(u0, t0), p(u1, t0), p(u1, t1), p(u0, t1), L.plain, q); g.quad(p(u1, t0), p(u0, t0), p(u0, t1), p(u1, t1), L.plain, S); }; pan(-0.47, 0.47, -0.04, 1.04, 0, S); pan(-0.44, 0.44, 0, 1, 0.012, W); pan(-0.44, 0.44, 0.8, 1, 0.016, B); pan(-0.38, 0.1, 0.87, 0.93, 0.02, W); pan(0.06, 0.38, 0.12, 0.68, 0.016, rgb('#c9b893')); pan(0.13, 0.31, 0.12, 0.44, 0.02, rgb('#8d5a3c')); pan(0.18, 0.26, 0.44, 0.6, 0.02, rgb('#6d7f78')); for (let i = 0; i < 7; i++) pan(-0.38, 0.0 - (i === 6 ? 0.16 : (i % 3) * 0.03), 0.64 - i * 0.08, 0.67 - i * 0.08, 0.016, T);
    col.box(x, z, 0.47, 0.13, a, y - 0.3, y + 1.16); }
}
/** Laternen auf der Alten Brücke */
export function bridgeLamps(g: Geo, P: (s: number, o: number, y: number) => V3, top: (s: number) => number, len: number, half: number) {
  const I = rgb('#3c4a42'), l: number[][] = []; for (let s = 14; s < len - 8; s += 26) for (const o of [-half + 0.12, half - 0.12]) { const y = top(s) + CURB, i = Math.sign(o) * -1; g.tube(P(s, o, y), P(s, o, y + 1.15), 0.11, 0.075, 8, L.plain, I); g.tube(P(s, o, y + 1.15), P(s, o, y + 4), 0.055, 0.04, 7, L.plain, I); g.tube(P(s, o, y + 3.6), P(s, o + i * 0.5, y + 4.05), 0.022, 0.018, 5, L.plain, I); g.tube(P(s, o, y + 4), P(s, o + i * 0.62, y + 4.12), 0.028, 0.022, 5, L.plain, I); g.tube(P(s, o + i * 0.62, y + 4.12), P(s, o + i * 0.62, y + 3.98), 0.06, 0.2, 8, L.plain, I); g.tube(P(s, o + i * 0.62, y + 3.97), P(s, o + i * 0.62, y + 3.74), 0.13, 0.08, 8, L.plain + GLOW, rgb('#fff1cf'), true); const p = P(s, o + i * 0.62, y + 3.7); l.push([p[0], p[1], p[2]]); } lamps.set('stari', l);
}
