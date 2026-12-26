import { Geo, Void, L, RGB, rgb, V3, WHITE } from './geo';
import { Collision, CURB } from '../collision';
import { GLOW } from './env';
import { lamps } from './props';

/** Sträucher im Vorgarten, setzt plantKit in derselben Kachel */
export const shrubs: number[][] = [];
type Pt = (s: number, y: number, d: number) => V3;
const STUC = rgb('#f3efe4'), GREY = rgb('#cfc8ba'), DWOOD = rgb('#4a2c18'), BROWN = rgb('#6b4630'), BLIND = rgb('#eceae4');
const sh = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Straßenfassade Prešernova ulica 24. s = von links nach rechts (Blick von der Straße), d = nach vorne. */
export function buildHouse24(g: Geo, P: Pt, W: number, H: number, ochre: RGB, col: Collision, f: { bx: number; bz: number; dx: number; dz: number; nx: number; nz: number }) {
  { // offene Dachluke auf der Straßenseite (Zugang zum Dachboden, rooms.ts): dunkle Öffnung, Rahmen, hochgeklappter Flügel
    const M2 = W / 2, m = 0.6, Q = (s: number, d: number, o: number): V3 => P(s, H + 0.2 + (d + 0.45) * m + o, -d), rim = rgb('#7d5a3c'), q = (a: V3, b: V3, c: V3, e: V3, col: RGB) => { g.quad(a, b, c, e, L.wood, col, [0, 0, 1, 1]); g.quad(b, a, e, c, L.wood, sh(col, 0.7), [0, 0, 1, 1]); }, a = M2 - 0.5, b = M2 + 0.5, d0 = 1.0, d1 = 2.15;
    g.quad(Q(a, d0, 0.03), Q(b, d0, 0.03), Q(b, d1, 0.03), Q(a, d1, 0.03), L.plain, rgb('#17130f')); for (const [x, y, u, v] of [[a, d0, b, d0], [a, d1, b, d1], [a, d0, a, d1], [b, d0, b, d1]]) g.tube(Q(x, y, 0.07), Q(u, v, 0.07), 0.06, 0.06, 4, L.wood, rim); { const up = (s: number, k: number): V3 => { const p = Q(s, d1, 0.1), n = P(s, 0, 0), f = P(s, 0, 1); return [p[0] - (f[0] - n[0]) * k * 0.25, p[1] + k * 1.05, p[2] - (f[2] - n[2]) * k * 0.25]; }; q(up(a, 0), up(b, 0), up(b, 1), up(a, 1), rgb('#8d9698')); for (const [s, t] of [[a, 0], [b, 0]]) g.tube(up(s, t), up(s, 1), 0.035, 0.035, 4, L.wood, rim); g.tube(up(a, 1), up(b, 1), 0.035, 0.035, 4, L.wood, rim); } }
  const box = (s0: number, s1: number, y0: number, y1: number, d0: number, d1: number, l: number, c: RGB, t = 1) => {
    g.quad(P(s0, y0, d1), P(s1, y0, d1), P(s1, y1, d1), P(s0, y1, d1), l, c, [s0 / t, y0 / t, s1 / t, y1 / t]);
    g.quad(P(s1, y0, d1), P(s1, y0, d0), P(s1, y1, d0), P(s1, y1, d1), l, sh(c, 0.94), [0, y0 / t, (d1 - d0) / t, y1 / t]); g.quad(P(s0, y0, d0), P(s0, y0, d1), P(s0, y1, d1), P(s0, y1, d0), l, sh(c, 0.94), [0, y0 / t, (d1 - d0) / t, y1 / t]);
    g.quad(P(s0, y1, d1), P(s1, y1, d1), P(s1, y1, d0), P(s0, y1, d0), l, c, [s0 / t, 0, s1 / t, (d1 - d0) / t]); g.quad(P(s0, y0, d0), P(s1, y0, d0), P(s1, y0, d1), P(s0, y0, d1), l, sh(c, 0.75), [s0 / t, 0, s1 / t, (d1 - d0) / t]);
  };
  type Op = { s0: number; s1: number; y0: number; y1: number };
  // Wandfeld mit echten Öffnungen und Leibungen
  const wall = (a: number, b: number, y0: number, y1: number, d: number, ops: Op[], l: number, c: RGB, t = 2.2) => {
    const q = (s0: number, s1: number, ya: number, yb: number) => { if (s1 - s0 > 0.005 && yb - ya > 0.005) g.quad(P(s0, ya, d), P(s1, ya, d), P(s1, yb, d), P(s0, yb, d), l, c, [s0 / t, ya / t, s1 / t, yb / t]); };
    let s = a; for (const o of [...ops].sort((m, n) => m.s0 - n.s0)) { q(s, o.s0, y0, y1); q(o.s0, o.s1, y0, o.y0); q(o.s0, o.s1, o.y1, y1); s = o.s1; const r = d - 0.2, w = STUC; g.quad(P(o.s0, o.y0, d), P(o.s0, o.y0, r), P(o.s0, o.y1, r), P(o.s0, o.y1, d), L.plaster, sh(w, 0.8)); g.quad(P(o.s1, o.y0, r), P(o.s1, o.y0, d), P(o.s1, o.y1, d), P(o.s1, o.y1, r), L.plaster, sh(w, 0.8)); g.quad(P(o.s0, o.y1, r), P(o.s1, o.y1, r), P(o.s1, o.y1, d), P(o.s0, o.y1, d), L.plaster, sh(w, 0.6)); g.quad(P(o.s0, o.y0, d), P(o.s1, o.y0, d), P(o.s1, o.y0, r), P(o.s0, o.y0, r), L.plaster, w); }
    q(s, b, y0, y1);
  };
  const windowIn = (o: Op, d: number, blind: number, bc: RGB) => {
    const r = d - 0.16, fr = 0.06, m = (o.s0 + o.s1) / 2, k = o.y1 - 0.55;
    g.quad(P(o.s0, o.y0, d - 0.2), P(o.s1, o.y0, d - 0.2), P(o.s1, o.y1, d - 0.2), P(o.s0, o.y1, d - 0.2), L.glass, WHITE, ((k) => [k, k + 3, k + 1, k + 4] as [number, number, number, number])(1 + Math.floor(Math.abs(o.s0 * 7.3 + o.y0 * 3.1)) % 40));
    for (const [a, b, c, e] of [[o.s0, o.s0 + fr, o.y0, o.y1], [o.s1 - fr, o.s1, o.y0, o.y1], [m - fr / 2, m + fr / 2, o.y0, o.y1], [o.s0, o.s1, o.y0, o.y0 + fr], [o.s0, o.s1, o.y1 - fr, o.y1], [o.s0, o.s1, k, k + fr]]) box(a, b, c, e, d - 0.2, r, L.plain, STUC);
    if (blind > 0) { const y = o.y1 - (o.y1 - o.y0) * blind; g.quad(P(o.s0, y, d - 0.1), P(o.s1, y, d - 0.1), P(o.s1, o.y1, d - 0.1), P(o.s0, o.y1, d - 0.1), L.shutter, bc, [0, y / 0.8, 1, o.y1 / 0.8]); box(o.s0, o.s1, y - 0.03, y + 0.02, d - 0.13, d - 0.08, L.plain, sh(bc, 0.8)); }
  };
  const GF = 4.15, F1 = 7.9, M = W / 2, out = 0.12, pw = 3.5; // Vorsprung und Breite der Seitenfelder
  const ax = [0.35 + pw / 2, 5.0, W - 5.0, W - 0.35 - pw / 2];
  const pair = (c: number, y0: number, y1: number): Op[] => [{ s0: c - 1.22, s1: c - 0.14, y0, y1 }, { s0: c + 0.14, s1: c + 1.22, y0, y1 }], single = (c: number, y0: number, y1: number): Op[] => [{ s0: c - 0.56, s1: c + 0.56, y0, y1 }];
  const pl = 0.95, dw = 0.85; // Sockelhöhe, halbe Türbreite
  // ---- Sockel mit Kellerfenstern ----
  for (const [a, b] of [[0, M - dw - 0.25], [M + dw + 0.25, W]]) box(a, b, 0, pl, -0.05, 0.2, L.rubble, GREY, 1.4);
  box(0, M - dw - 0.25, pl - 0.1, pl, 0, 0.24, L.concrete, GREY); box(M + dw + 0.25, W, pl - 0.1, pl, 0, 0.24, L.concrete, GREY);
  for (const c of [ax[0] - 0.68, ax[0] + 0.68, ax[1], ax[2], ax[3] - 0.68, ax[3] + 0.68]) { box(c - 0.4, c + 0.4, 0.3, 0.76, 0.18, 0.225, L.concrete, STUC); g.quad(P(c - 0.32, 0.36, 0.23), P(c + 0.32, 0.36, 0.23), P(c + 0.32, 0.7, 0.23), P(c - 0.32, 0.7, 0.23), L.cellar, WHITE, [0, 0, 1, 0.9]); }
  // ---- Geschoße ----
  const lv: [number, number, number, number][] = [[pl, GF, 1.45, 3.35], [GF, F1, 5.15, 7.15], [F1, H, 8.75, 10.65]];
  const blinds = [[0.35, 0.35, 0.2, 0, 1, 0.55], [0.3, 0.3, 0.5, 0.15, 0.3, 0.3], [0.5, 0.2, 0.3, 0.3, 0.65, 0.65]];
  lv.forEach(([y0, y1, w0, w1], k) => {
    const lay = L.rustic, t = k === 0 ? 2.6 : 3.4, L0 = [0.35, 0.35 + pw], R0 = [W - 0.35 - pw, W - 0.35];
    const A = pair(ax[0], w0, w1), B = single(ax[1], w0, w1), C = single(ax[2], w0, w1), D = pair(ax[3], w0, w1);
    wall(0, L0[0], y0, y1, 0, [], lay, ochre, t); wall(R0[1], W, y0, y1, 0, [], lay, ochre, t);
    wall(L0[0], L0[1], y0, y1, out, A, lay, ochre, t); wall(R0[0], R0[1], y0, y1, out, D, lay, ochre, t);
    for (const [s, dir] of [[L0[0], -1], [L0[1], 1], [R0[0], -1], [R0[1], 1]]) dir > 0 ? g.quad(P(s, y0, out), P(s, y0, 0), P(s, y1, 0), P(s, y1, out), L.plaster, sh(ochre, 0.9)) : g.quad(P(s, y0, 0), P(s, y0, out), P(s, y1, out), P(s, y1, 0), L.plaster, sh(ochre, 0.9));
    if (k === 0) { // Mitte mit Rundbogentor
      const spring = 2.75, rad = dw, d0 = -0.35, step = 0.24;
      wall(L0[1], M - dw, y0, y1, 0, B, lay, ochre, t); wall(M + dw, R0[0], y0, y1, 0, C, lay, ochre, t);
      const n = 14; for (let i = 0; i < n; i++) {
        const a0 = Math.PI - (i / n) * Math.PI, a1 = Math.PI - ((i + 1) / n) * Math.PI, x0 = M + Math.cos(a0) * rad, x1 = M + Math.cos(a1) * rad, z0 = spring + Math.sin(a0) * rad, z1 = spring + Math.sin(a1) * rad;
        g.quad(P(x0, z0, 0), P(x1, z1, 0), P(x1, y1, 0), P(x0, y1, 0), L.plaster, ochre, [x0 / 3, 0, x1 / 3, 1]); g.quad(P(x0, z0, d0), P(x1, z1, d0), P(x1, z1, 0), P(x0, z0, 0), L.plaster, sh(STUC, 0.75));
        const ro = rad + 0.24, X0 = M + Math.cos(a0) * ro, X1 = M + Math.cos(a1) * ro, Z0 = spring + Math.sin(a0) * ro, Z1 = spring + Math.sin(a1) * ro; // weißer Bogenrahmen
        g.quad(P(x0, z0, 0.1), P(x1, z1, 0.1), P(X1, Z1, 0.1), P(X0, Z0, 0.1), L.plaster, STUC); g.quad(P(X0, Z0, 0.1), P(X1, Z1, 0.1), P(X1, Z1, 0), P(X0, Z0, 0), L.plaster, STUC); g.quad(P(x0, z0, 0), P(x1, z1, 0), P(x1, z1, 0.1), P(x0, z0, 0.1), L.plaster, sh(STUC, 0.7));
        g.quad(P(x0, spring, d0), P(x1, spring, d0), P(x1, z1, d0), P(x0, z0, d0), L.glass, WHITE, [1.3, 5.45, 1.7, 5.6]); // Oberlicht (uv ab 1 = Raum und Gegenüber in der Scheibe)
      }
      for (const a of [0.25, 0.5, 0.75]) { const w = Math.PI * a, s = 0.03; g.quad(P(M - s * Math.sin(w), spring + s * Math.cos(w), d0 + 0.03), P(M + s * Math.sin(w), spring - s * Math.cos(w), d0 + 0.03), P(M + Math.cos(w) * rad + s * Math.sin(w), spring + Math.sin(w) * rad - s * Math.cos(w), d0 + 0.03), P(M + Math.cos(w) * rad - s * Math.sin(w), spring + Math.sin(w) * rad + s * Math.cos(w), d0 + 0.03), L.wood, DWOOD); g.quad(P(M + s * Math.sin(w), spring - s * Math.cos(w), d0 + 0.03), P(M - s * Math.sin(w), spring + s * Math.cos(w), d0 + 0.03), P(M + Math.cos(w) * rad - s * Math.sin(w), spring + Math.sin(w) * rad + s * Math.cos(w), d0 + 0.03), P(M + Math.cos(w) * rad + s * Math.sin(w), spring + Math.sin(w) * rad - s * Math.cos(w), d0 + 0.03), L.wood, DWOOD); }
      for (const s of [-1, 1]) { const a = s < 0 ? M - dw - 0.24 : M + dw, b = a + 0.24; box(a, b, 0.24, spring, -0.02, 0.1, L.plaster, STUC, 2); g.quad(P(M + s * dw, 0, s < 0 ? 0.1 : d0), P(M + s * dw, 0, s < 0 ? d0 : 0.1), P(M + s * dw, spring, s < 0 ? d0 : 0.1), P(M + s * dw, spring, s < 0 ? 0.1 : d0), L.plaster, sh(STUC, 0.8)); }
      // zweiflügelige Holztür mit Kassetten, der rechte Flügel steht offen: dahinter der Hausflur
      { const d = d0 - 1.6, x1 = M + dw, FL = rgb('#8c8474'), WA = rgb('#8f8872'); g.quad(P(M, step, d0), P(x1, step, d0), P(x1, step, d), P(M, step, d), L.concrete, FL, [0, 0, 0.8, 1.4]); g.quad(P(x1, step, d), P(x1, step, d0), P(x1, spring, d0), P(x1, spring, d), L.plaster, WA); g.quad(P(M, step, d0), P(M, step, d), P(M, spring, d), P(M, spring, d0), L.plaster, sh(WA, 0.6)); g.quad(P(M, step, d), P(x1, step, d), P(x1, spring, d), P(M, spring, d), L.plaster, sh(WA, 0.45)); g.quad(P(M, spring, d), P(x1, spring, d), P(x1, spring, d0), P(M, spring, d0), L.plaster, sh(WA, 0.5)); box(x1 - 0.07, x1 - 0.02, step, spring - 0.05, d0 - 0.86, d0 - 0.02, L.wood, DWOOD, 1.2); }
      box(M - dw, M, step, spring, d0 - 0.05, d0, L.wood, DWOOD, 1.2); box(M - dw, M + dw, spring - 0.08, spring + 0.05, d0, d0 + 0.08, L.wood, DWOOD, 1);
      for (const s of [-1]) { const c = M + s * dw * 0.5; for (const [a, b] of [[0.42, 1.05], [1.17, 1.75], [1.87, 2.5]]) { box(c - 0.3, c + 0.3, a, b, d0, d0 + 0.035, L.wood, sh(DWOOD, 1.35), 1.2); box(c - 0.22, c + 0.22, a + 0.08, b - 0.08, d0, d0 + 0.055, L.wood, sh(DWOOD, 0.85), 1.2); } }
      box(M - 0.05, M + 0.01, step, spring, d0, d0 + 0.07, L.wood, DWOOD); box(M - 0.13, M - 0.09, 1.18, 1.36, d0 + 0.03, d0 + 0.11, L.plain, rgb('#b99a4c'));
      box(M - dw - 0.3, M + dw + 0.3, 0, step, -0.35, 0.45, L.concrete, GREY); box(M - dw - 0.3, M + dw + 0.3, 0, 0.18, 0.45, 0.8, L.concrete, GREY);
      box(M - dw - 0.75, M - dw - 0.4, 2.0, 2.24, 0, 0.03, L.plain, rgb('#1f4f8f')); // Hausnummerntafel
    } else { wall(L0[1], R0[0], y0, y1, 0, [...B, ...C, ...single(M, w0, w1)], lay, ochre, t); }
    const all: [Op, number][] = [...A.map((o) => [o, out] as [Op, number]), [B[0], 0], ...(k ? [[single(M, w0, w1)[0], 0] as [Op, number]] : []), [C[0], 0], ...D.map((o) => [o, out] as [Op, number])];
    all.forEach(([o, d], i) => {
      const brown = k === 0 && i >= 3; windowIn(o, d, blinds[k][i % 6], brown ? BROWN : BLIND);
      const e = 0.13; // Stuckrahmen
      box(o.s0 - e, o.s0, o.y0, o.y1, d, d + 0.06, L.plaster, STUC, 2); box(o.s1, o.s1 + e, o.y0, o.y1, d, d + 0.06, L.plaster, STUC, 2); box(o.s0 - e, o.s1 + e, o.y1, o.y1 + 0.16, d, d + 0.07, L.plaster, STUC, 2);
    });
    // Sohlbänke, Verdachungen, Zierfelder unter den Fenstern
    for (const [c, hw, d] of [[ax[0], 1.36, out], [ax[1], 0.7, 0], ...(k ? [[M, 0.7, 0]] : []), [ax[2], 0.7, 0], [ax[3], 1.36, out]]) {
      box(c - hw - 0.06, c + hw + 0.06, w0 - 0.12, w0, d, d + 0.16, L.plaster, STUC, 2);
      if (k) {
        box(c - hw, c + hw, w0 - 0.72, w0 - 0.2, d, d + 0.04, L.plaster, STUC, 2); box(c - hw + 0.12, c + hw - 0.12, w0 - 0.62, w0 - 0.3, d + 0.04, d + 0.055, L.plaster, sh(ochre, 1.15), 2);
        if (k === 1) { box(c - hw - 0.1, c + hw + 0.1, w1 + 0.3, w1 + 0.42, d, d + 0.2, L.plaster, STUC, 2); box(c - hw, c + hw, w1 + 0.16, w1 + 0.3, d, d + 0.1, L.plaster, STUC, 2); box(c - 0.14, c + 0.14, w1 - 0.02, w1 + 0.32, d, d + 0.15, L.plaster, STUC, 2); }
      }
    }
  });
  // senkrechte Zierstreifen (Lisenen) über beide Obergeschoße
  for (const [s, d] of [[0.35 + 0.16, out], [0.35 + pw - 0.16, out], [W - 0.35 - pw + 0.16, out], [W - 0.35 - 0.16, out], [M - 1.15, 0], [M + 1.15, 0]] as [number, number][]) {
    box(s - 0.14, s + 0.14, GF + 0.3, H - 0.75, d, d + 0.05, L.plaster, STUC, 2); for (const o of [-0.06, 0.02]) box(s + o, s + o + 0.04, GF + 0.8, H - 1.5, d + 0.05, d + 0.065, L.plaster, sh(ochre, 1.05), 2);
    box(s - 0.2, s + 0.2, H - 1.2, H - 0.75, d, d + 0.09, L.plaster, STUC, 2); box(s - 0.09, s + 0.09, H - 1.75, H - 1.25, d + 0.05, d + 0.1, L.plaster, STUC, 2);
  }
  // Gesims über dem Erdgeschoß, schwingt sich über der Tür nach oben
  const swing = 1.75, yG = GF - 0.02, hUp = 0.5, prof = (s: number) => { const t = Math.abs(s - M) / swing; return t < 1 ? hUp * (0.5 + 0.5 * Math.cos(Math.PI * t)) : 0; };
  const cuts: number[] = [-0.02, M - swing]; for (let i = 1; i <= 24; i++) cuts.push(M - swing + (i / 24) * swing * 2); cuts.push(W + 0.02);
  for (const [lo, hi, d] of [[0, 0.14, 0.2], [0.14, 0.24, 0.3], [0.24, 0.32, 0.36]]) for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1], b = cuts[i], ya = yG + prof(a), yb = yG + prof(b), u = L.plaster;
    g.quad(P(a, ya + lo, d), P(b, yb + lo, d), P(b, yb + hi, d), P(a, ya + hi, d), u, STUC, [a / 2, 0, b / 2, 0.1]); g.quad(P(a, ya + hi, d), P(b, yb + hi, d), P(b, yb + hi, 0), P(a, ya + hi, 0), u, STUC, [a / 2, 0, b / 2, 0.1]); g.quad(P(a, ya + lo, 0), P(b, yb + lo, 0), P(b, yb + lo, d), P(a, ya + lo, d), u, sh(STUC, 0.7), [a / 2, 0, b / 2, 0.1]);
  }
  // Hauptgesims mit Konsolen
  box(0, W, H - 0.7, H - 0.5, 0, 0.18, L.plaster, STUC, 2); box(-0.02, W + 0.02, H - 0.22, H, 0, 0.5, L.plaster, STUC, 2); for (let s = 0.3; s < W; s += 0.62) box(s - 0.08, s + 0.08, H - 0.5, H - 0.22, 0, 0.4, L.plaster, STUC, 2);
  // ---- Vorgarten: Bruchsteinmauer mit rostbraunem Ziergitter ----
  const D = 4.6, wh = 0.55, gate = 0.95, rust = rgb('#7d452a'), y0 = CURB;
  const ang = Math.atan2(f.dz, -f.dx); // lokale x-Achse = s
  const wallCol = (s0: number, s1: number, d0: number, d1: number, t: number, b = 0) => { const c = P((s0 + s1) / 2, 0, (d0 + d1) / 2); col.box(c[0], c[2], (s1 - s0) / 2, (d1 - d0) / 2, ang, b, t); };
  for (const [a, b] of [[0.1, M - gate], [M + gate, W - 0.1]]) {
    box(a, b, 0, y0 + wh, D - 0.17, D + 0.17, L.rubble, WHITE, 1.3); box(a - 0.03, b + 0.03, y0 + wh, y0 + wh + 0.07, D - 0.21, D + 0.21, L.concrete, GREY); wallCol(a, b, D - 0.21, D + 0.21, y0 + wh + 0.07);
    const gy = y0 + wh + 0.07, gh = 0.62, GD = D - 0.17; wallCol(a, b, GD - 0.015, GD + 0.015, gy + gh, gy); box(a, b, gy + 0.06, gy + 0.09, GD - 0.015, GD + 0.015, L.rust, WHITE); box(a, b, gy + gh - 0.1, gy + gh - 0.07, GD - 0.015, GD + 0.015, L.rust, WHITE);
    const n = Math.round((b - a) / 0.14); for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, post = i % 12 === 0 || i === n, w = post ? 0.025 : 0.007; box(s - w, s + w, gy, gy + gh + (post ? 0.06 : i % 2 ? 0 : -0.07), GD - w, GD + w, L.rust, WHITE); if (!post && i % 3 === 0) box(s - 0.045, s + 0.045, gy + 0.28, gy + 0.37, GD - 0.006, GD + 0.006, L.rust, WHITE);
      if (post) { g.tube(P(s, gy + gh + 0.06, GD), P(s, gy + gh + 0.09, GD), 0.034, 0.034, 8, L.rust, WHITE, true); g.tube(P(s, gy + gh + 0.09, GD), P(s, gy + gh + 0.125, GD), 0.018, 0.034, 8, L.rust, WHITE); g.tube(P(s, gy + gh + 0.125, GD), P(s, gy + gh + 0.165, GD), 0.034, 0.012, 8, L.rust, WHITE, true); for (const y of [0.16, 0.44]) box(s - 0.032, s + 0.032, gy + y, gy + y + 0.022, GD - 0.032, GD + 0.032, L.rust, WHITE); }
      else { const t0 = gy + gh + (i % 2 ? 0 : -0.07); g.tube(P(s, t0 - 0.004, GD), P(s, t0 + 0.022, GD), 0.008, 0.017, 6, L.rust, WHITE); g.tube(P(s, t0 + 0.022, GD), P(s, t0 + 0.075, GD), 0.017, 0.001, 6, L.rust, WHITE); /* Lanzenspitze */ for (const y of [0.2, 0.42]) box(s - 0.012, s + 0.012, gy + y, gy + y + 0.014, GD - 0.012, GD + 0.012, L.rust, WHITE); }
      if (!post && i % 3 === 1 && i < n - 1 && (i + 1) % 12) for (const v of [1, -1]) { const pts: number[][] = []; for (let k = 0; k <= 9; k++) { const w = (k / 9) * 5.2, r = 0.05 * (1 - k / 13), q = P(s + 0.07 + 0.062 * -1 + Math.cos(w) * -r + 0.055, gy + 0.325 + v * (0.055 + 0.028) + Math.sin(w) * r * v * -1, GD); pts.push([...q, 0.0055 * (1 - k / 22)]); } g.pipe(pts, 4, L.rust, WHITE); } } // Schnecken im Gitter
  }
  for (const s of [M - gate, M + gate]) { box(s - 0.2, s + 0.2, 0, 1.45, D - 0.22, D + 0.22, L.rubble, WHITE, 1.3); box(s - 0.25, s + 0.25, 1.45, 1.55, D - 0.27, D + 0.27, L.concrete, GREY); wallCol(s - 0.22, s + 0.22, D - 0.24, D + 0.24, 1.55); }
  for (const s of [0.12, W - 0.12]) { box(s - 0.12, s + 0.12, 0, y0 + wh, 0.2, D, L.rubble, WHITE, 1.3); wallCol(s - 0.12, s + 0.12, 0.2, D, y0 + wh); }
  wallCol(M - dw - 0.3, M + dw + 0.3, 0, 0.45, 0.24); void rust;
  // Fallrohre mit Schellen, Laterne, Klingelplatte und Briefkasten
  for (const s of [0.18, W - 0.18]) { const c = rgb('#7f7b74'); g.tube(P(s, 0.9, 0.09), P(s, H - 0.75, 0.09), 0.05, 0.05, 7, L.plain, c); g.tube(P(s, H - 0.75, 0.09), P(s, H - 0.1, 0.42), 0.05, 0.055, 7, L.plain, c); g.tube(P(s, 0.05, 0.27), P(s, 0.9, 0.27), 0.055, 0.055, 7, L.plain, rgb('#5d5a55')); g.tube(P(s, 0.9, 0.27), P(s, 1.05, 0.09), 0.055, 0.052, 7, L.plain, rgb('#5d5a55')); for (let y = 1.6; y < H - 1; y += 2.2) g.tube(P(s, y, 0.09), P(s, y + 0.05, 0.09), 0.065, 0.065, 7, L.plain, sh(c, 0.65), true); }
  { const s = M + dw + 0.52, I = rgb('#232527'), lp = P(s, 2.45, 0.32); if (!(g instanceof Void)) lamps.set('haus24', [[lp[0], lp[1] + g.lift, lp[2], 0.3]]); box(s - 0.02, s + 0.02, 2.62, 2.66, 0, 0.24, L.plain, I); g.tube(P(s, 2.62, 0.2), P(s, 2.7, 0.2), 0.12, 0.02, 6, L.plain, I); g.tube(P(s, 2.36, 0.2), P(s, 2.62, 0.2), 0.055, 0.085, 6, L.plain + GLOW, rgb('#ffe2b0')); g.tube(P(s, 2.32, 0.2), P(s, 2.36, 0.2), 0.03, 0.06, 6, L.plain, I); g.pipe([[...P(s, 2.3, 0.02), 0.009], [...P(s, 2.42, 0.03), 0.009], [...P(s, 2.56, 0.1), 0.009], [...P(s, 2.64, 0.2), 0.008]], 4, L.plain, I); box(s - 0.09, s + 0.09, 1.38, 1.62, 0, 0.018, L.plain, rgb('#b99a4c')); for (let e = 0; e < 3; e++) { box(s - 0.07, s + 0.02, 1.41 + e * 0.067, 1.445 + e * 0.067, 0.018, 0.021, L.plain, rgb('#f2f0e6')); g.tube(P(s + 0.055, 1.428 + e * 0.067, 0.018), P(s + 0.055, 1.428 + e * 0.067, 0.028), 0.011, 0.009, 7, L.plain, rgb('#e8e2d0'), true); } }
  { const s = M - gate, F = D + 0.22, G = rgb('#2f5a44'); box(s - 0.13, s + 0.13, 0.82, 1.18, F, F + 0.11, L.plain, G); box(s - 0.15, s + 0.15, 1.18, 1.215, F, F + 0.14, L.plain, sh(G, 0.8)); box(s - 0.09, s + 0.09, 1.09, 1.115, F + 0.11, F + 0.114, L.plain, rgb('#111')); box(s - 0.06, s + 0.06, 0.93, 0.99, F + 0.11, F + 0.114, L.plain, rgb('#efeee8')); }
  // kleine Büsche im Vorgarten
  for (const [s, d, r] of [[1.4, 2.2, 0.45], [2.9, 1.5, 0.55], [4.7, 2.6, 0.4], [W - 1.5, 1.7, 0.5], [W - 3.2, 2.6, 0.42], [W - 4.8, 1.6, 0.5]]) { const p = P(s, 0, d); if (!(g instanceof Void)) shrubs.push([p[0], p[2], r * 1.7]); }
}
export function bush(g: Geo, p: V3, r: number, c: RGB = [1, 1, 1]) {
  const k = g.p.length / 3, nu = 9, nv = 5; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu) * 6.2832, e = (j / nv) * 1.5708, w = 1 + 0.14 * Math.sin(i * 2.4 + j * 3) * (i === nu ? 0 : 1) * (i ? 1 : 0), n: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; g.v([p[0] + n[0] * r * w, CURB - 0.05 + n[1] * r * 1.5 * w, p[2] + n[2] * r * w], n, (i / nu) * 3, j / nv, L.hedge, c); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i, b = a + nu + 1; g.i.push(a, b, b + 1, a, b + 1, a + 1); }
}
/** Merkmale der Nachbarhäuser */
export function dressNeighbours(kind: string, g: Geo, col: Collision, r: number[], m: number) {
  if (kind === 'izum' && m > 0) { // Stützen unter dem auskragenden Obergeschoß
    let x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    for (const z of [z0 + 1, z1 - 1]) for (const x of [x1 - 1, x1 - 7]) { g.tube([x, 0, z], [x, m, z], 0.2, 0.2, 12, L.concrete, rgb('#dedcd6')); col.cyl(x, z, 0.2, 0, m); }
  }
}
