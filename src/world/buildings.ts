import { Shade } from './shade';
import { Geo, Void, L, RGB, rgb, V3, WHITE } from './geo';
import { hash2, lerp } from '../util';
import type { Collision, Facet } from '../collision';
import { relief } from './relief';
import { GLOW } from './env';
import { isSchool, schoolEdge } from './school';
import { dressFlat, dressRoof, stack, Slope } from './roofs';
import { buildHouse24, dressNeighbours } from './house24';

export interface BData { p: number[][]; e: string; h: number; n: number; s: number; r: number; m?: number; c?: string; g?: 1; col?: string; rc?: string; rv?: number[]; rf?: number[][]; nr?: 1; fr?: number[][] }
// Marburger Palette: Ocker, Schönbrunnergelb, Altrosa, Lindgrün, Creme, Grau
const HIST = ['#d9b36a', '#e3c98a', '#d8a58c', '#c9cda6', '#ead9b4', '#cfc6b4', '#dcb48a', '#b9c4b4', '#e6d3a3', '#c98f6a'].map(rgb);
const MOD = ['#e6dfd0', '#d9d4c8', '#e2cfa6', '#cfc4b0', '#d6b79a', '#c5cbc6', '#e8dcc0'].map(rgb);
const OFF = ['#e4e4e0', '#d5d6d4', '#c9ccc9', '#e3ddcf'].map(rgb);
const SHED = ['#b8b0a2', '#c9bfa8', '#a89f92'].map(rgb);
const ROOF = ['#a5533a', '#96492f', '#b0644a', '#8a4a38', '#7c5a4c'].map(rgb);
const STONE = rgb('#b9b0a0'), WHITEW = rgb('#efe9dc');
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Grundhöhe eines Hauses: Mitte der Straßenseite, sonst knapp über dem tiefsten Punkt */
function seatOf(e: string, rings: number[][]) {
  const r = rings[0], f = e.split('|')[0], n = r.length / 2; let lo = 1e9, hi = -1e9, L = 0, y = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, h = relief.h(r[i * 2], r[i * 2 + 1]), h2 = relief.h(r[j * 2], r[j * 2 + 1]); lo = Math.min(lo, h); hi = Math.max(hi, h); if (f[i] === '3') { const l = Math.hypot(r[j * 2] - r[i * 2], r[j * 2 + 1] - r[i * 2 + 1]); L += l; y += (l * (h + h2)) / 2; } }
  if (hi - lo < 0.01) return { y: lo, lo, hi }; y = L ? y / L : lo + (hi - lo) * 0.35; return { y: Math.min(y, lo + 2.6), lo, hi };
}
/** Fenster und Haustüren je Kachel für town.ts: x, y, z, Blick nach außen, Breite, Höhe, Art (0 Fenster, 1 alte, 2 neue Tür) */
export const OPEN = new Map<string, number[][]>();
/** Grundhöhen der zuletzt gebauten Häuser [Höhe, Ring], für Geschäftsfronten */
export const seats: [number, number[]][] = [];
export function* buildBuildings(list: BData[], col: Collision, g: Geo, D: Geo, fronts: number[][] = [], sh?: Shade) {
  for (const b of list) { yield;
    const rings = b.p.map((r) => r.map((v) => v / 100)), m = (b.m ?? 0) / 100, r0 = rings[0], seat = seatOf(b.e, rings), Y = seat.y, /* am Steilhang so hoch, dass das Dach bergseitig aus dem Boden ragt */ H = b.c || m ? b.h / 100 : Math.max(b.h / 100, seat.hi - Y + 1.8); g.H = D.H = null; g.lift = D.lift = col.lift = Y; seats.push([Y, r0]);
    { const lo = m ? m : seat.lo - Y - 0.4; if (b.rf && b.rv) { const v = b.rv, F: Facet[] = []; let mx = 0; for (let i = 2; i < v.length; i += 3) mx = Math.max(mx, v[i] / 100); for (const f of b.rf) { const P = f.map((k) => [v[k * 3] / 100, v[k * 3 + 1] / 100, v[k * 3 + 2] / 100]); let nx = 0, ny = 0, nz = 0, X = 0, Y1 = 0, Z = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; nx += (p[2] - q[2]) * (p[1] + q[1]); ny += (p[1] - q[1]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[2] + q[2]); X += p[0] / P.length; Z += p[1] / P.length; Y1 += p[2] / P.length; }); if (Math.abs(ny) < 1e-4) continue; const a = -nx / ny, c = -nz / ny; F.push({ r: P.flatMap((p) => [p[0], p[1]]), a, b: c, c: H + Y1 - a * X - c * Z }); } col.poly(rings, lo, H + mx, 0, F, H); } else col.poly(rings, lo, H); }
    const seed = b.r, pick = (a: RGB[]) => a[Math.floor(seed * 997) % a.length];
    let tint = b.col ? rgb(b.col) : pick(b.s === 0 ? HIST : b.s === 1 ? MOD : b.s === 2 ? OFF : SHED);
    if (b.c === 'h24') tint = rgb('#d6ae66'); if (b.c === 'h26') tint = rgb('#eadfc2'); if (b.c === 'h22') tint = rgb('#a3907a'); if (b.c === 'izum') tint = rgb('#e9e8e2');
    const plain = b.c === 'h22' ? L.rough : L.plaster, plinth = b.s === 3 ? 0 : b.s === 0 ? 0.65 : 0.4;
    const base = m > 0 ? m : 0, gfH = b.s === 0 ? 4.0 : b.c === 'izum' ? 3.6 : 3.1, floors = Math.max(1, b.n);
    const edges = b.e.split('|'), once = new Set<string>();
    for (const [ri, r] of rings.entries()) {
      const n = r.length / 2; let frontDone = false;
      // längste Straßenkante bekommt die Haustür
      let best = -1, bl = 0; for (let i = 0; i < n; i++) if (edges[ri][i] === '3') { const l = Math.hypot(r[(i * 2 + 2) % r.length] - r[i * 2], r[(i * 2 + 3) % r.length] - r[i * 2 + 1]); if (l > bl) { bl = l; best = i; } }
      if (best < 0) for (let i = 0; i < n; i++) { const l = Math.hypot(r[(i * 2 + 2) % r.length] - r[i * 2], r[(i * 2 + 3) % r.length] - r[i * 2 + 1]); if (l > bl && edges[ri][i] === '0') { bl = l; best = i; } }
      for (let i = 0; i < n; i++) {
        if (!(D instanceof Void)) yield; let f = edges[ri][i]; if (f === '4') { if (seat.hi - seat.lo < 0.25) continue; f = '1'; }
        const ax = r[i * 2], az = r[i * 2 + 1], bx = r[(i * 2 + 2) % r.length], bz = r[(i * 2 + 3) % r.length], len = Math.hypot(bx - ax, bz - az); if (len < 0.05) continue;
        const dx = (bx - ax) / len, dz = (bz - az) / len, nx = dz, nz = -dx; // nach außen
        // s läuft von außen gesehen links (B) nach rechts (A)
        const P = (s: number, y: number, d: number): V3 => [bx - dx * s + nx * d, y, bz - dz * s + nz * d];
        const shelf = (e0: number, e1: number, d: number, b0: number, t0: number, top: number) => { const a = Math.atan2(nx, nz), w = (e1 - e0) / 2, box = (s: number, q: number, hx: number, hz: number, y0: number, y1: number, f = 0) => { const c = P(s, 0, q); col.box(c[0], c[2], hx, hz, a, y0, y1, f); }; box(e0 + w, d / 2, w, d / 2, b0, t0); box(e0 + w, d - 0.035, w, 0.035, t0, top, 1); for (const s of [e0 + 0.03, e1 - 0.03]) box(s, d / 2, 0.03, d / 2, t0, top, 1); }; // Balkon begehbar
        const strip = (y0: number, y1: number, d: number, l: number, c: RGB, sc = 2) => { const f = Math.min(0.045, d * 0.7), yf = y1 - f; /* Fase */ g.quad(P(-d, y0, d), P(len + d, y0, d), P(len + d, yf, d), P(-d, yf, d), l, c, [0, y0 / sc, len / sc, y1 / sc]); g.quad(P(-d, yf, d), P(len + d, yf, d), P(len + d, y1, 0), P(-d, y1, 0), l, c, [0, 0, len / sc, d / sc]); if (y0 > 0.1) g.quad(P(-d, y0, 0), P(len + d, y0, 0), P(len + d, y0, d), P(-d, y0, d), l, mul(c, 0.8), [0, 0, len / sc, d / sc]); };
        if (len > 0.4 && f !== '2') sh?.wall(bx, bz, ax, az, nx, nz, m === 0, b.c === 'h24' && nx < -0.9 ? 0 : b.s === 0 && !(f === '1') && len >= 1.5 && !isSchool(b.c) ? H - 0.42 : H, Y);
        if (b.c === 'h24' && nx < -0.9 && len > 8) { buildHouse24(g, P, len, H, tint, col, { bx, bz, dx, dz, nx, nz }); continue; }
        if (m === 0) { const T = relief.cuts(bx, bz, ax, az), gy = (s: number) => relief.h(bx - dx * s, bz - dz * s) - Y; for (let k = 1; k < T.length; k++) { const s0 = T[k - 1] * len, s1 = T[k] * len, y0 = gy(s0), y1 = gy(s1); if (Math.min(y0, y1) < -0.02) g.quad(P(s0, Math.min(0, y0) - 0.25, 0.05), P(s1, Math.min(0, y1) - 0.25, 0.05), P(s1, 0.02, 0.05), P(s0, 0.02, 0.05), L.concrete, mul(STONE, 0.92), [s0 / 2, y0 / 2, s1 / 2, 0]); } } // Sockelmauer am Hang
        if (isSchool(b.c)) { schoolEdge(g, D, col, b, m, H, bx, bz, ax, az, once); continue; }
        const blind = f === '1' || f === '2' || len < 1.5, bay = b.s === 0 ? 2.9 : b.s === 2 ? 3.4 : b.c === 'izum' ? 3.2 : 3.0, nb = Math.max(1, Math.round((len - 0.6) / bay)), side = blind ? 0 : Math.max(0, (len - nb * bay) / 2) * 0.6, bw = (len - side * 2) / nb;
        const isFront = i === best && !frontDone && m === 0; if (isFront) frontDone = true;
        const door = isFront ? Math.floor(nb / 2) : -1, shops = b.s !== 3 && f === '3' && r0[1] > 70 && len > 6 && seed > 0.35;
        let y = base, fl = m > 0 ? 1 : 0; const nF = m > 0 ? floors - 1 : floors, first = m > 0 ? 0 : floors > 1 ? gfH : H, fh = nF - (m > 0 ? 0 : 1) > 0 ? (H - base - (m > 0 ? 0 : first)) / (nF - (m > 0 ? 0 : 1)) : 0;
        const cols = b.c ? 2 : Math.floor(hash2(seed * 91 + i, 3) * 3) + 2, balc = !blind && b.s === 1 && floors >= 3 && len > (b.c ? 2.5 : 9) && (b.c ? b.c === 'h26' && nx < -0.9 : hash2(seed * 33, i) > 0.45);
        while (y < H - 0.3) {
          const h = fl === 0 ? first : fh, y1 = Math.min(H, y + h), dark = y < 0.1 ? mul(tint, 0.86) : tint;
          if (blind) g.quad(P(0, y, 0), P(len, y, 0), P(len, y1, 0), P(0, y1, 0), plain, tint, [0, 0, len / 3, (y1 - y) / 3], dark);
          else {
            if (side > 0.02) { const pl = b.s === 0 && fl === 0 ? L.rustic : plain; g.quad(P(0, y, 0), P(side, y, 0), P(side, y1, 0), P(0, y1, 0), pl, tint, [0, 0, side / 3, 1], dark); g.quad(P(len - side, y, 0), P(len, y, 0), P(len, y1, 0), P(len - side, y1, 0), pl, tint, [0, 0, side / 3, 1], dark); }
            for (let q = 0; q < nb; q++) {
              const h1 = hash2(seed * 77 + q * 3.1 + i, fl * 7.7 + 1); let l: number;
              if (b.g) l = L.glassGF; else if (b.s === 3) l = isFront && H < 4 ? L.garage : h1 > 0.6 ? L.modWin : L.plaster;
              else if (fl === 0) l = q === door ? (b.s === 0 ? L.histDoor : L.modEntry) : shops ? L.shop : b.s === 0 ? L.histGF : b.s === 2 ? L.glassGF : h1 > 0.6 ? L.modWin2 : L.modWin;
              else if (b.s === 0 && r0[1] > 330 && !b.c && seed < 0.55 && floors < 5) l = seed < 0.33 ? L.histShut : L.histShut2; else if (b.s === 0) l = floors > 2 && fl === 1 ? L.histWin : h1 > 0.7 ? L.histWin2 : (fl % 2 ? L.histWin : L.histWin2);
              else if (b.s === 2) l = L.strip; else l = balc && q % cols === 1 ? L.modDoor : h1 > 0.62 ? L.modWin2 : L.modWin;
              const s0 = side + q * bw, wx = 1 + Math.floor(hash2(seed * 51 + q, fl + i * 9) * 60), wy = 1 + Math.floor(h1 * 60); g.quad(P(s0, y, 0), P(s0 + bw, y, 0), P(s0 + bw, y1, 0), P(s0, y1, 0), l, tint, [wx, wy, wx + 1, wy + 1], dark); // ganzzahliger Versatz = Kennung des Fensters (Licht bei Nacht)
              if (sh && fl < 4 && !b.g) { const hist = l === L.histWin || l === L.histWin2, md = l === L.modWin || l === L.modWin2, dr = l === L.histDoor || l === L.modEntry, R = hist ? [166, 346, 120, 420] : md ? [120, 392, 130, 382] : l === L.histDoor ? [150, 362, 76, 512] : [110, 402, 60, 512]; if (dr || (fl > 0 && (hist || md) && h1 >= (r0[1] > 330 ? 0.34 : 0.17))) { const c = P(s0 + (bw * (R[0] + R[1])) / 1024, 0, 0), y0 = y + (y1 - y) * (1 - R[3] / 512), w = (bw * (R[1] - R[0])) / 512, hh = ((y1 - y) * (R[3] - R[2])) / 512; let o = OPEN.get(col.owner); if (!o) OPEN.set(col.owner, (o = [])); o.push([c[0], Y + y0 + (dr ? CURB : 0), c[2], Math.atan2(nx, nz), w, hh - (dr ? CURB : 0), dr ? (l === L.histDoor ? 1 : 2) : 0]); } }
              // Fensterbänke, Blumenkästen, Kellerfenster, Vordach (nur im Nahbereich sichtbar)
              const hw = l === L.histShut || l === L.histShut2 || l === L.histWin || l === L.histWin2 || l === L.histGF, mw = l === L.modWin || l === L.modWin2; if (fl < 3 && !b.g && (hw || mw)) { const yb = y + (y1 - y) * (hw ? 0.156 : 0.24), p0 = s0 + bw * (hw ? 0.26 : 0.2), p1 = s0 + bw * (hw ? 0.74 : 0.8), d = hw ? 0.15 : 0.12, c = hw ? WHITEW : rgb('#bdbab2'); D.quad(P(p0, yb - 0.05, d), P(p1, yb - 0.05, d), P(p1, yb + 0.02, d), P(p0, yb + 0.02, d), L.concrete, c, [0, 0, 1, 0.05]); D.quad(P(p0, yb + 0.02, d), P(p1, yb + 0.02, d), P(p1, yb + 0.035, 0), P(p0, yb + 0.035, 0), L.concrete, c, [0, 0, 1, 0.1]); D.quad(P(p0, yb - 0.05, 0), P(p1, yb - 0.05, 0), P(p1, yb - 0.05, d), P(p0, yb - 0.05, d), L.concrete, mul(c, 0.6), [0, 0, 1, 0.1]);
                if (fl > 0 && h1 < (r0[1] > 330 ? 0.34 : 0.17)) { const f0 = p0 + 0.12, f1 = p1 - 0.12, R3 = (ya: number, yb2: number, da: number, db: number, l2: number, c2: RGB) => { D.quad(P(f0, ya, db), P(f1, ya, db), P(f1, yb2, db), P(f0, yb2, db), l2, c2, [0, 0, 1.4, 0.2]); D.quad(P(f0, yb2, db), P(f1, yb2, db), P(f1, yb2, da), P(f0, yb2, da), l2, c2, [0, 0, 1.4, 0.2]); D.quad(P(f1, ya, db), P(f1, ya, da), P(f1, yb2, da), P(f1, yb2, db), l2, c2, [0, 0, 0.2, 0.2]); D.quad(P(f0, ya, da), P(f0, ya, db), P(f0, yb2, db), P(f0, yb2, da), l2, c2, [0, 0, 0.2, 0.2]); }; R3(yb + 0.03, yb + 0.17, 0.02, 0.18, L.plain, rgb('#7c4a34')); R3(yb + 0.17, yb + 0.3, 0.0, 0.22, L.hedge, rgb('#cfe0b0')); const fc = rgb(['#d8323c', '#e86aa0', '#f2c13a'][Math.floor(h1 * 60) % 3]); for (let e = 0; e < 7; e++) { const x = f0 + 0.08 + ((f1 - f0 - 0.16) * e) / 6, yy = yb + 0.24 + hash2(e, h1 * 99) * 0.08; D.quad(P(x - 0.035, yy, 0.235), P(x + 0.035, yy, 0.235), P(x + 0.035, yy + 0.07, 0.225), P(x - 0.035, yy + 0.07, 0.225), L.plain, fc); } } }
              const bx = (p: number, e: number, ya: number, yb2: number, da: number, db: number, l2: number, c2: RGB) => { D.quad(P(p, ya, db), P(e, ya, db), P(e, yb2, db), P(p, yb2, db), l2, c2, [0, 0, (e - p) / 2, (yb2 - ya) / 2]); D.quad(P(p, yb2, db), P(e, yb2, db), P(e, yb2, da), P(p, yb2, da), l2, c2, [0, 0, (e - p) / 2, 0.1]); D.quad(P(p, ya, da), P(e, ya, da), P(e, ya, db), P(p, ya, db), l2, mul(c2, 0.62), [0, 0, (e - p) / 2, 0.1]); D.quad(P(e, ya, db), P(e, ya, da), P(e, yb2, da), P(e, yb2, db), l2, c2, [0, 0, 0.1, 0.1]); D.quad(P(p, ya, da), P(p, ya, db), P(p, yb2, db), P(p, yb2, da), l2, c2, [0, 0, 0.1, 0.1]); };
              if (fl < 4 && !b.g && (l === L.histWin || l === L.histGF)) { const yt = y + (y1 - y) * 0.785, p0 = s0 + bw * 0.285, p1 = s0 + bw * 0.715; bx(p0 + 0.03, p1 - 0.03, yt - 0.05, yt + 0.02, 0, 0.07, L.plaster, WHITEW); bx(p0 - 0.03, p1 + 0.03, yt + 0.02, yt + 0.075, 0, 0.14, L.plaster, WHITEW); } // Verdachung
              if (!D.lite && fl < 4 && !b.g && (l === L.histWin || l === L.histWin2 || l === L.histGF)) { const h0 = y + (y1 - y) * 0.185, h9 = y + (y1 - y) * 0.765, w0 = l === L.histGF ? 0.29 : 0.278; for (const a of [w0, 1 - w0 - 0.042]) { bx(s0 + bw * a, s0 + bw * (a + 0.042), h0, h9, 0, 0.055, L.plaster, WHITEW); if (fl) bx(s0 + bw * (a - 0.006), s0 + bw * (a + 0.048), y + (y1 - y) * 0.09, h0 - 0.1, 0, 0.1, L.plaster, WHITEW); } if (l === L.histWin) bx(s0 + bw * 0.47, s0 + bw * 0.53, h9 - 0.06, h9 + 0.17, 0, 0.12, L.plaster, WHITEW); } // Gewände, Konsolen, Schlussstein
              if (fl === 0 && (l === L.histDoor || l === L.modEntry)) { const c0 = s0 + bw * (l === L.histDoor ? 0.2 : 0.06), I = rgb('#2c2e30'); bx(c0 + 0.03, c0 + 0.09, 2.42, 2.5, 0, 0.16, L.plain, I); bx(c0 - 0.03, c0 + 0.15, 2.38, 2.42, 0.03, 0.21, L.plain, I); bx(c0, c0 + 0.12, 2.12, 2.38, 0.06, 0.18, L.plain + GLOW, rgb('#ffe2b0')); bx(c0 + 0.01, c0 + 0.11, 2.08, 2.12, 0.07, 0.17, L.plain, I); // Wandleuchte
                if (l === L.modEntry) for (let e = 0; e < 4; e++) { const X = c0 - 0.06 + (e % 2) * 0.29, Y2 = 1.05 + (e >> 1) * 0.22; bx(X, X + 0.27, Y2, Y2 + 0.2, 0, 0.11, L.plain, rgb('#a9adb0')); bx(X + 0.03, X + 0.24, Y2 + 0.135, Y2 + 0.155, 0.11, 0.115, L.plain, rgb('#22242a')); bx(X + 0.06, X + 0.16, Y2 + 0.05, Y2 + 0.09, 0.11, 0.114, L.plain, rgb('#f0efe8')); } else { bx(c0 - 0.1, c0 + 0.2, 1.12, 1.5, 0, 0.12, L.plain, rgb('#3f5a48')); bx(c0 - 0.06, c0 + 0.16, 1.4, 1.425, 0.12, 0.125, L.plain, I); bx(c0 - 0.12, c0 + 0.22, 1.5, 1.53, 0, 0.14, L.plain, rgb('#334a3b')); } } // Briefkästen
              if (fl === 0 && (l === L.histDoor || l === L.modEntry)) { const hist = l === L.histDoor, m0 = s0 + bw * (hist ? 0.53 : 0.505), M = rgb(hist ? '#b8924a' : '#c3c7ca'), n0 = s0 + bw * (hist ? 0.79 : 0.85), kn = Math.min(12, Math.max(4, floors * 2)); bx(m0, m0 + 0.045, 1.12, 1.36, -0.02, 0.012, L.plain, M); bx(m0 + 0.012, m0 + 0.15, 1.265, 1.29, 0.03, 0.055, L.plain, M); bx(m0 + 0.012, m0 + 0.034, 1.265, 1.29, 0, 0.055, L.plain, M); // Türgriff
                bx(n0, n0 + 0.17, 1.38, 1.44 + kn * 0.0175, 0, 0.022, L.plain, rgb('#b9b6ae')); bx(n0 + 0.05, n0 + 0.12, 1.455 + kn * 0.0175, 1.5 + kn * 0.0175, 0, 0.02, L.plain, rgb('#3b3d40')); for (let e = 0; e < kn; e++) { const X = n0 + 0.015 + (e % 2) * 0.075, Y2 = 1.4 + Math.floor(e / 2) * 0.034; D.quad(P(X, Y2, 0.024), P(X + 0.045, Y2, 0.024), P(X + 0.045, Y2 + 0.018, 0.024), P(X, Y2 + 0.018, 0.024), L.plain, rgb('#f2f0e6')); bx(X + 0.05, X + 0.062, Y2 + 0.002, Y2 + 0.014, 0.02, 0.028, L.plain, rgb('#5a5c5e')); } } // Klingeltafel
              if (fl === 0 && b.s === 0 && q !== door && q % 2 === 0 && m === 0 && !b.g) { const c0 = s0 + bw / 2; D.quad(P(c0 - 0.42, 0.22, 0.056), P(c0 + 0.42, 0.22, 0.056), P(c0 + 0.42, 0.54, 0.056), P(c0 - 0.42, 0.54, 0.056), L.cellar, WHITE, [0, 0, 1, 0.45]); }
              if (l === L.modEntry && !fronts.some((o) => { const c = P(s0 + bw / 2, 0, 0); return Math.hypot(o[1] / 100 - c[0], o[2] / 100 - c[2]) < 1.8 + bw / 2; })) { const e0 = s0 + bw * 0.1, e1 = s0 + bw * 0.9, yy = y + (y1 - y) * 0.93, c = rgb('#9a9c9c'); g.quad(P(e0, yy, 1.1), P(e1, yy, 1.1), P(e1, yy + 0.12, 1.1), P(e0, yy + 0.12, 1.1), L.concrete, c); g.quad(P(e0, yy + 0.12, 1.1), P(e1, yy + 0.12, 1.1), P(e1, yy + 0.12, 0), P(e0, yy + 0.12, 0), L.concrete, c); g.quad(P(e0, yy, 0), P(e1, yy, 0), P(e1, yy, 1.1), P(e0, yy, 1.1), L.concrete, mul(c, 0.6)); g.quad(P(e1, yy, 1.1), P(e1, yy, 0), P(e1, yy + 0.12, 0), P(e1, yy + 0.12, 1.1), L.concrete, c); g.quad(P(e0, yy, 0), P(e0, yy, 1.1), P(e0, yy + 0.12, 1.1), P(e0, yy + 0.12, 0), L.concrete, c); g.quad(P(e0, CURB, 0.9), P(e1, CURB, 0.9), P(e1, CURB + 0.1, 0.9), P(e0, CURB + 0.1, 0.9), L.concrete, STONE); g.quad(P(e0, CURB + 0.1, 0.9), P(e1, CURB + 0.1, 0.9), P(e1, CURB + 0.1, 0), P(e0, CURB + 0.1, 0), L.concrete, STONE); D.quad(P(e0 + 0.5, CURB + 0.106, 0.75), P(e1 - 0.5, CURB + 0.106, 0.75), P(e1 - 0.5, CURB + 0.106, 0.15), P(e0 + 0.5, CURB + 0.106, 0.15), L.plain, rgb('#3a3330')); }
              if (b.s === 0 && fl === 1 && isFront && !b.c && q === Math.floor(nb / 2) && hash2(seed * 13, 2) > 0.45) { // schmiedeeiserner Balkon über dem Tor
                const e0 = s0 + 0.2, e1 = s0 + bw - 0.2, d = 0.85, I = rgb('#26282a'); shelf(e0, e1, d, y - 0.05, y + 0.12, y + 1.05); g.quad(P(e0, y - 0.05, d), P(e1, y - 0.05, d), P(e1, y + 0.12, d), P(e0, y + 0.12, d), L.concrete, STONE); g.quad(P(e0, y + 0.12, d), P(e1, y + 0.12, d), P(e1, y + 0.12, 0), P(e0, y + 0.12, 0), L.concrete, STONE); g.quad(P(e0, y - 0.05, 0), P(e1, y - 0.05, 0), P(e1, y - 0.05, d), P(e0, y - 0.05, d), L.concrete, mul(STONE, 0.6)); g.quad(P(e1, y - 0.05, d), P(e1, y - 0.05, 0), P(e1, y + 0.12, 0), P(e1, y + 0.12, d), L.concrete, STONE); g.quad(P(e0, y - 0.05, 0), P(e0, y - 0.05, d), P(e0, y + 0.12, d), P(e0, y + 0.12, 0), L.concrete, STONE);
                const bar = (x: number, dd: number, ya: number, yb: number, w: number, w2: number) => { D.quad(P(x - w, ya, dd + w2), P(x + w, ya, dd + w2), P(x + w, yb, dd + w2), P(x - w, yb, dd + w2), L.plain, I); D.quad(P(x + w, ya, dd + w2), P(x + w, ya, dd - w2), P(x + w, yb, dd - w2), P(x + w, yb, dd + w2), L.plain, I); D.quad(P(x - w, ya, dd - w2), P(x - w, ya, dd + w2), P(x - w, yb, dd + w2), P(x - w, yb, dd - w2), L.plain, I); }; const mx = (e0 + e1) / 2, hx = (e1 - e0) / 2; bar(mx, d - 0.03, y + 1.0, y + 1.05, hx, 0.025); bar(mx, d - 0.03, y + 0.2, y + 0.23, hx, 0.012); for (const x of [e0 + 0.03, e1 - 0.03]) bar(x, d / 2, y + 1.0, y + 1.05, 0.025, d / 2); const k = Math.round((e1 - e0) / 0.17); for (let u = 0; u <= k; u++) bar(e0 + 0.02 + ((e1 - e0 - 0.04) * u) / k, d - 0.03, y + 0.12, y + 1.0, 0.01, 0.01); for (const x of [e0 + 0.03, e1 - 0.03]) for (let u = 1; u < 5; u++) bar(x, (d * u) / 5, y + 0.12, y + 1.0, 0.01, 0.01); }
              if (l === L.modDoor) { // Balkon
                const c = b.c === 'h26' ? rgb('#8f9295') : hash2(seed, 5) > 0.5 ? rgb('#c9c6be') : mul(tint, 0.9), d = 1.05, e0 = s0 + 0.15, e1 = s0 + bw - 0.15; shelf(e0, e1, d, y - 0.12, y + 0.04, y + 0.95);
                const bx0 = (p: number, q2: number, ya: number, yb: number, da: number, db: number) => { g.quad(P(p, ya, db), P(q2, ya, db), P(q2, yb, db), P(p, yb, db), L.concrete, c, [0, 0, (q2 - p) / 2, (yb - ya) / 2]); g.quad(P(q2, ya, db), P(q2, ya, da), P(q2, yb, da), P(q2, yb, db), L.concrete, c, [0, 0, (db - da) / 2, (yb - ya) / 2]); g.quad(P(p, ya, da), P(p, ya, db), P(p, yb, db), P(p, yb, da), L.concrete, c, [0, 0, (db - da) / 2, (yb - ya) / 2]); g.quad(P(p, yb, db), P(q2, yb, db), P(q2, yb, da), P(p, yb, da), L.concrete, c); g.quad(P(p, ya, da), P(q2, ya, da), P(q2, ya, db), P(p, ya, db), L.concrete, mul(c, 0.6)); };
                bx0(e0, e1, y - 0.12, y + 0.04, 0, d); bx0(e0, e1, y + 0.04, y + 0.95, d - 0.07, d); bx0(e0, e0 + 0.06, y + 0.04, y + 0.95, 0, d - 0.07); bx0(e1 - 0.06, e1, y + 0.04, y + 0.95, 0, d - 0.07);
              }
            }
          }
          if (fl === 0 && !blind && b.s === 0) strip(y1 - 0.12, y1 + 0.12, 0.13, L.plaster, WHITEW);
          y = y1; fl++;
        }
        if (!blind && b.s < 2 && m === 0 && len > 5) { const c = rgb('#8d8a85'), t = H - 0.14, x = 0.22, d = 0.12; D.tube(P(x, 0.25, d), P(x, t - 0.35, d), 0.048, 0.048, 7, L.plain, c); D.tube(P(x, t - 0.35, d), P(x, t, 0.3), 0.048, 0.055, 7, L.plain, c); D.tube(P(x, 0.25, d), P(x, 0.1, 0.24), 0.05, 0.05, 7, L.plain, c); D.tube(P(x, 0.25, d), P(x, 1.3, d), 0.055, 0.055, 7, L.plain, rgb('#6f6b64')); for (let yy = 1.3; yy < t - 0.5; yy += 2.1) D.tube(P(x, yy, d), P(x, yy + 0.05, d), 0.062, 0.062, 7, L.plain, mul(c, 0.7), true); } // Fallrohr mit Standrohr und Schellen
        if (plinth && m === 0 && !b.g) { if (door >= 0 && !blind) { const s0 = side + door * bw + bw * 0.22, s1 = s0 + bw * 0.56; for (const [p, q] of [[0, s0], [s1, len]]) g.quad(P(p, 0, 0.05), P(q, 0, 0.05), P(q, plinth, 0.05), P(p, plinth, 0.05), L.concrete, STONE, [p / 2, 0, q / 2, plinth / 2]); g.quad(P(0, plinth, 0.05), P(s0, plinth, 0.05), P(s0, plinth, 0), P(0, plinth, 0), L.concrete, STONE); g.quad(P(s1, plinth, 0.05), P(len, plinth, 0.05), P(len, plinth, 0), P(s1, plinth, 0), L.concrete, STONE); g.quad(P(s0, CURB, 0.35), P(s1, CURB, 0.35), P(s1, 0.24, 0.35), P(s0, 0.24, 0.35), L.concrete, STONE); g.quad(P(s0, 0.24, 0.35), P(s1, 0.24, 0.35), P(s1, 0.24, 0), P(s0, 0.24, 0), L.concrete, STONE); } else strip(0, plinth, 0.05, L.concrete, STONE); }
        if (b.s === 0 && !blind) { strip(H - 0.27, H - 0.02, 0.26, L.plaster, WHITEW); strip(H - 0.42, H - 0.27, 0.13, L.plaster, WHITEW); strip(H - 0.56, H - 0.5, 0.06, L.plaster, WHITEW); if (!D.lite) for (let s = 0.25; s < len - 0.2; s += 0.52) { D.quad(P(s, H - 0.41, 0.23), P(s + 0.16, H - 0.41, 0.23), P(s + 0.16, H - 0.27, 0.23), P(s, H - 0.27, 0.23), L.plaster, WHITEW, [0, 0, 0.08, 0.07]); D.quad(P(s, H - 0.41, 0.12), P(s + 0.16, H - 0.41, 0.12), P(s + 0.16, H - 0.41, 0.23), P(s, H - 0.41, 0.23), L.plaster, mul(WHITEW, 0.65), [0, 0, 0.08, 0.05]); D.quad(P(s + 0.16, H - 0.41, 0.23), P(s + 0.16, H - 0.41, 0.12), P(s + 0.16, H - 0.27, 0.12), P(s + 0.16, H - 0.27, 0.23), L.plaster, mul(WHITEW, 0.9), [0, 0, 0.05, 0.07]); D.quad(P(s, H - 0.41, 0.12), P(s, H - 0.41, 0.23), P(s, H - 0.27, 0.23), P(s, H - 0.27, 0.12), L.plaster, mul(WHITEW, 0.9), [0, 0, 0.05, 0.07]); } } else if (!b.rf && !b.nr) strip(H - 0.05, H + 0.35, 0.03, L.concrete, b.s === 3 ? mul(tint, 0.8) : rgb('#c9c7c1'));
      }
    }
    if (m > 0) g.poly(rings, m, L.plaster, b.c === 'izum' ? rgb('#b9b2a0') : mul(tint, 0.75), 3, true);
    if (b.rf && b.rv) {
      const SL: Slope[] = [], rv = b.rv, c = b.rc ? rgb(b.rc) : pick(ROOF), V = (k: number): V3 => [rv[k * 3] / 100, H + rv[k * 3 + 2] / 100, rv[k * 3 + 1] / 100];
      for (const f of b.rf) { // Traufkante suchen: zwei aufeinanderfolgende Punkte mit Höhe 0
        let e = 0; for (let i = 0; i < f.length; i++) if (rv[f[i] * 3 + 2] === 0 && rv[f[(i + 1) % f.length] * 3 + 2] === 0) { e = i; break; }
        const A = V(f[e]), B = V(f[(e + 1) % f.length]), l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, ux = (B[0] - A[0]) / l, uz = (B[2] - A[2]) / l;
        const loc = f.map((k) => { const p = V(k), rx = p[0] - A[0], rz = p[2] - A[2]; return [rx * ux + rz * uz, Math.abs(-rx * uz + rz * ux), p] as [number, number, V3]; });
        const far = loc.reduce((a, q) => (q[1] > a[1] ? q : a)), run = far[1] || 1, rise = far[2][1] - H, sl = Math.hypot(run, rise), k0 = g.p.length / 3; let sgn = -uz * (far[2][0] - A[0]) + ux * (far[2][2] - A[2]) > 0 ? 1 : -1;
        SL.push({ A, ux, uz, dx: -uz * sgn, dz: ux * sgn, l, run, rise, loc: loc.map((q) => [q[0], q[1]]), pts: loc.map((q) => q[2]) });
        const N: V3 = [(uz * sgn * rise) / sl, run / sl, (-ux * sgn * rise) / sl];
        for (const q of loc) g.v(q[2], N, q[0] / 2.4, (q[1] / run) * sl / 2.4, seed * 7 % 1 < 0.45 ? L.tiles2 : L.tiles, c);
        const cs = loc.map((q) => new THREE.Vector2(q[0], q[1])); const area = THREE.ShapeUtils.area(cs);
        for (const t of THREE.ShapeUtils.triangulateShape(cs, [])) { const a = loc[t[0]][2], b2 = loc[t[1]][2], c2 = loc[t[2]][2], ny = (b2[2] - a[2]) * (c2[0] - a[0]) - (b2[0] - a[0]) * (c2[2] - a[2]); if (ny > 0) g.i.push(k0 + t[0], k0 + t[1], k0 + t[2]); else g.i.push(k0 + t[0], k0 + t[2], k0 + t[1]); }
        void area;
        // Dachrinne und Untersicht
        const ox = uz * sgn, oz = -ux * sgn, gt = rgb('#8d8a85'), q1 = (p: V3, dy: number, d: number): V3 => [p[0] + ox * d, p[1] + dy, p[2] + oz * d], [Q, R] = sgn > 0 ? [A, B] : [B, A];
        g.quad(q1(R, -0.14, 0.02), q1(Q, -0.14, 0.02), q1(Q, 0.02, 0.02), q1(R, 0.02, 0.02), L.plain, gt); if (!D.lite) { const O = [[0.02, -0.13], [0.085, -0.125], [0.135, -0.075], [0.15, 0]]; for (let k = 1; k < 4; k++) D.quad(q1(Q, O[k - 1][1], O[k - 1][0]), q1(R, O[k - 1][1], O[k - 1][0]), q1(R, O[k][1], O[k][0]), q1(Q, O[k][1], O[k][0]), L.plain, mul(gt, 0.8 + k * 0.1)); } g.quad(q1(Q, -0.14, 0.02), q1(R, -0.14, 0.02), q1(R, -0.14, -0.36), q1(Q, -0.14, -0.36), L.plaster, mul(WHITEW, 0.8));
        g.quad(q1(Q, -0.14, 0.02), q1(R, -0.14, 0.02), q1(R, 0.02, 0.02), q1(Q, 0.02, 0.02), L.plain, gt);
      }
      let mx = 0, mk = 0; for (let k = 0; k < rv.length / 3; k++) if (rv[k * 3 + 2] > mx) { mx = rv[k * 3 + 2]; mk = k; }
      const top = V(mk); if (mx > 120) stack(g, D, col, top[0] + 0.7, top[1] - 0.8, top[2] + 0.4, seed, 0.3, 0.45, 1.7, seed);
      dressRoof(g, D, col, SL, H, c, seed * 7 % 1 < 0.45 ? L.tiles2 : L.tiles, seed, b.s === 0, !!b.c || H < 3.6 || m > 0);
    } else if (!b.g && !b.nr) void (g.poly(b.fr ? b.fr.map((r) => r.map((v) => v / 100)) : rings, H, L.gravel, rgb('#dcdad6'), 3), b.c || b.s === 3 || dressFlat(g, D, col, r0, H, seed, floors > 3));
    if (b.c) dressNeighbours(b.c, g, col, rings[0], m);
    void lerp; g.H = D.H = relief; g.lift = D.lift = 0; col.lift = null;
  }
}
import * as THREE from 'three';
import { CURB } from '../collision';
