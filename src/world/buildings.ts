import { Geo, L, RGB, rgb, Tiles, V3, WHITE } from './geo';
import { hash2, lerp } from '../util';
import type { Collision } from '../collision';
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

export function buildBuildings(list: BData[], col: Collision, T: Tiles) {
  for (const b of list) {
    const rings = b.p.map((r) => r.map((v) => v / 100)), H = b.h / 100, m = (b.m ?? 0) / 100, r0 = rings[0];
    const g = T.at(r0[0], r0[1]);
    col.poly(rings, m, b.rf ? H + 0.4 : H);
    const seed = b.r, pick = (a: RGB[]) => a[Math.floor(seed * 997) % a.length];
    let tint = b.col ? rgb(b.col) : pick(b.s === 0 ? HIST : b.s === 1 ? MOD : b.s === 2 ? OFF : SHED);
    if (b.c === 'h24') tint = rgb('#d6ae66'); if (b.c === 'h26') tint = rgb('#eadfc2'); if (b.c === 'h22') tint = rgb('#a3907a'); if (b.c === 'izum') tint = rgb('#e9e8e2');
    const plain = b.c === 'h22' ? L.rough : L.plaster, plinth = b.s === 3 ? 0 : b.s === 0 ? 0.65 : 0.4;
    const base = m > 0 ? m : 0, gfH = b.s === 0 ? 4.0 : b.c === 'izum' ? 3.6 : 3.1, floors = Math.max(1, b.n);
    const edges = b.e.split('|');
    rings.forEach((r, ri) => {
      const n = r.length / 2; let frontDone = false;
      // längste Straßenkante bekommt die Haustür
      let best = -1, bl = 0; for (let i = 0; i < n; i++) if (edges[ri][i] === '3') { const l = Math.hypot(r[(i * 2 + 2) % r.length] - r[i * 2], r[(i * 2 + 3) % r.length] - r[i * 2 + 1]); if (l > bl) { bl = l; best = i; } }
      if (best < 0) for (let i = 0; i < n; i++) { const l = Math.hypot(r[(i * 2 + 2) % r.length] - r[i * 2], r[(i * 2 + 3) % r.length] - r[i * 2 + 1]); if (l > bl && edges[ri][i] === '0') { bl = l; best = i; } }
      for (let i = 0; i < n; i++) {
        const f = edges[ri][i]; if (f === '4') continue;
        const ax = r[i * 2], az = r[i * 2 + 1], bx = r[(i * 2 + 2) % r.length], bz = r[(i * 2 + 3) % r.length], len = Math.hypot(bx - ax, bz - az); if (len < 0.05) continue;
        const dx = (bx - ax) / len, dz = (bz - az) / len, nx = dz, nz = -dx; // nach außen
        // s läuft von außen gesehen links (B) nach rechts (A)
        const P = (s: number, y: number, d: number): V3 => [bx - dx * s + nx * d, y, bz - dz * s + nz * d];
        const strip = (y0: number, y1: number, d: number, l: number, c: RGB, sc = 2) => { g.quad(P(-d, y0, d), P(len + d, y0, d), P(len + d, y1, d), P(-d, y1, d), l, c, [0, y0 / sc, len / sc, y1 / sc]); g.quad(P(-d, y1, d), P(len + d, y1, d), P(len + d, y1, 0), P(-d, y1, 0), l, c, [0, 0, len / sc, d / sc]); if (y0 > 0.1) g.quad(P(-d, y0, 0), P(len + d, y0, 0), P(len + d, y0, d), P(-d, y0, d), l, mul(c, 0.8), [0, 0, len / sc, d / sc]); };
        if (b.c === 'h24' && nx < -0.9 && len > 8) { buildHouse24(g, P, len, H, tint, col, { bx, bz, dx, dz, nx, nz }); continue; }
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
              else if (b.s === 0) l = floors > 2 && fl === 1 ? L.histWin : h1 > 0.7 ? L.histWin2 : (fl % 2 ? L.histWin : L.histWin2);
              else if (b.s === 2) l = L.strip; else l = balc && q % cols === 1 ? L.modDoor : h1 > 0.62 ? L.modWin2 : L.modWin;
              const s0 = side + q * bw; g.quad(P(s0, y, 0), P(s0 + bw, y, 0), P(s0 + bw, y1, 0), P(s0, y1, 0), l, tint, [0, 0, 1, 1], dark);
              if (l === L.modDoor) { // Balkon
                const c = b.c === 'h26' ? rgb('#8f9295') : hash2(seed, 5) > 0.5 ? rgb('#c9c6be') : mul(tint, 0.9), d = 1.05, e0 = s0 + 0.15, e1 = s0 + bw - 0.15;
                const bx0 = (p: number, q2: number, ya: number, yb: number, da: number, db: number) => { g.quad(P(p, ya, db), P(q2, ya, db), P(q2, yb, db), P(p, yb, db), L.concrete, c, [0, 0, (q2 - p) / 2, (yb - ya) / 2]); g.quad(P(q2, ya, db), P(q2, ya, da), P(q2, yb, da), P(q2, yb, db), L.concrete, c, [0, 0, (db - da) / 2, (yb - ya) / 2]); g.quad(P(p, ya, da), P(p, ya, db), P(p, yb, db), P(p, yb, da), L.concrete, c, [0, 0, (db - da) / 2, (yb - ya) / 2]); g.quad(P(p, yb, db), P(q2, yb, db), P(q2, yb, da), P(p, yb, da), L.concrete, c); g.quad(P(p, ya, da), P(q2, ya, da), P(q2, ya, db), P(p, ya, db), L.concrete, mul(c, 0.6)); };
                bx0(e0, e1, y - 0.12, y + 0.04, 0, d); bx0(e0, e1, y + 0.04, y + 0.95, d - 0.07, d); bx0(e0, e0 + 0.06, y + 0.04, y + 0.95, 0, d - 0.07); bx0(e1 - 0.06, e1, y + 0.04, y + 0.95, 0, d - 0.07);
              }
            }
          }
          if (fl === 0 && !blind && b.s === 0) strip(y1 - 0.12, y1 + 0.12, 0.13, L.plaster, WHITEW);
          y = y1; fl++;
        }
        if (plinth && m === 0 && !b.g) { if (door >= 0 && !blind) { const s0 = side + door * bw + bw * 0.22, s1 = s0 + bw * 0.56; for (const [p, q] of [[0, s0], [s1, len]]) g.quad(P(p, 0, 0.05), P(q, 0, 0.05), P(q, plinth, 0.05), P(p, plinth, 0.05), L.concrete, STONE, [p / 2, 0, q / 2, plinth / 2]); g.quad(P(0, plinth, 0.05), P(s0, plinth, 0.05), P(s0, plinth, 0), P(0, plinth, 0), L.concrete, STONE); g.quad(P(s1, plinth, 0.05), P(len, plinth, 0.05), P(len, plinth, 0), P(s1, plinth, 0), L.concrete, STONE); g.quad(P(s0, CURB, 0.35), P(s1, CURB, 0.35), P(s1, 0.24, 0.35), P(s0, 0.24, 0.35), L.concrete, STONE); g.quad(P(s0, 0.24, 0.35), P(s1, 0.24, 0.35), P(s1, 0.24, 0), P(s0, 0.24, 0), L.concrete, STONE); } else strip(0, plinth, 0.05, L.concrete, STONE); }
        if (b.s === 0 && !blind) strip(H - 0.42, H - 0.02, 0.22, L.plaster, WHITEW); else if (!b.rf && !b.nr) strip(H - 0.05, H + 0.35, 0.03, L.concrete, b.s === 3 ? mul(tint, 0.8) : rgb('#c9c7c1'));
      }
    });
    if (m > 0) g.poly(rings, m, L.plaster, mul(tint, 0.75), 3, true);
    if (b.rf && b.rv) {
      const rv = b.rv, c = b.rc ? rgb(b.rc) : pick(ROOF), V = (k: number): V3 => [rv[k * 3] / 100, H + rv[k * 3 + 2] / 100, rv[k * 3 + 1] / 100];
      for (const f of b.rf) { // Traufkante suchen: zwei aufeinanderfolgende Punkte mit Höhe 0
        let e = 0; for (let i = 0; i < f.length; i++) if (rv[f[i] * 3 + 2] === 0 && rv[f[(i + 1) % f.length] * 3 + 2] === 0) { e = i; break; }
        const A = V(f[e]), B = V(f[(e + 1) % f.length]), l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, ux = (B[0] - A[0]) / l, uz = (B[2] - A[2]) / l;
        const loc = f.map((k) => { const p = V(k), rx = p[0] - A[0], rz = p[2] - A[2]; return [rx * ux + rz * uz, Math.abs(-rx * uz + rz * ux), p] as [number, number, V3]; });
        const far = loc.reduce((a, q) => (q[1] > a[1] ? q : a)), run = far[1] || 1, rise = far[2][1] - H, sl = Math.hypot(run, rise), k0 = g.p.length / 3; let sgn = -uz * (far[2][0] - A[0]) + ux * (far[2][2] - A[2]) > 0 ? 1 : -1;
        const N: V3 = [(uz * sgn * rise) / sl, run / sl, (-ux * sgn * rise) / sl];
        for (const q of loc) g.v(q[2], N, q[0] / 2.4, (q[1] / run) * sl / 2.4, L.tiles, c);
        const cs = loc.map((q) => new THREE.Vector2(q[0], q[1])); const area = THREE.ShapeUtils.area(cs);
        for (const t of THREE.ShapeUtils.triangulateShape(cs, [])) { const a = loc[t[0]][2], b2 = loc[t[1]][2], c2 = loc[t[2]][2], ny = (b2[2] - a[2]) * (c2[0] - a[0]) - (b2[0] - a[0]) * (c2[2] - a[2]); if (ny > 0) g.i.push(k0 + t[0], k0 + t[1], k0 + t[2]); else g.i.push(k0 + t[0], k0 + t[2], k0 + t[1]); }
        void area;
        // Dachrinne und Untersicht
        const ox = uz * sgn, oz = -ux * sgn, gt = rgb('#8d8a85'), q1 = (p: V3, dy: number, d: number): V3 => [p[0] + ox * d, p[1] + dy, p[2] + oz * d], [Q, R] = sgn > 0 ? [A, B] : [B, A];
        g.quad(q1(R, -0.14, 0.02), q1(Q, -0.14, 0.02), q1(Q, 0.02, 0.02), q1(R, 0.02, 0.02), L.plain, gt); g.quad(q1(Q, -0.14, 0.02), q1(R, -0.14, 0.02), q1(R, -0.14, -0.36), q1(Q, -0.14, -0.36), L.plaster, mul(WHITEW, 0.8));
        g.quad(q1(Q, -0.14, 0.02), q1(R, -0.14, 0.02), q1(R, 0.02, 0.02), q1(Q, 0.02, 0.02), L.plain, gt);
      }
      let mx = 0, mk = 0; for (let k = 0; k < rv.length / 3; k++) if (rv[k * 3 + 2] > mx) { mx = rv[k * 3 + 2]; mk = k; }
      const top = V(mk); if (mx > 120) g.box([top[0] + 0.7, top[1] - 0.8, top[2] + 0.4], seed, -0.3, 0.3, 0, 1.7, -0.45, 0.45, L.concrete, rgb('#a87a64'), 1);
    } else if (!b.g && !b.nr) g.poly(b.fr ? b.fr.map((r) => r.map((v) => v / 100)) : rings, H, L.flat, WHITE, 3);
    if (b.c) dressNeighbours(b.c, g, col, rings[0], m);
    void lerp;
  }
}
import * as THREE from 'three';
import { CURB } from '../collision';
