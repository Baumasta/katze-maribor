import * as THREE from 'three';
import { rng, clamp } from '../util';
import { NP, photo } from './photo';
import { FANCY, ware } from './display';

// Alle Oberflächen der Stadt liegen in EINER Array-Textur, dadurch reicht ein Material (wenige Draw Calls).
// Alpha-Kanal: 1 = mit Vertexfarbe einfärben, 0.5 = Eigenfarbe, 0 = Glas (spiegelt Himmel).
export const L = {
  plaster: 0, histWin: 1, histWin2: 2, histGF: 3, histDoor: 4, rustic: 5, modWin: 6, modWin2: 7, modDoor: 8, modEntry: 9, strip: 10, glassGF: 11,
  garage: 12, shop: 13, rough: 14, histPair: 15, tiles: 16, flat: 17, rubble: 18, wood: 19, plain: 20, concrete: 21, cellar: 22,
  asphalt: 23, pavers: 24, redAsphalt: 25, grass: 26, gravel: 27, granite: 28, soil: 29, hedge: 30, glass: 31, bark: 32, rust: 33, paint: 34, shutter: 35, names: 36, icons: 37, brick: 38, cobble: 39, histShut: 40, histShut2: 41, school: 42, /** gerade Pflastersteine, alter Dachziegel, Haustein */ sett: 43, tiles2: 44, stone: 45, /** Auslagen (vier Reihen je Ebene), erfundene Ladennamen (16 Zeilen), Ausleger (4 x 4) */ wares: 46, names2: 47, board: 48, /** Auslagen der Arten 4–15, je Ebene vier Reihen wie in wares */ waresB: 49, waresC: 50, waresD: 51,
} as const;
const N = 52, SZ = 512;
const TINT = 255, OWN = 128, GLASS = 0;

export function buildTextures(maxAniso: number) {
  const data = new Uint8Array(N * SZ * SZ * 4);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = SZ; return c.getContext('2d', { willReadFrequently: true })!; };
  const C = mk(), M = mk();
  const r = rng(11);
  // kachelbares Rauschen
  const noise = (cell: number, seed: number) => { const n = Math.round(SZ / cell), g = new Float32Array(n * n), q = rng(seed); for (let i = 0; i < g.length; i++) g[i] = q(); return (x: number, y: number) => { const fx = (x / SZ) * n, fy = (y / SZ) * n, ix = Math.floor(fx), iy = Math.floor(fy); let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const G = (a: number, b: number) => g[(((b % n) + n) % n) * n + (((a % n) + n) % n)]; return (G(ix, iy) * (1 - u) + G(ix + 1, iy) * u) * (1 - v) + (G(ix, iy + 1) * (1 - u) + G(ix + 1, iy + 1) * u) * v; }; };
  /** ganzzahlige Stellen vorab gerechnet: jede Ebene fragt dieselben 512 x 512 Punkte ab */
  const flat = (f: (x: number, y: number) => number) => { const T = new Float32Array(SZ * SZ); for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) T[y * SZ + x] = f(x, y); return (x: number, y: number) => (x === (x | 0) && y === (y | 0) && x >= 0 && y >= 0 && x < SZ && y < SZ ? T[y * SZ + x] : f(x, y)); };
  const big = flat(noise(128, 3)), mid = flat(noise(32, 4)), fine = flat(noise(8, 5)), tiny = flat(noise(3, 6));
  const R = (x: number, y: number, w: number, h: number, col: string, m = OWN) => { C.fillStyle = col; C.fillRect(x, y, w, h); M.fillStyle = `rgb(${m},${m},${m})`; M.fillRect(x, y, w, h); };
  const bevel = (x: number, y: number, w: number, h: number, t = 4, up = 0.35, dn = 0.3) => { C.fillStyle = `rgba(255,255,255,${up})`; C.fillRect(x, y, w, t); C.fillRect(x, y, t, h); C.fillStyle = `rgba(40,30,20,${dn})`; C.fillRect(x, y + h - t, w, t); C.fillRect(x + w - t, y, t, h); };
  const drop = (x: number, y: number, w: number, d: number, a = 0.3) => { const g = C.createLinearGradient(0, y, 0, y + d); g.addColorStop(0, `rgba(40,32,24,${a})`); g.addColorStop(1, 'rgba(40,32,24,0)'); C.fillStyle = g; C.fillRect(x, y, w, d); };
  const wall = (base = '#f4f1ea') => R(0, 0, SZ, SZ, base, TINT);
  const pane = (x: number, y: number, w: number, h: number, curtain = 0) => {
    R(x, y, w, h, '#2f3a42', GLASS); const g = C.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#55656f'); g.addColorStop(0.5, '#2e373d'); g.addColorStop(1, '#434e54'); C.fillStyle = g; C.fillRect(x, y, w, h);
    if (curtain) { for (let i = 0; i < w; i += 6) { const s = 200 + Math.sin(i * 0.5) * 18; C.fillStyle = `rgba(${s},${s},${s - 8},.72)`; if (curtain > 1 || i < w * 0.28 || i > w * 0.72) C.fillRect(x + i, y, 6, h); } M.fillStyle = 'rgb(45,45,45)'; if (curtain > 1) M.fillRect(x, y, w, h); }
    drop(x, y, w, h * 0.25, 0.55);
  };
  const window2 = (x: number, y: number, w: number, h: number, o: { cur?: number; blind?: number; wings?: number; top?: number; frame?: string } = {}) => {
    const f = o.frame ?? '#efece4', t = 9; R(x - 3, y - 3, w + 6, h + 6, '#6b6358'); R(x, y, w, h, f);
    const wn = o.wings ?? 2, top = o.top ?? 0, ww = (w - t * (wn + 1)) / wn;
    for (let i = 0; i < wn; i++) { const px = x + t + i * (ww + t); if (top) { pane(px, y + t, ww, top - t, o.cur); pane(px, y + top + t, ww, h - top - 2 * t, o.cur); } else pane(px, y + t, ww, h - 2 * t, o.cur); }
    bevel(x, y, w, h, 3, 0.5, 0.35);
    if (o.blind) { const bh = h * o.blind; R(x + 2, y, w - 4, bh, '#e9e6de'); C.fillStyle = 'rgba(70,60,50,.28)'; for (let i = 0; i < bh; i += 8) C.fillRect(x + 2, y + i, w - 4, 2); drop(x, y + bh, w, 14, 0.5); }
    drop(x, y, w, 16, 0.45);
  };
  const stucco = (x: number, y: number, w: number, h: number, ped: boolean) => { const c = '#f3efe5'; R(x - 26, y - 18, w + 52, h + 30, c); bevel(x - 26, y - 18, w + 52, h + 30, 4); R(x - 38, y - 44, w + 76, 26, c); bevel(x - 38, y - 44, w + 76, 26, 4); drop(x - 38, y - 18, w + 76, 14); if (ped) { C.fillStyle = c; C.beginPath(); C.moveTo(x - 38, y - 44); C.lineTo(x + w / 2, y - 88); C.lineTo(x + w + 38, y - 44); C.fill(); M.fillStyle = 'rgb(128,128,128)'; M.beginPath(); M.moveTo(x - 38, y - 44); M.lineTo(x + w / 2, y - 88); M.lineTo(x + w + 38, y - 44); M.fill(); C.strokeStyle = 'rgba(60,45,30,.35)'; C.lineWidth = 4; C.stroke(); } R(x - 38, y + h + 8, w + 76, 18, c); bevel(x - 38, y + h + 8, w + 76, 18, 4); drop(x - 34, y + h + 26, w + 68, 22, 0.35); };
  const joints = (step: number) => { C.fillStyle = 'rgba(50,38,25,.34)'; for (let y = 0; y < SZ; y += step) C.fillRect(0, y, SZ, 5); C.fillStyle = 'rgba(255,255,255,.35)'; for (let y = 5; y < SZ; y += step) C.fillRect(0, y, SZ, 2); };
  const grain = (amt: number, bigAmt: number, f = tiny) => (x: number, y: number) => 1 + (f(x, y) - 0.5) * amt + (big(x, y) - 0.5) * bigAmt + (mid(x, y) - 0.5) * bigAmt * 0.6;
  const done = (layer: number, mul: (x: number, y: number) => number) => {
    const a = C.getImageData(0, 0, SZ, SZ).data, b = M.getImageData(0, 0, SZ, SZ).data; let o = layer * SZ * SZ * 4;
    for (let y = SZ - 1; y >= 0; y--) for (let x = 0; x < SZ; x++, o += 4) { const i = (y * SZ + x) * 4, m = b[i] < 20 ? 1 : mul(x, y); data[o] = clamp(a[i] * m, 0, 255); data[o + 1] = clamp(a[i + 1] * m, 0, 255); data[o + 2] = clamp(a[i + 2] * m, 0, 255); data[o + 3] = b[i]; }
  };
  const pl = grain(0.09, 0.08);
  // ---- Fassaden (1 Kachel = 1 Achse x 1 Geschoß) ----
  wall(); done(L.plaster, pl);
  wall(); stucco(166, 120, 180, 300, true); window2(166, 120, 180, 300, { top: 90, cur: 1 }); done(L.histWin, pl);
  wall(); stucco(166, 120, 180, 300, false); window2(166, 120, 180, 300, { top: 90, blind: 0.45 }); done(L.histWin2, pl);
  wall(); joints(64); R(146, 90, 220, 340, '#efe9dc'); bevel(146, 90, 220, 340, 5); window2(172, 118, 168, 296, { top: 84, cur: 2 }); done(L.histGF, pl);
  wall(); joints(64); R(116, 40, 280, 472, '#ece5d6'); bevel(116, 40, 280, 480, 5); R(150, 76, 212, 436, '#5b3a22'); for (const x of [158, 262]) { for (const [y, h] of [[170, 130], [316, 170]]) { R(x + 6, y, 80, h, '#6b4529'); bevel(x + 6, y, 80, h, 5, 0.18, 0.45); } } pane(162, 88, 188, 62); done(L.histDoor, pl);
  wall(); joints(64); done(L.rustic, pl);
  wall(); window2(120, 130, 272, 252, { wings: 2, cur: 1 }); R(108, 382, 296, 12, '#c9c5bb'); drop(110, 394, 292, 16); done(L.modWin, pl);
  wall(); window2(120, 130, 272, 252, { wings: 2, blind: 0.55 }); R(108, 382, 296, 12, '#c9c5bb'); drop(110, 394, 292, 16); done(L.modWin2, pl);
  wall(); window2(90, 110, 180, 400, { wings: 1, cur: 1 }); window2(276, 110, 146, 250, { wings: 1, cur: 1 }); done(L.modDoor, pl);
  wall(); R(110, 60, 292, 452, '#8a8f92'); for (const x of [122, 260]) pane(x, 74, 130, 430); R(246, 250, 6, 90, '#ddd'); drop(110, 60, 292, 60, 0.5); done(L.modEntry, pl);
  wall(); R(0, 130, SZ, 236, '#e4e6e6'); for (let i = 0; i < 4; i++) pane(6 + i * 128, 140, 116, 216, i === 2 ? 2 : 0); R(0, 366, SZ, 10, '#b9bcbc'); done(L.strip, pl);
  wall('#d9dcdc'); for (let i = 0; i < 3; i++) pane(8 + i * 171, 20, 155, 470); done(L.glassGF, pl);
  wall(); R(46, 70, 420, 442, '#d8d6cf', TINT); C.fillStyle = 'rgba(40,35,30,.3)'; for (let y = 70; y < SZ; y += 44) C.fillRect(46, y, 420, 5); bevel(46, 70, 420, 450, 5, 0.1, 0.4); drop(46, 70, 420, 40, 0.5); done(L.garage, pl);
  wall(); R(24, 70, 464, 30, '#5a4a3a'); R(24, 100, 464, 380, '#4b4036'); pane(36, 110, 300, 340); pane(350, 110, 126, 360); C.fillStyle = 'rgba(230,200,140,.25)'; C.fillRect(36, 300, 300, 150); done(L.shop, pl);
  wall('#e8e4dc'); done(L.rough, (x, y) => 1 + (fine(x, y) - 0.5) * 0.35 + (tiny(x, y) - 0.5) * 0.4 + (big(x, y) - 0.5) * 0.12);
  wall(); stucco(110, 120, 292, 300, false); window2(110, 120, 138, 300, { wings: 1, top: 90, cur: 1 }); window2(264, 120, 138, 300, { wings: 1, top: 90, cur: 1 }); done(L.histPair, pl);
  // ---- Dächer, Bauteile ----
  R(0, 0, SZ, SZ, '#f0ede8', TINT); /* Biberschwanz: von unten nach oben, damit jede Reihe die Rundung über die nächste legt */ for (let y = SZ; y >= -64; y -= 64) { for (let x = 0; x <= SZ; x += 32) { const ox = (y / 64) & 1 ? 16 : 0; C.fillStyle = 'rgba(30,14,8,.5)'; C.beginPath(); C.roundRect(x + ox - 16, y - 6, 32, 73, [0, 0, 15, 15]); C.fill(); } for (let x = 0; x <= SZ; x += 32) { const q = new Uint32Array([((x % SZ) / 32) * 7919 + (((y + SZ) % SZ) / 64) * 104729]), s = 205 + (Math.abs(Math.sin(q[0] * 12.9898) * 43758.5453) % 1) * 50, ox = (y / 64) & 1 ? 16 : 0, G = C.createLinearGradient(0, y, 0, y + 62); G.addColorStop(0, `rgb(${s * 0.8},${s * 0.76},${s * 0.73})`); G.addColorStop(0.35, `rgb(${s},${s * 0.97},${s * 0.94})`); G.addColorStop(1, `rgb(${Math.min(255, s * 1.03)},${s},${s * 0.97})`); C.fillStyle = G; C.beginPath(); C.roundRect(x + ox - 15, y - 6, 30, 68, [0, 0, 14, 14]); C.fill(); } } done(L.tiles, grain(0.14, 0.2));
  R(0, 0, SZ, SZ, '#a9a69f'); done(L.flat, (x, y) => 1 + (tiny(x, y) - 0.5) * 0.5 + (big(x, y) - 0.5) * 0.2);
  R(0, 0, SZ, SZ, '#6d675d'); { const cs: number[][] = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) cs.push([(x + 0.5 + (r() - 0.5) * 0.5 + (y % 2) * 0.5) * (SZ / 6), (y + 0.5 + (r() - 0.5) * 0.4) * (SZ / 8), 0.75 + r() * 0.4, r()]); const im = C.getImageData(0, 0, SZ, SZ), d = im.data; for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) { let a = 1e9, b = 1e9, k = cs[0]; for (const c of cs) { let dx = Math.abs(x - c[0] % SZ), dy = Math.abs(y - c[1]); dx = Math.min(dx, SZ - dx); dy = Math.min(dy, SZ - dy) * 1.3; const e = dx * dx + dy * dy; if (e < a) { b = a; a = e; k = c; } else if (e < b) b = e; } const g = clamp((Math.sqrt(b) - Math.sqrt(a)) / 14), s = (0.45 + 0.55 * g) * k[2], i = (y * SZ + x) * 4; d[i] = (150 + k[3] * 25) * s; d[i + 1] = 142 * s; d[i + 2] = (128 - k[3] * 14) * s; } C.putImageData(im, 0, 0); } done(L.rubble, grain(0.3, 0.2));
  R(0, 0, SZ, SZ, '#efe9e0', TINT); for (let x = 0; x < SZ; x += 128) { C.fillStyle = 'rgba(30,18,10,.55)'; C.fillRect(x, 0, 5, SZ); } done(L.wood, (x, y) => 0.92 + (tiny(x * 1.5, y * 0.1) - 0.5) * 0.35 + (mid(x, y * 0.2) - 0.5) * 0.2);
  R(0, 0, SZ, SZ, '#ffffff', TINT); done(L.plain, () => 1);
  R(0, 0, SZ, SZ, '#d8d5cd', TINT); done(L.concrete, grain(0.16, 0.2));
  R(0, 0, SZ, SZ, '#23211f'); /* Kellergitter: Schacht wird nach unten heller, runde Stäbe mit Licht- und Schattenkante */ for (let y = 0; y < SZ; y += 4) R(0, y, SZ, 4, `rgb(${[30, 28, 26].map((v) => Math.round(v * (0.55 + (0.95 * (y % 256)) / 256))).join()})`); const bar = (x: number, y: number, w: number, h: number) => { const up = h > w; for (const [o, l, c] of [[-0.35, 0.5, '#0c0b0a'], [0, 1, '#5d554c'], [0.12, 0.3, '#93897b'], [0.72, 0.28, '#36312c']] as [number, number, string][]) { C.fillStyle = c; C.fillRect(up ? x + o * w : x, up ? y : y + o * h, up ? l * w : w, up ? h : l * h); } }; for (const y of [84, 236, 330, 478]) bar(0, y, SZ, 14); for (let x = 24; x < SZ; x += 64) bar(x, 0, 15, SZ); done(L.cellar, pl);
  // ---- Boden (1 Kachel = 2 m) ----
  R(0, 0, SZ, SZ, '#85827d', TINT); for (let i = 0; i < 5000; i++) { const s = 105 + r() * 70; C.fillStyle = `rgba(${s},${s*0.985},${s * 0.95},.45)`; C.fillRect(r() * SZ, r() * SZ, 1 + r() * 3, 1 + r() * 3); } done(L.asphalt, grain(0.28, 0.2));
  R(0, 0, SZ, SZ, '#8c8780', TINT); { const n = 5, s = SZ / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 165 + r() * 32; C.fillStyle = `rgb(${v},${v * 0.975},${v * 0.93})`; C.fillRect(x * s + 2, y * s + 2, s - 4, s - 4); bevel(x * s + 2, y * s + 2, s - 4, s - 4, 2, 0.22, 0.2); } } done(L.pavers, grain(0.22, 0.16));
  R(0, 0, SZ, SZ, '#a8604e', TINT); for (let i = 0; i < 4000; i++) { const s = 0.7 + r() * 0.6; C.fillStyle = `rgba(${168 * s},${100 * s},${82 * s},.6)`; C.fillRect(r() * SZ, r() * SZ, 1 + r() * 3, 1 + r() * 3); } done(L.redAsphalt, grain(0.3, 0.2));
  R(0, 0, SZ, SZ, '#6b7a48', TINT); for (let i = 0; i < 9000; i++) { const x = r() * SZ, y = r() * SZ, l = 8 + r() * 18, a = r() * 6.28, v = 0.65 + r() * 0.75; C.strokeStyle = `rgba(${112 * v},${132 * v},${72 * v},.75)`; C.lineWidth = 1.5 + r(); for (const [ox, oy] of [[0, 0], [SZ, 0], [0, SZ], [-SZ, 0], [0, -SZ]]) { C.beginPath(); C.moveTo(x + ox, y + oy); C.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); C.stroke(); } } done(L.grass, grain(0.2, 0.3));
  R(0, 0, SZ, SZ, '#a39478', TINT); for (let i = 0; i < 16000; i++) { const v = 0.78 + r() * 0.39, s = 1.4 + r() * 2.8; C.fillStyle = `rgb(${176 * v},${160 * v},${134 * v})`; C.beginPath(); C.ellipse(r() * SZ, r() * SZ, s, s * 0.7, r() * 3, 0, 7); C.fill(); } done(L.gravel, grain(0.2, 0.15));
  R(0, 0, SZ, SZ, '#b9b6b0', TINT); done(L.granite, (x, y) => 1 + (tiny(x, y) - 0.5) * 0.16 + (fine(x, y) - 0.5) * 0.1 + (big(x, y) - 0.5) * 0.08);
  R(0, 0, SZ, SZ, '#5a4632'); done(L.soil, (x, y) => 1 + (fine(x, y) - 0.5) * 0.7 + (tiny(x, y) - 0.5) * 0.4);
  R(0, 0, SZ, SZ, '#23331a', TINT); for (let i = 0; i < 6000; i++) { const v = (0.45 + r() * 0.95) * (0.5 + (0.5 * i) / 6000); C.fillStyle = `rgb(${70 * v},${108 * v},${44 * v})`; C.beginPath(); C.ellipse(r() * SZ, r() * SZ, 6 + r() * 5, 3 + r() * 3, r() * 3, 0, 7); C.fill(); } done(L.hedge, () => 1);
  R(0, 0, SZ, SZ, '#39444b', GLASS); done(L.glass, () => 1);
  R(0, 0, SZ, SZ, '#6e5d4c', TINT); done(L.bark, (x, y) => 0.75 + (fine(x * 2, y * 0.35) - 0.5) * 1.1 + (tiny(x, y * 0.4) - 0.5) * 0.4 + 0.2 * mid(x, y));
  R(0, 0, SZ, SZ, '#7a4a32'); done(L.rust, (x, y) => 1 + (fine(x, y) - 0.5) * 0.4 + (mid(x, y) - 0.5) * 0.3);
  R(0, 0, SZ, SZ, '#e4e2dc'); done(L.paint, (x, y) => 0.95 + (tiny(x, y) - 0.5) * 0.35 + (mid(x, y) - 0.5) * 0.25);
  R(0, 0, SZ, SZ, '#f2efe8', TINT); C.fillStyle = 'rgba(50,40,30,.4)'; for (let y = 0; y < SZ; y += 32) C.fillRect(0, y, SZ, 5); C.fillStyle = 'rgba(255,255,255,.5)'; for (let y = 6; y < SZ; y += 32) C.fillRect(0, y, SZ, 4); done(L.shutter, () => 1);

  // Ziegelmauerwerk (1 Kachel = 2 m), Kopfsteinpflaster (1 Kachel = 2 m), Fenster mit Läden
  R(0, 0, SZ, SZ, '#b9ada0', TINT); for (let y = 0; y < 26; y++) for (let x = -1; x < 9; x++) { const h = SZ / 26, w = SZ / 8, v = 200 + r() * 55; C.fillStyle = `rgb(${v},${v * (0.9 + r() * 0.08)},${v * 0.88})`; C.fillRect(x * w + (y % 2) * w * 0.5 + 1.5, y * h + 1.5, w - 3, h - 3); } done(L.brick, grain(0.2, 0.16));
  R(0, 0, SZ, SZ, '#6f6a62', TINT); for (let y = 0; y < 18; y++) { const h = SZ / 18; for (let x = 0; x < 16; x++) { const w = SZ / 16, v = 150 + r() * 70, ox = x * w + (y % 2) * w * 0.5, k = 1.5 + r() * 1.5; for (const o of [0, -SZ]) { C.fillStyle = `rgb(${v},${v * 0.975},${v * 0.93})`; C.beginPath(); C.roundRect(ox + o + k, y * h + k, w - 2 * k, h - 2 * k, 8); C.fill(); C.fillStyle = 'rgba(255,255,255,.18)'; C.beginPath(); C.roundRect(ox + o + k + 3, y * h + k + 2, w - 2 * k - 8, h * 0.4, 6); C.fill(); } } } done(L.cobble, grain(0.3, 0.2));
  const shut = (x: number, y: number, w: number, h: number, c: string) => { R(x, y, w, h, c); bevel(x, y, w, h, 5, 0.25, 0.4); for (let i = 14; i < h - 14; i += 13) { C.fillStyle = 'rgba(0,0,0,.28)'; C.fillRect(x + 12, y + i, w - 24, 4); C.fillStyle = 'rgba(255,255,255,.14)'; C.fillRect(x + 12, y + i + 5, w - 24, 3); } C.fillStyle = 'rgba(0,0,0,.25)'; C.fillRect(x + 6, y + h / 2 - 5, w - 12, 9); };
  for (const [l, c] of [[L.histShut, '#4f6b4a'], [L.histShut2, '#7a4a32']] as [number, string][]) { wall(); R(156, 108, 200, 324, '#efe9dc'); bevel(156, 108, 200, 324, 4); window2(170, 122, 172, 296, { top: 88, cur: 1 }); for (const x of [64, 358]) { drop(x, 418, 90, 14, 0.4); shut(x, 116, 90, 304, c); } done(l, pl); }

  // ---- Geschäftsschilder: 16 neutrale Zeilen; Zeichen: 4 x 4 Felder ----
  { const F = [['PEKARNA', '#7a3b1d', '#f7e3b5'], ['KAVARNA', '#3a2a22', '#efd9b0'], ['RESTAVRACIJA', '#27452f', '#f1e7cc'], ['LEKARNA', '#0f7a4a', '#ffffff'], ['OPTIKA', '#1f4e79', '#ffffff'], ['CVETLIČARNA', '#e9f0dc', '#3c6b2e'], ['FRIZER', '#262626', '#f0d9d9'], ['MODA', '#efe9e2', '#3a3036'], ['TRGOVINA', '#b5302a', '#ffffff'], ['BANKA', '#24405e', '#e9eef2'], ['MESNICA', '#8e1f23', '#fff1e6'], ['SLADOLED', '#f3b6c4', '#6b2f45'], ['KOLESA', '#d98a1f', '#1f1f1f'], ['FOTOKOPIJE', '#e6e8ea', '#23508a'], ['POTOVANJA', '#2a8aa8', '#ffffff'], ['BAR', '#1c1c22', '#f0c24a']];
    F.forEach(([t, b, f], i) => { R(0, i * 32, SZ, 32, b); C.fillStyle = f; C.font = 'bold 25px Georgia, "Times New Roman", serif'; C.textAlign = 'center'; C.textBaseline = 'middle'; const w = C.measureText(t).width; C.save(); C.translate(256, i * 32 + 17); C.scale(1.15 * Math.min(1, 400 / w), 1); C.fillText(t, 0, 0); C.restore(); }); done(L.names, () => 1);
    R(0, 0, SZ, SZ, '#f4f4f2'); const at = (k: number, f: () => void) => { C.save(); C.translate((k % 4) * 128 + 64, Math.floor(k / 4) * 128 + 64); C.beginPath(); C.rect(-64, -64, 128, 128); C.clip(); f(); C.restore(); }, disc = (r0: number, c: string) => { C.fillStyle = c; C.beginPath(); C.arc(0, 0, r0, 0, 7); C.fill(); }, txt = (t: string, px: number, c: string, y = 3) => { C.fillStyle = c; C.font = `bold ${px}px Arial, sans-serif`; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillText(t, 0, y); }, all = (c: string) => { C.fillStyle = c; C.fillRect(-64, -64, 128, 128); }, RD = '#b81f1c', BL = '#1b4f9c';
    at(0, () => { all('#f4f4f2'); C.fillStyle = RD; C.beginPath(); for (let i = 0; i < 8; i++) C.lineTo(Math.sin(((i + 0.5) / 8) * 6.2832) * 56, Math.cos(((i + 0.5) / 8) * 6.2832) * 56); C.fill(); txt('STOP', 38, '#fff'); }); at(1, () => { all(RD); C.fillStyle = '#f4f4f2'; C.beginPath(); C.moveTo(-34, -20); C.lineTo(34, -20); C.lineTo(0, 38); C.fill(); }); at(2, () => { all('#f4f4f2'); disc(56, RD); C.fillStyle = '#f4f4f2'; C.fillRect(-42, -10, 84, 20); }); at(3, () => { all(RD); disc(44, '#f4f4f2'); txt('30', 52, '#161616'); });
    at(4, () => { all(BL); C.fillStyle = '#f4f4f2'; C.beginPath(); C.moveTo(0, -48); C.lineTo(48, 40); C.lineTo(-48, 40); C.fill(); C.fillStyle = '#161616'; disc(0, BL); C.beginPath(); C.arc(3, -16, 6, 0, 7); C.fill(); C.lineWidth = 7; C.strokeStyle = '#161616'; C.lineCap = 'round'; C.beginPath(); C.moveTo(2, -6); C.lineTo(0, 12); C.lineTo(-11, 28); C.moveTo(0, 12); C.lineTo(10, 28); C.moveTo(1, -4); C.lineTo(-10, 6); C.moveTo(1, -4); C.lineTo(12, 5); C.stroke(); for (let i = -2; i < 3; i++) { C.fillStyle = '#161616'; C.fillRect(i * 15 - 4, 33, 8, 5); } });
    at(5, () => { all(BL); C.fillStyle = '#f4f4f2'; C.fillRect(-44, -44, 88, 88); C.fillStyle = BL; C.beginPath(); C.roundRect(-32, -30, 64, 52, 8); C.fill(); C.fillStyle = '#f4f4f2'; C.fillRect(-26, -22, 52, 24); C.fillStyle = BL; C.beginPath(); C.arc(-18, 25, 8, 0, 7); C.arc(18, 25, 8, 0, 7); C.fill(); }); at(6, () => { all(BL); C.fillStyle = '#f4f4f2'; C.fillRect(-9, -14, 18, 58); C.beginPath(); C.moveTo(0, -48); C.lineTo(30, -10); C.lineTo(-30, -10); C.fill(); });
    at(8, () => { all('#4c4b49'); disc(58, '#5d5b58'); disc(52, '#3c3b3a'); disc(49, '#55534f'); C.save(); C.beginPath(); C.arc(0, 0, 48, 0, 7); C.clip(); for (let y = -48; y < 48; y += 12) for (let x = -48; x < 48; x += 12) { const o = (y / 12) & 1; C.fillStyle = 'rgba(25,25,25,.55)'; C.fillRect(x + (o ? 6 : 0), y, 7, 4); } C.restore(); C.fillStyle = '#22211f'; C.fillRect(-26, -3, 8, 6); C.fillRect(18, -3, 8, 6); }); at(9, () => { all('#4a4946'); C.fillStyle = '#171716'; for (let i = -4; i < 5; i++) C.fillRect(i * 12 - 3, -48, 7, 96); C.fillStyle = '#4a4946'; C.fillRect(-60, -4, 120, 8); });
    done(L.icons, (x, y) => (y >= 256 ? 0.85 + tiny(x, y) * 0.3 : 1)); }

  // ---- Auslagen: je Art eine Reihe Ware auf durchsichtigem Grund (Alpha 0), Ladennamen, Ausleger ----
  for (let q = 0; q < 4; q++) { R(0, 0, SZ, SZ, '#6a5038', 0); C.clearRect(0, 0, SZ, SZ); for (let k = q * 4; k < q * 4 + 4; k++) { C.save(); C.beginPath(); C.rect(0, (k % 4) * 128, SZ, 128); C.clip(); C.translate(0, (k % 4) * 128); C.scale(2, 2); for (let i = 0; i < 7; i++) { C.save(); C.translate(20 + i * 36, 61); ware(C, k, (i * 2 + k) % 3); C.restore(); } C.restore(); }
    /* weicher Rand: Deckung in Alpha, darunter die reine Farbe, damit kein brauner Saum bleibt */ const a = C.getImageData(0, 0, SZ, SZ), m = M.getImageData(0, 0, SZ, SZ); for (let i = 0; i < a.data.length; i += 4) { const o = a.data[i + 3]; m.data[i] = m.data[i + 1] = m.data[i + 2] = Math.round(o * 0.502); if (!o) { a.data[i] = 0x6a; a.data[i + 1] = 0x50; a.data[i + 2] = 0x38; } a.data[i + 3] = 255; } C.putImageData(a, 0, 0); M.putImageData(m, 0, 0); done([L.wares, L.waresB, L.waresC, L.waresD][q], () => 1); }
  FANCY.forEach(([t, b, f], i) => { R(0, i * 32, SZ, 32, b); C.fillStyle = f; C.font = 'italic bold 25px Georgia, "Times New Roman", serif'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.save(); C.translate(256, i * 32 + 17); C.scale(1.2, 1); C.fillText(t, 0, 0); C.restore(); C.globalAlpha = 0.7; C.fillRect(8, i * 32 + 3, 496, 1.5); C.fillRect(8, i * 32 + 28, 496, 1.5); C.globalAlpha = 1; }); done(L.names2, () => 1);
  FANCY.forEach(([, b, f], k) => { const X = (k % 4) * 128, Y = Math.floor(k / 4) * 128; R(X, Y, 128, 128, f); C.fillStyle = b; C.fillRect(X + 7, Y + 7, 114, 114); C.save(); C.translate(X + 64, Y + 106); C.scale(1.75, 1.75); ware(C, k, k === 4 || k === 12 ? 0 : k === 3 ? 1 : k % 3 === 1 ? 0 : k === 0 ? 2 : k % 3); C.restore(); }); done(L.board, () => 1);

  // ---- Schule: Schriften, Fahnen, Kinderzeichnungen, Buchstaben- und Zahlenleiste, Tafeln (Felder: ATLAS in school.ts) ----
  { const box = (x: number, y: number, w: number, h: number, c: string) => R(x, y, w, h, c), txt = (s: string, x: number, y: number, px: number, c: string, f = 'Arial, sans-serif') => { C.fillStyle = c; C.font = `bold ${px}px ${f}`; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillText(s, x, y); }, q = rng(77), COL = ['#d8463a', '#e9a52c', '#3a7ac0', '#4a9a4e', '#8a4fa0', '#e86aa0'];
    box(0, 0, 512, 64, '#f4f4f0'); txt('OSNOVNA ŠOLA', 256, 34, 50, '#1f55a8'); box(0, 64, 512, 64, '#efe7d3'); txt('OSNOVNA  ŠOLA', 256, 98, 44, '#3a2a1e', 'Georgia, "Times New Roman", serif');
    box(0, 128, 192, 128, '#1f3f9a'); for (let i = 0; i < 12; i++) txt('★', 96 + Math.sin(i * 0.5236) * 42, 194 - Math.cos(i * 0.5236) * 42, 17, '#f7d117'); box(192, 128, 192, 43, '#f6f6f4'); box(192, 171, 192, 43, '#1f55b8'); box(192, 214, 192, 42, '#d8232a'); C.fillStyle = '#1b4aa0'; C.beginPath(); C.moveTo(222, 146); C.lineTo(258, 146); C.lineTo(258, 178); C.lineTo(240, 198); C.lineTo(222, 178); C.fill(); C.strokeStyle = '#d8232a'; C.lineWidth = 2; C.stroke(); C.fillStyle = '#fff'; C.beginPath(); C.moveTo(226, 178); C.lineTo(233, 166); C.lineTo(240, 156); C.lineTo(247, 166); C.lineTo(254, 178); C.lineTo(240, 190); C.fill();
    for (let i = 0; i < 4; i++) { const x = 384 + (i % 2) * 64, y = 128 + (i >> 1) * 64; C.save(); C.beginPath(); C.rect(x, y, 64, 64); C.clip(); box(x, y, 64, 64, ['#fbf6e4', '#e6f1fa', '#fdeef0', '#f0f7e2'][i]); C.fillStyle = COL[i]; if (i === 0) { C.beginPath(); C.arc(x + 46, y + 17, 9, 0, 7); C.fillStyle = '#f2b52a'; C.fill(); C.fillStyle = '#c0573a'; C.fillRect(x + 12, y + 30, 26, 22); C.beginPath(); C.moveTo(x + 8, y + 31); C.lineTo(x + 25, y + 15); C.lineTo(x + 42, y + 31); C.fill(); C.fillStyle = '#4a9a4e'; C.fillRect(x + 4, y + 52, 56, 7); } else if (i === 1) { for (let k = 0; k < 6; k++) { C.fillStyle = COL[k]; C.beginPath(); C.arc(x + 32 + Math.cos(k * 1.047) * 13, y + 26 + Math.sin(k * 1.047) * 13, 8, 0, 7); C.fill(); } C.fillStyle = '#f7d117'; C.beginPath(); C.arc(x + 32, y + 26, 7, 0, 7); C.fill(); C.fillStyle = '#4a9a4e'; C.fillRect(x + 30, y + 45, 4, 16); } else if (i === 2) { C.fillStyle = '#6a5a50'; C.beginPath(); C.arc(x + 32, y + 36, 17, 0, 7); C.fill(); C.beginPath(); C.moveTo(x + 16, y + 30); C.lineTo(x + 18, y + 10); C.lineTo(x + 30, y + 21); C.moveTo(x + 48, y + 30); C.lineTo(x + 46, y + 10); C.lineTo(x + 34, y + 21); C.fill(); C.fillStyle = '#c8e05a'; C.fillRect(x + 23, y + 30, 6, 6); C.fillRect(x + 35, y + 30, 6, 6); C.fillStyle = '#f0a0a8'; C.fillRect(x + 29, y + 40, 6, 4); } else for (let k = 0; k < 5; k++) { C.strokeStyle = COL[k]; C.lineWidth = 6; C.beginPath(); C.arc(x + 32, y + 54, 14 + k * 7, Math.PI, 0); C.stroke(); } C.strokeStyle = 'rgba(60,50,40,.35)'; C.lineWidth = 2; C.strokeRect(x + 1, y + 1, 62, 62); C.restore(); }
    [...'ABCČDEFGHIJKLMNOPRSŠTUVZŽ'].forEach((c, i) => { const x = (i % 13) * 39.4, y = 256 + Math.floor(i / 13) * 32; box(x, y, 39.4, 32, i % 2 ? '#fdf8e6' : '#eaf2fa'); txt(c + c.toLowerCase(), x + 20, y + 17, 20, COL[i % 5]); }); box(473, 288, 39, 32, '#fdf8e6'); for (let i = 0; i <= 20; i++) { const x = (i % 11) * 46.5, y = 320 + Math.floor(i / 11) * 32; box(x, y, 46.6, 32, i % 2 ? '#fff' : '#f7e9c4'); txt(String(i), x + 23, y + 17, 22, i % 2 ? '#1f55a8' : '#b5302a'); } box(465, 352, 47, 32, '#fff');
    box(0, 384, 192, 128, '#f2f2ee'); for (let r0 = 0; r0 < 7; r0++) for (let k = 0; k < 18; k++) { if ((r0 === 0 && k > 0 && k < 17) || ((r0 === 1 || r0 === 2) && k > 1 && k < 12)) continue; box(4 + k * 10.3, 396 + r0 * 13, 9.3, 12, k < 2 ? '#e88a6a' : k < 12 ? '#f0c95a' : k < 17 ? '#8abf7a' : '#8ab0e0'); } for (let r0 = 0; r0 < 2; r0++) for (let k = 0; k < 14; k++) box(35 + k * 10.3, 491 + r0 * 9.5, 9.3, 8.5, '#c79ad0');
    box(192, 384, 192, 128, '#2f5a45'); C.strokeStyle = 'rgba(240,240,230,.85)'; C.lineWidth = 2.5; txt('2 + 3 = 5', 245, 410, 20, 'rgba(245,245,235,.9)', 'Georgia, serif'); txt('mačka', 330, 415, 24, 'rgba(245,245,235,.9)', 'Georgia, serif'); C.beginPath(); C.arc(330, 466, 20, 0, 7); C.moveTo(313, 455); C.lineTo(312, 434); C.lineTo(325, 447); C.moveTo(347, 455); C.lineTo(348, 434); C.lineTo(335, 447); C.moveTo(323, 462); C.lineTo(323, 466); C.moveTo(337, 462); C.lineTo(337, 466); C.stroke(); for (let i = 0; i < 4; i++) { C.beginPath(); C.moveTo(206, 440 + i * 17); C.lineTo(290, 440 + i * 17); C.strokeStyle = 'rgba(240,240,230,.4)'; C.stroke(); }
    box(384, 384, 64, 64, '#e8e6df'); C.fillStyle = '#fbfbf8'; C.beginPath(); C.arc(416, 416, 28, 0, 7); C.fill(); C.strokeStyle = '#2a2a2c'; C.lineWidth = 4; C.stroke(); for (let i = 0; i < 12; i++) { C.beginPath(); C.moveTo(416 + Math.sin(i * 0.5236) * 21, 416 - Math.cos(i * 0.5236) * 21); C.lineTo(416 + Math.sin(i * 0.5236) * 25, 416 - Math.cos(i * 0.5236) * 25); C.lineWidth = 2; C.stroke(); } C.lineWidth = 3.5; C.beginPath(); C.moveTo(406, 408); C.lineTo(416, 416); C.lineTo(427, 399); C.stroke();
    box(448, 384, 64, 64, '#9cc4dc'); C.fillStyle = '#b9c98a'; for (const [a, b, c, d] of [[456, 396, 16, 14], [462, 414, 9, 22], [478, 394, 13, 11], [480, 408, 12, 20], [492, 392, 17, 18], [500, 426, 8, 7]]) { C.beginPath(); C.ellipse(a + c / 2, b + d / 2, c / 2, d / 2, 0, 0, 7); C.fill(); }
    box(384, 448, 64, 64, '#fbf9f0'); C.fillStyle = '#26262a'; for (const y of [462, 490]) { for (let i = 0; i < 5; i++) C.fillRect(388, y + i * 4, 56, 1); for (let i = 0; i < 5; i++) { C.beginPath(); C.ellipse(396 + i * 10, y + 2 + ((i * 7) % 4) * 4, 3, 2.3, -0.3, 0, 7); C.fill(); C.fillRect(398 + i * 10, y - 8 + ((i * 7) % 4) * 4, 1.3, 10); } }
    box(448, 448, 64, 64, '#5a4030'); for (let r0 = 0; r0 < 2; r0++) { let x = 449; while (x < 510) { const w = 3 + q() * 5, h = 20 + q() * 8; box(x, 479 + r0 * 32 - h, Math.min(w, 511 - x), h, ['#a83a30', '#2f5a8a', '#d9a53a', '#3f7a50', '#e8dcc0', '#6a3a6a', '#c8683a', '#30353c'][Math.floor(q() * 8)]); x += w + 0.6; } }
    done(L.school, () => 1); }

  for (const [a, b] of [[L.cobble, L.sett], [L.tiles, L.tiles2], [L.concrete, L.stone]]) data.copyWithin(b * SZ * SZ * 4, a * SZ * SZ * 4, (a + 1) * SZ * SZ * 4);
  const tex = new THREE.DataArrayTexture(data, SZ, SZ, N);
  tex.format = THREE.RGBAFormat; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = Math.min(8, maxAniso); tex.needsUpdate = true;
  return tex;
}

/** Rauschen als Bild (64 Zellen zu 4 Punkten) statt Sinusrechnung je Bildpunkt */
const nz = { value: (() => { const S = 256, d = new Uint8Array(S * S), r = rng(5), c = Array.from({ length: 4096 }, () => r()); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / 4, v = y / 4, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (p: number, w: number) => c[((j + w) & 63) * 64 + ((i + p) & 63)]; d[y * S + x] = 255 * ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b); } const t = new THREE.DataTexture(d, S, S, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })() };
/** Lage der Fenster in den Fassadenebenen (u0, v0, u1, v1, Leibungstiefe in m), für die Tiefenwirkung im Shader */
const RECT: [number, number[]][] = [[L.histWin, [166, 120, 180, 300]], [L.histWin2, [166, 120, 180, 300]], [L.histGF, [172, 118, 168, 296]], [L.histDoor, [150, 76, 212, 440]], [L.modWin, [120, 130, 272, 252]], [L.modWin2, [120, 130, 272, 252]], [L.modDoor, [90, 110, 180, 404]], [L.modEntry, [110, 60, 292, 456]], [L.histPair, [110, 120, 292, 300]], [L.histShut, [170, 122, 172, 296]], [L.histShut2, [170, 122, 172, 296]], [L.shop, [36, 110, 440, 370]], [L.strip, [-512, 134, 1536, 228]], [L.garage, [46, 70, 420, 446]]];
/** Schonung: Abstand für alle nahen Feinheiten mal diesem Wert (render.ts) */
export const FINE = { value: 1 };
/** Weltmaterial für Feinteile: ab 70 % der Sichtweite sinken sie in die Wand zurück, statt aufzutauchen (gleiche Stelle im Bild, nur tiefer) */
export function sinkMaterial(mat: THREE.MeshLambertMaterial, show: { value: number }) { const m = mat.clone(); m.defines = { ...mat.defines, SINK: '' }; m.onBeforeCompile = (s, r) => { mat.onBeforeCompile(s, r); s.uniforms.uShow = show; }; return m; }
/** Weltmaterial für Instanzen (ohne und mit eigener Farbe). three.js sucht das Programm eines Materials jedes Mal neu, wenn es zwischen Netzen und Instanzen wechselt: über 30-mal je Bild, das kostete am Handy Millisekunden */
const twins = new Map<THREE.Material, (THREE.Material | undefined)[]>(), DEEP = [0, 1, 2].map(() => new THREE.MeshDepthMaterial());
export const kin = (m: THREE.Material) => (twins.get(m) ?? []).filter((k) => !!k) as THREE.Material[];
export function solo<T extends THREE.InstancedMesh>(o: T): T {
  const m = o.material as THREE.Material, c = o.instanceColor ? 1 : 0; if (!o.customDepthMaterial && !m.alphaTest && !m.alphaToCoverage) o.customDepthMaterial = DEEP[c]; if (!m.defines || !('DETAIL' in m.defines)) return o;
  let l = twins.get(m); if (!l) { if ([...twins.values()].some((k) => k.includes(m))) return o; twins.set(m, (l = [])); } let k = l[c]; if (!k) { k = l[c] = m.clone(); k.defines = { ...m.defines }; k.onBeforeCompile = m.onBeforeCompile; } o.material = k; return o;
}
/** Schattenstoff für Katzen (Knochen): ebenfalls ein eigener */
export const boned = <T extends THREE.SkinnedMesh>(o: T) => { o.customDepthMaterial = DEEP[2]; return o; };
/** Weltmaterial für Boden und Striche: ohne Fenster, Schaufenster, Dächer und Scheiben. Der kurze Shader braucht am Handy weniger Register und läuft daher auf mehr Bildpunkten zugleich */
export function soilMaterial(mat: THREE.MeshLambertMaterial) { const m = mat.clone(); m.defines = { ...mat.defines, SOIL: '' }; m.onBeforeCompile = mat.onBeforeCompile; return m; }
/** Gemeinsames Material der Stadt: Array-Textur + Vertexfarbe + Himmelsspiegelung im Glas. DETAIL 0 = nur gezeichnete Oberflächen (Stufe Niedrig), 1 = Fotos, Leibungen, Abnutzung (Mittel), 2 = dazu Relief, Glanz, zweite Fotolage, Innenräume (Hoch), 3 = dasselbe weiter hinaus (Sehr hoch) */
export function worldMaterial(tex: THREE.DataArrayTexture) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), R = new Float32Array(N * 4).fill(-9); for (const [l, [x, y, w, h]] of RECT) R.set([x / SZ, 1 - (y + h) / SZ, (x + w) / SZ, 1 - y / SZ], l * 4); m.defines = { DETAIL: 2 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uTex = { value: tex }; s.uniforms.uNz = nz; s.uniforms.uFi = FINE; s.uniforms.uM = photo.uM; Object.assign(s.uniforms, { uC: photo.uC, uNR: photo.uN, uG: photo.uG, uS: photo.uS, uPh: photo.uPh, uOld: photo.uOld, uGr: photo.uGr, uKo: photo.uKo, uR: { value: R } }); const num = (t: string) => t.replace(/STONEW/g, String(L.rubble)).replace(/STONEB/g, String(L.stone)).replace(/WARES/g, String(L.wares)).replace(/GRASI/g, String(L.grass)).replace(/GRASSL/g, L.grass.toFixed(1)).replace(/HEDGEL/g, L.hedge.toFixed(1)).replace(/ROOFA/g, String(L.tiles)).replace(/ROOFB/g, String(L.tiles2)).replace(/KIES/g, String(L.gravel)).replace(/ASPH/g, String(L.asphalt)).replace(/REDA/g, String(L.redAsphalt)).replace(/GRASSI/g, String(L.grass)).replace(/GRANITE/g, String(L.granite)).replace(/PAINTL/g, String(L.paint)).replace(/COBBLE/g, String(L.cobble)).replace(/SETTL/g, String(L.sett)).replace(/NPH/g, String(NP)).replace(/NL/g, String(N));
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 uvl; varying vec3 vUvl; varying vec3 vWp; varying vec3 vWn;\n#ifdef SINK\nuniform float uShow;\n#endif')
      .replace('#include <project_vertex>', `#include <project_vertex>
      vUvl = uvl; 
      #ifdef SINK
      { float l=length(mvPosition.xyz), k=smoothstep(uShow*.8,uShow,l); if(k>0.) { mvPosition.xyz*=1.+k*.7/l; gl_Position=projectionMatrix*mvPosition; } }
      #endif
      vec4 wpp = vec4(transformed,1.); vec3 wnn = objectNormal;
      #ifdef USE_INSTANCING
      wpp = instanceMatrix*wpp; wpp.w = 1.; wnn = mat3(instanceMatrix)*wnn;
      #endif
      vWp = (modelMatrix*wpp).xyz; vWn = mat3(modelMatrix)*wnn;`);
    s.fragmentShader = num(s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2DArray uTex; uniform sampler2D uNz; float eT(vec2 p){ return texture(uNz,p*.015625).r; } varying vec3 vUvl; varying vec3 vWp; varying vec3 vWn; float gGlass; float gGlow; float gPud; float gAO; float gSpec; vec3 gNm; float gRev; float gSun; vec2 gWin; float gD; vec3 gT; vec3 gB; uniform sampler2D uGr; uniform float uKo; uniform float uFi; uniform vec4 uR[NL];
vec2 rot(vec2 p){ return vec2(p.x*.79-p.y*.61,p.x*.61+p.y*.79); }
#if DETAIL > 0
uniform sampler2DArray uC; uniform sampler2DArray uNR; uniform vec4 uG[NL]; uniform vec4 uS[NL]; uniform float uPh; uniform float uM[NPH]; uniform vec4 uOld;
#endif`)
      .replace('#include <color_fragment>', `
      int li = int(floor(mod(vUvl.z,100.)+.5)); float fr0 = mod(vUvl.z,100.)-float(li), hg = fr0>.0005 ? (.4-fr0)*150. : 60.; vec2 tuv = vUvl.xy; gAO = 1.; gSpec = 0.; gNm = vec3(0.); gRev = 1.; gSun = 1.; gT = vec3(1.,0.,0.); gB = vec3(0.,0.,-1.);
      vec3 N0 = normalize(vWn), eye = vWp-cameraPosition; gD = length(eye); eye /= gD;
      gD *= uFi;
      #if DETAIL > 2
      gD *= .8; // alle Nahbereiche reichen weiter
      #endif
      bool rev = false;
      #if DETAIL > 0
      vec4 S = uS[li], G = uG[li]; int kind = int(S.y+.5); bool flatG = abs(N0.y)>((kind&1)==1||li==ROOFA||li==ROOFB ? .9 : .5); // Boden am Hang von oben projizieren, sonst verschmiert ihn die weiche Normale
     
      if(!flatG){ gT = normalize(vec3(N0.z,0.,-N0.x)); gB = cross(N0,gT); }
      vec2 dUx = dFdx(vUvl.xy), dUy = dFdy(vUvl.xy); vec3 dPx = dFdx(vWp), dPy = dFdy(vWp);
      #ifndef SOIL
      if(uR[li].x>-5. && gD<45. && !flatG){ // Fenster liegen in einer Leibung: Blickstrahl bis auf die zurückgesetzte Ebene führen
        vec4 q = uR[li]; vec2 f = fract(vUvl.xy); float vn = max(.12,-dot(eye,N0));
        if(f.x>q.x&&f.x<q.z&&f.y>q.y&&f.y<q.w){ float a=dot(dPx,gT), b=dot(dPx,gB), c=dot(dPy,gT), d=dot(dPy,gB), det=a*d-b*c; if(abs(det)>1e-12){ vec2 uT=(dUx*d-dUy*b)/det, uB=(dUy*a-dUx*c)/det, o=vec2(dot(eye,gT),dot(eye,gB))*(.13*smoothstep(45.,30.,gD))/vn; vec2 g=f+uT*o.x+uB*o.y;
          if(g.x>q.x&&g.x<q.z&&g.y>q.y&&g.y<q.w){ tuv+=g-f; vec2 mu=vec2(length(uT),length(uB)); float e=min((g.x-q.x)/mu.x,(q.z-g.x)/mu.x), t=(q.w-g.y)/mu.y; gAO*=mix(.62,1.,smoothstep(0.,.10,e))*mix(.45,1.,smoothstep(0.,.28,t));
            #if NUM_DIR_LIGHTS > 0
            vec3 sl = directionalLights[0].direction*mat3(viewMatrix); float sn = dot(sl,N0); if(sn>.02){ vec2 w = g+(uT*dot(sl,gT)+uB*dot(sl,gB))*min(.17/sn,1.2), ov = max(max(q.xy-w,w-q.zw)/mu,0.); gSun = 1.-.9*smoothstep(0.,.03,max(ov.x,ov.y))*smoothstep(45.,30.,gD); } // Sonnenschatten der Leibung auf Rahmen und Scheibe
            #endif
            } else { rev=true; gRev = g.y>q.w ? .42 : g.y<q.y ? .95 : .72; } } } }
      #endif
      #endif
      #ifndef SOIL
      gWin = fract(tuv);
      #if DETAIL == 0
      if(abs(N0.y)<.3) { gT = normalize(vec3(N0.z,0.,-N0.x)); gB = vec3(0.,1.,0.); }
      #endif
      if(uR[li].x>-5.) gWin=(gWin-uR[li].xy)/(uR[li].zw-uR[li].xy);
      #endif
      vec2 GX = dFdx(vUvl.xy), GY = dFdy(vUvl.xy); float gBl = li==GRASI ? 1.+9.*smoothstep(16.,60.,gD) : 1.; GX*=gBl; GY*=gBl; /* Wiese in der Ferne: Farbton statt Halme, sonst wiederholt sich das Bild als Karo */
      #if DETAIL == 0
      bool as = li==ASPH||li==REDA||li==KIES; if(gD<9.&&!rev){ float l=max(length(GX),length(GY))*(as?.6+uKo*9.*smoothstep(7.,2.,gD):.6); if(as||gD<4.){ GX=vec2(l,0.); GY=vec2(0.,l); } } // aus der Nähe nur den Farbton des gemalten Belags
      #endif
      #if DETAIL > 0
      if(G.w>-.5 && uPh>.99 && (kind&4)==0 && !rev){ float l=max(length(GX),length(GY)); GX=vec2(l,0.); GY=vec2(0.,l); } // das Foto ersetzt die Farbe ganz: von der gezeichneten Lage zählt nur die Deckkraft, ein einfacher Zugriff reicht
      #endif
      vec4 tx = textureGrad(uTex, vec3(tuv, float(li)), GX, GY);
      #if DETAIL == 0
      if(gD<9. && uKo>0. && vUvl.z<50.){ // Niedrig: gerechnetes Korn und Steintiefe mit je einem Bildzugriff
        bool up=abs(N0.y)>.5; vec2 p=up?vec2(vWp.x,-vWp.z):vec2(dot(vWp,gT),vWp.y); if(as||(tx.a>.8&&li!=20&&li!=17)){ float k=uKo*smoothstep(as?9.:5.,2.,gD)*(as?1.:li==STONEW?.2:li==GRASI?.5:.42), f3=as?2.9:4.6; float gl=f3*gD*.0016/max(.35,sqrt(abs(dot(eye,N0)))); vec4 m1=textureGrad(uGr,rot(p)*f3,vec2(gl,0.),vec2(0.,gl)); tx.rgb*=mix(1.,m1.b*1.9,k*.85); vec2 n3=m1.xy*2.-1.; n3=vec2(n3.x*.79+n3.y*.61,-n3.x*.61+n3.y*.79); gNm+=(gT*n3.x+gB*n3.y)*k*.8*smoothstep(6.,2.,gD); if(as) tx.rgb*=mix(1.,.86+.28*eT(vWp.xz*1.3),k); } }
      #endif
      #if DETAIL == 0 && NUM_DIR_LIGHTS > 0
      if(li==STONEW && gD<16. && abs(N0.y)<.3){ // Bruchstein: Kante zur Sonne hell, abgewandte Seite der Fuge dunkel
        vec3 sl=directionalLights[0].direction*mat3(viewMatrix); vec2 e=vec2(dot(sl,gT),max(.35,sl.y)); e=normalize(e)*.011; float h0=dot(tx.rgb,vec3(.4)), h1=dot(textureGrad(uTex,vec3(tuv+e*vec2(sign(dot(dFdx(vWp),gT)*dFdx(vUvl.x)+dot(dFdy(vWp),gT)*dFdy(vUvl.x)),1.),float(li)),GX,GY).rgb,vec3(.4)); float w=smoothstep(16.,9.,gD); tx.rgb*=1.+clamp((h0-h1)*2.,-.3,.35)*w; }
      #endif
      if(rev) tx = vec4(.86,.84,.80,1.);
      vec3 shop = vec3(-1.);
      #ifndef SOIL
      if(li==WARES){ // Schaufenster: Raum von 1,05 m Tiefe mit zwei Reihen Ware, Podest und Regal an der Rückwand (Blickstrahl)
        float k=floor(vUvl.x)-1.; vec2 f=vec2(fract(vUvl.x),vUvl.y), WH=vec2(2.23,1.9); vec3 nt=normalize(vec3(N0.z,0.,-N0.x)), d=vec3(dot(eye,nt),eye.y,max(.12,-dot(eye,N0))); d.xy=mix(vec2(-1.),vec2(1.),step(0.,d.xy))*max(abs(d.xy),vec2(1e-3)); vec2 o=f*WH, gx=vec2(dFdx(vUvl.x),dFdx(vUvl.y)*.64)*.74, gy=vec2(dFdy(vUvl.x),dFdy(vUvl.y)*.64)*.74; float wl=floor(k*.25+.01); wl=wl<.5?46.:48.+wl; if(abs(gx.x)>.4||abs(gy.x)>.4) gx=gy=vec2(0.);
        #define ROW(Z,Y,HH,OF) { vec2 h=o+d.xy/d.z*Z, q=vec2(h.x/WH.x,(h.y-Y)/HH); if(q.x>.01&&q.x<.99&&q.y>.02&&q.y<.93){ vec4 w=textureGrad(uTex,vec3(clamp(fract(q.x*.74+OF),.006,.994),(3.-mod(k,4.)+q.y)*.25,wl),gx,gy); float wa=min(1.,w.a*2.); vec3 wc=max(vec3(0.),w.rgb-vec3(.144,.080,.040)*(1.-wa))/max(wa,.2); c=mix(c,wc*(.72+.4*q.y),smoothstep(.22,.62,wa)); } }
        vec3 rs=vec3(WH,1.05), t3=vec3((d.x>0.?rs.x-o.x:-o.x)/d.x,(d.y>0.?rs.y-o.y:-o.y)/d.y,rs.z/d.z); float t=min(min(t3.x,t3.y),t3.z); vec3 h=vec3(o,0.)+d*t; vec3 bk=mix(vec3(.80,.74,.62),mix(vec3(.62,.70,.66),vec3(.74,.62,.54),step(.5,fract(k*.37))),step(.4,fract(k*.61)));
        vec3 c = t==t3.y ? (d.y<0.?vec3(.46,.31,.19)*(.85+.3*step(.5,fract(h.x*5.))):vec3(.80,.78,.72)) : bk*(t==t3.x?.72:1.); if(t==t3.z){ c*=1.-.35*smoothstep(.03,.0,abs(h.y-1.12)); ROW(1.03,1.14,.66,.37) } c*=mix(1.,.62,h.z/rs.z)*(.7+.5*smoothstep(.2,1.9,h.y));
        { vec2 p=o+d.xy/d.z*.5; if(p.x>0.&&p.x<WH.x&&p.y<.36&&p.y>0.) c=bk*.62; } ROW(.64,.36,.75,.55) ROW(.24,.02,.75,0.)
        c*=mix(.72,1.,smoothstep(0.,.05,min(f.x,1.-f.x)))*mix(.7,1.,smoothstep(1.,.93,f.y)); shop=c; tx=vec4(.2,.22,.24,0.); }
      #endif
      float tint = smoothstep(.55,.95,tx.a); gGlow = step(50.,vUvl.z); gGlass = 1.-smoothstep(.05,.45,tx.a);
      #if DETAIL > 0
      if(G.w>-.5 && uPh>0.){ // Foto-Oberfläche in richtiger Größe
        bool mesh = (kind&1)==1; vec2 p = mesh ? vUvl.xy*S.x : (flatG ? vec2(vWp.x,-vWp.z) : vec2(dot(vWp,gT),dot(vWp,gB)))*S.x; vec2 gx=dFdx(p)*gBl, gy=dFdy(p)*gBl;
        #if DETAIL > 2
        if(!mesh && (kind&4)==0 && S.z>1.25 && gD<3.4){ // Steine mit echter Tiefe: Blickstrahl durch das Höhenbild
          float vn=max(.24,-dot(eye,N0)), dp=.030*S.x*smoothstep(3.4,2.,gD); vec2 dv=vec2(dot(eye,gT),dot(eye,gB))/vn*dp/4.; float cur=0., hb=0., la=0., lo=max(0.,.5*log2(min(dot(gx,gx),dot(gy,gy))*262144.)); for(int k=0;k<4;k++){ hb=1.-textureLod(uNR,vec3(p,G.w),lo).a; if(cur>=hb) break; la=hb-cur; p+=dv; cur+=.25; } p-=dv*clamp((cur-hb)/max(cur-hb+la,.001),0.,1.)*step(hb,cur); }
        #endif
        vec3 ph = textureGrad(uC, vec3(p,G.w), gx, gy).rgb; vec4 nr = vec4(.5,.5,.9,1.); 
        #if DETAIL > 1
        bool near = gD<38.;
        #else
        bool near = li==STONEW && gD<14.;
        #endif
        if(near) nr = textureGrad(uNR, vec3(p,G.w), gx, gy);
        #if DETAIL > 1
        if((kind&2)==2 && gD<36. && (gD>4.||li==GRASSI)){ float w = smoothstep(.35,.65,eT(p*.55))*smoothstep(36.,26.,gD); vec2 p2=rot(p)*.83+3.7; if(w>.02) ph = mix(ph, textureGrad(uC, vec3(p2,G.w), vec2(max(length(gx),length(gy)),0.)*.55, vec2(0.,max(length(gx),length(gy)))*.55).rgb, w); }
        #endif
        vec3 q = ph*G.rgb; q *= .90+.2*eT(vWp.xz*.13+vWp.y*.09); bool as=li==ASPH||li==REDA||li==KIES; if(as){ float l=dot(q,vec3(.33)), me=max(.01,uM[int(G.w)]*dot(G.rgb,vec3(.33))), r=l/me; q*=(1.+(clamp(r,.5,1.6)-1.)*mix(.30,.62,smoothstep(1.2,7.,gD))-.16*smoothstep(.55,.3,r))/max(r,.05); } /* aus der Nähe macht das Korn unten die Schärfe, das Foto nur Flecken und Risse */ if(li==STONEB){ float l=dot(q,vec3(.33)), me=max(.01,uM[int(G.w)]*dot(G.rgb,vec3(.33))), r=l/me; q*=max(r,mix(r,1.,.55*smoothstep(1.,.6,r)))/max(r,.05); vec2 sp=vec2(abs(N0.y)>.5?vWp.x+vWp.z:dot(vWp,gT),vWp.y); q*=.80+.40*eT(sp*vec2(1.7,2.9))+.16*(eT(sp*.31+5.)-.5); } /* Quader: dunkle Flecken des Fotos gedämpft, dafür Ton je Stein verschieden, sonst sieht man die Wiederholung */ if((kind&4)==4) q = tx.rgb*mix(vec3(1.),q,tint); tx.rgb = mix(tx.rgb, q, uPh*((kind&4)==4 ? tint : 1.));
        float gr0 = as ? (DETAIL>1 ? 8. : 6.5) : 3.2; if(gD<gr0 && !mesh && (kind&4)==0){ // gerechnetes Korn in wahrer Größe (Splitt 7 mm, Putz und Stein feiner), scharf bis vor die Kamera
          float f3=(li==KIES?2.1:as?2.9:4.6)/S.x, k=uPh*smoothstep(gr0,gr0*.6,gD)*(as?1.:li==GRASSI?.2:.42); vec4 m1=textureGrad(uGr,rot(p)*f3,rot(gx)*f3,rot(gy)*f3); tx.rgb*=mix(1.,m1.b*2.,k*.8); if(as) tx.rgb*=mix(1.,.95+.22*eT(vWp.xz*1.3)+.14*eT(vWp.xz*5.1),k);
          if(gD<3.6){ vec2 n3=m1.xy*2.-1.; n3=vec2(n3.x*.79+n3.y*.61,-n3.x*.61+n3.y*.79); gNm+=(gT*n3.x+gB*n3.y)*k*.9*smoothstep(3.6,2.,gD); gAO*=mix(1.,m1.a,k*.3); }
        }
        if(near){ float k = uPh*smoothstep(38.,22.,gD)*(rev?.3:1.); vec2 n = (nr.xy*2.-1.)*S.z*k*((kind&4)==4?tint:1.); if(mesh){ float a=dot(dPx,gT); vec3 bt=normalize(dPx*dUy.x-dPy*dUx.x), tt=normalize(dPx*dUy.y-dPy*dUx.y); if(dot(cross(tt,bt),N0)<0.) tt=-tt; if(dot(tt,tt)>0.&&dot(bt,bt)>0.) gNm += tt*n.x+bt*n.y; } else gNm += gT*n.x+gB*n.y; gAO *= mix(1., nr.a, k*(DETAIL>1?.55:.3)); gSpec = S.w*k*(1.-nr.z*.8); }
      }
      #endif
      diffuseColor.rgb *= tx.rgb * mix(vec3(1.), vColor.rgb, tint);
      if(li==GRANITE && vUvl.y>500.){ float j=abs(fract(vUvl.x)-.5), w=smoothstep(.5-.006-fwidth(vUvl.x),.5-.002,j), id=fract(sin(floor(vUvl.x+.5)*91.7)*437.5); diffuseColor.rgb*=(.84+.28*id)*(1.-.62*w*smoothstep(30.,14.,gD)); }
      #if DETAIL == 0
      if(gGlass>.5 && uR[li].x>-5. && gD<45.) gAO*=mix(1.,mix(.5,1.,smoothstep(0.,.16,1.-gWin.y))*mix(.7,1.,smoothstep(0.,.07,min(gWin.x,1.-gWin.x))),smoothstep(45.,30.,gD));
      #endif
      #if DETAIL > 0
      if(li==PAINTL && gD<40.){ float w=eT(vWp.xz*5.)*.55+eT(vWp.xz*23.)*.45; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085),smoothstep(.60,.76,w)*.75*smoothstep(40.,20.,gD)); } // abgefahrene Farbe
      if(abs(N0.y)<.3 && gD<50. && tint>.5 && vWp.x<2000. && !rev && ((kind&4)==4 || (li==0 && hg<20.))){ // Alterung: Läufer unter den Fensterbänken, Regenfahnen, ausgebesserte Stellen
          float t=dot(vWp,gT), a=smoothstep(50.,35.,gD), v=eT(vec2(t*4.3,vWp.y*.21+7.)), d=.16*smoothstep(.56,.86,v); if(uR[li].x>-5.){ vec4 q=uR[li]; vec2 f=fract(vUvl.xy); float bl=q.y-f.y, sx=min(abs(f.x-q.x),abs(f.x-q.z)); d+=.34*smoothstep(.055,.0,sx)*smoothstep(.015,.045,bl)*smoothstep(.24,.05,bl)*(.35+.65*eT(vec2(t*21.,vWp.y*.8))); }
          diffuseColor.rgb*=1.-a*d*vec3(.92,1.,1.12); diffuseColor.rgb*=1.+a*(.09*(eT(vec2(t*.37,vWp.y*.41))-.5)); }
      if(vWp.x<2000. && !rev){ // Mittlere Entfernung: Wolken im Putz, Kellenspuren, Verlauf nach oben; Ziegelreihen mit Schattenfuge
        if(abs(N0.y)<.3 && gD<190. && tint>.3 && (li<14||li==18||li==21||li==38||li==40||li==41||li==45)){ vec2 w=vec2(dot(vWp,gT),vWp.y); float a=eT(w*vec2(.17,.23)+3.)-.5, b=0., far=smoothstep(190.,120.,gD), md=smoothstep(95.,45.,gD); if(md>0.) b=eT(w*1.3)-.5;
          diffuseColor.rgb*=1.+tint*far*(.26*a+md*.15*b)+tint*.05*(smoothstep(1.,11.,hg)-.6); diffuseColor.rgb*=mix(vec3(1.),vec3(1.04,1.,.94),clamp(a*2.*far*tint,-1.,1.));
          #if DETAIL > 1
          gNm+=(gT*(b-a)+gB*(b+a))*.11*md*tint;
          #endif
        }
        #ifndef SOIL
        if(li==ROOFA||li==ROOFB){ vec2 rq=vUvl.xy*vec2(16.,8.); float fy=fwidth(rq.y), fx=fwidth(rq.x), am=smoothstep(.75,.25,fy)*smoothstep(7.,16.,gD); rq.x+=.5*mod(floor(rq.y),2.); float e=fract(rq.y), id=fract(sin(dot(floor(rq),vec2(12.99,78.23)))*437.58), g1=eT(vWp.xz*.31+vWp.y*.2), g2=eT(vWp.xz*1.7);
          diffuseColor.rgb*=1.-am*(.34*smoothstep(.30,.02,e)-.10*smoothstep(.55,1.,e)); diffuseColor.rgb*=1.-am*.16*smoothstep(.34,.48,abs(fract(rq.x)-.5))*smoothstep(.8,.3,fx); diffuseColor.rgb*=1.+(id-.5)*.34*smoothstep(1.1,.4,max(fx,fy));
          diffuseColor.rgb*=.80+.36*g1; float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lu)*vec3(1.12,1.,.86),.20+.30*smoothstep(.52,.75,g1*.6+g2*.4)); }
        #endif
        }
      if(gD<60. && vWp.x<2000.){ float wl = step(abs(N0.y),.3)*step(hg,3.5)*tint*uPh; if(wl>0. && (li<20||li==21||li==38||li==45||li==18)){ // Sockel: Spritzwasser, Feuchte, Schmutzfahnen
          float n = eT(vec2(dot(vWp,gT)*1.7,vWp.y*1.1)), n2 = eT(vec2(dot(vWp,gT)*7.,vWp.y*.9)); float dm = smoothstep(.95,.0,hg+(n-.5)*.9); diffuseColor.rgb *= mix(vec3(1.),vec3(.62,.60,.52),dm*.75); diffuseColor.rgb *= 1.-.13*smoothstep(.55,.9,n2)*smoothstep(3.5,1.,hg); gAO *= mix(.55,1.,smoothstep(0.,.16,hg));
          if(uOld.w>0. && li>=1 && li<=5 && hg<2.8 && gD<40.){ float w = smoothstep(.66,.74,eT(vec2(dot(vWp,gT),vWp.y)*.55+floor(vColor.rg*91.))*.8+.28*n)*smoothstep(2.8,1.6,hg); if(w>0.){ vec3 o = texture(uC, vec3(dot(vWp,gT)*.45,vWp.y*.45,uOld.w)).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*o*uOld.rgb, w); } } }
        if(li==ASPH && N0.y>.9 && gD<45.){ vec2 c = vWp.xz/7.3, i = floor(c), f = fract(c)-.5; float h = fract(sin(dot(i,vec2(41.3,289.1)))*4758.5); if(h<.22){ vec2 a = vec2(.12+.2*fract(h*57.),.07+.12*fract(h*131.)), o = (vec2(fract(h*17.),fract(h*29.))-.5)*.3, e = abs(f-o)-a; float d = max(e.x,e.y)*7.3+(eT(vWp.xz*9.)-.5)*.02; diffuseColor.rgb *= mix(1.,.80,smoothstep(.01,-.01,d)*uPh); diffuseColor.rgb *= 1.-.45*uPh*smoothstep(.028,.008,abs(d)); } }
        if(N0.y>.8){ vec3 c = vWp-vec3(uE[12].x,uE[12].y-.2,uE[12].z); gAO *= 1.-.5*exp(-dot(c.xz,c.xz)/.022)*step(abs(c.y),.2); } }
      #endif
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))), diffuseColor.rgb, .8)*1.06; if(rev) diffuseColor.rgb*=gRev; gPud = 0.;
      if(li==GRASI){ /* Wiese fleckig statt Teppich: satte, trockene und moosige Stellen, in der Ferne deutlicher */ float g1=eT(vWp.xz*.16), g2=eT(vWp.xz*.61+g1*2.), gk=mix(.6,1.,smoothstep(3.,30.,gD)); float dry=smoothstep(.47,.64,g1*.62+g2*.38)*gk, lush=smoothstep(.49,.33,g1*.55+g2*.45)*gk; float gm=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,gm*vec3(1.42,1.06,.52),dry*.7); diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.80,.66),lush*.75); }
      if(li==GRASI && uE[14].x+uE[14].y+uE[14].z>.01){ float gl=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,gl*vec3(1.42,1.0,.36),uE[14].y*(.16+.34*smoothstep(.4,.7,eN(vWp.xz*.35)))+uE[14].z*.34); diffuseColor.rgb*=1.+uE[14].x*vec3(-.02,.07,-.04); }
      if(uE[0].y>.01){ float upw=smoothstep(.90,.985,vWn.y), lay=float(li), gr=(lay==GRASSL||lay==HEDGEL)?.25:1.; float n=eT(vWp.xz*.42)*.62+eT(vWp.xz*1.9)*.38; gPud=smoothstep(.9925,.9980,vWn.y)/* am Hang rinnt es ab */*gr*smoothstep(.54,.60,n+(uE[0].y-1.)*.3+(1.-gAO)*.12)*uE[0].y*(1.-uE[0].z); diffuseColor.rgb*=1.-uE[0].y*(.34*max(upw*gr,.35)+.25*gPud)*(1.-gGlass)*(1.-uE[0].z); gSpec+=uE[0].y*.35*upw*gr; gNm*=1.-.9*gPud; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix)*gNm);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gAO; reflectedLight.directDiffuse *= mix(1.,gAO,.35)*gSun;
      #if DETAIL > 0 && NUM_DIR_LIGHTS > 0
      if(gSpec>.01){ vec3 hv = normalize(directionalLights[0].direction+normalize(vViewPosition)); float sh = dot(reflectedLight.directDiffuse,vec3(.33))/max(.02,dot(diffuseColor.rgb,vec3(.33))); reflectedLight.directDiffuse += directionalLights[0].color*gSpec*.22*sh*pow(max(dot(normal,hv),0.),28.); }
      #endif`)
      .replace('#include <opaque_fragment>', `
      #ifndef SOIL
      if(gGlass>.01){ vec3 vd = eye, rn = reflect(vd, N0); float fr = .16+.84*pow(1.-abs(dot(vd,N0)),4.);
        vec3 sky = mix(uE[2].rgb*1.03, uE[1].rgb*1.25, smoothstep(0.,.6,rn.y)); float gLit = 1.;
        #if DETAIL > 1
        { vec2 cl=rn.xz/(abs(rn.y)+.22); sky=mix(sky,uE[2].rgb*1.12+.05*uE[3].y,smoothstep(.45,.75,eT(cl*2.1)*.65+eT(cl*6.3)*.35)*.7*smoothstep(.0,.2,rn.y)); }
        #endif
        sky = mix(vec3(.20,.20,.17)*uE[3].y, sky, smoothstep(-.02,.16,rn.y));
        #if DETAIL == 0
        if(vUvl.x>=1. && li!=WARES && abs(vWn.y)<.3 && gD<70.){ // Niedrig: dunkler Raum, Vorhänge und eine einfache Häuserzeile als Spiegelbild
          float w=smoothstep(70.,50.,gD), wid=fract(sin(dot(floor(vUvl.xy),vec2(12.99,78.23)))*437.58), w2=fract(wid*17.), e=min(gWin.x,1.-gWin.x), cu=0.; vec3 c=vec3(.15,.14,.12)*(.55+.9*gWin.y);
          if(wid<.62) cu=1.-smoothstep(.0,.03,e-.12-.14*w2); else if(wid<.8) cu=step(gWin.y,.48)*.7; c=mix(c,mix(vec3(.80,.77,.70),vec3(.62,.52,.40),step(.6,w2))*(.62+.22*sin(gWin.x*70.+wid*9.)),cu); outgoingLight=mix(outgoingLight,c*(.45+.55*gAO)*uE[3].y*.9,w*.9*gGlass);
          float gu=dot(vWp,gT)+dot(rn,gT)*19./max(dot(rn,N0),.05), y1=min(hg,16.)+rn.y*19./max(dot(rn,N0),.05), h1=fract(sin(floor(gu/12.5)*91.7)*437.5), hh=9.5+6.5*h1, aw=.05+gD*.03; vec3 wall=mix(vec3(.55,.48,.36),vec3(.50,.44,.38),step(.5,fract(h1*7.))); vec2 q=abs(vec2(fract(gu/2.6),fract((y1-.6)/3.2))-.5); wall*=1.-.62*step(max(q.x*1.2,q.y),.32)*step(y1,hh-1.); wall=mix(wall,vec3(.38,.19,.13),step(hh-.6,y1));
          sky=mix(sky,sky*1.25,smoothstep(.5,.7,eT(rn.xz/(abs(rn.y)+.22)*2.1))*step(.0,rn.y)); sky=mix(sky,wall*uE[3].y,smoothstep(aw,-aw,y1-hh)*.9*w); fr=mix(fr,.22+.78*pow(1.-abs(dot(vd,N0)),2.6),w); }
        #endif
        if(shop.x>=0.){ outgoingLight=shop*(.62*uE[3].y+vec3(1.05,.86,.62)*uE[0].x*step(.25,fract(floor(vUvl.x)*.377+floor(vWp.x*.1)*.71))); fr*=.55; }
        #if DETAIL > 0
        if(vUvl.x>=1. && li!=WARES && abs(vWn.y)<.3 && gD<48.){ // angedeuteter Raum hinter der Scheibe, dazu Häuserzeile in der Spiegelung
          vec3 rs = vec3(3.1,2.9,3.6), o = vec3(fract(dot(vWp,gT)/rs.x),fract(vWp.y/rs.y),0.)*rs, dr = vec3(dot(vd,gT),vd.y,-dot(vd,N0)); dr = sign(dr)*max(abs(dr),vec3(1e-3)); vec3 t3 = vec3((dr.x>0.?rs.x-o.x:-o.x)/dr.x,(dr.y>0.?rs.y-o.y:-o.y)/dr.y,rs.z/dr.z); float t = min(min(t3.x,t3.y),t3.z); vec3 h = o+dr*t; float id = fract(sin(dot(floor(vec2(dot(vWp,gT)/rs.x,vWp.y/rs.y)),vec2(12.9,78.2)))*437.5);
          vec3 wc = mix(vec3(.62,.55,.44),mix(vec3(.45,.55,.56),vec3(.66,.62,.58),fract(id*7.)),fract(id*13.)); vec3 c = t==t3.y ? (dr.y<0.?vec3(.30,.20,.12):vec3(.70,.69,.66)) : wc; if(t==t3.z){ vec2 w = h.xy; float cab = step(abs(w.x-1.1-id),.55)*step(w.y,1.9*fract(id*31.)+.4); c = mix(c,vec3(.25,.16,.10)*(1.+.3*step(.5,fract(w.y*2.5))),cab); float pic = step(abs(w.x-2.3+id*.5),.3)*step(abs(w.y-1.6),.22); c = mix(c,vec3(.5+.4*id,.45,.35),pic); }
          c *= (.40-.30*clamp(h.z/rs.z,0.,1.))*uE[3].y; // Vorhänge knapp hinter der Scheibe: seitliche Schals, halbhohe Spitze, Lamellen, Topfpflanze
          float wid=fract(sin(dot(floor(vUvl.xy),vec2(12.99,78.23)))*437.58), kd=floor(wid*5.), w2=fract(wid*17.); vec2 cw=gWin+dr.xy/max(dr.z,.15)*vec2(.08,.045); float fold=.70+.30*sin(cw.x*74.+sin(cw.x*19.+wid*9.)*2.4), cu=0.; vec3 cc=mix(vec3(.80,.77,.70),w2<.25?vec3(.62,.26,.20):w2<.45?vec3(.30,.42,.46):w2<.65?vec3(.72,.58,.32):vec3(.84,.82,.78),step(.5,fract(wid*29.)));
          if(kd!=2.&&kd!=4.) cu=1.-smoothstep(.0,.02,min(cw.x,1.-cw.x)-(.13+.13*w2+.05*sin(cw.y*3.1416)*step(w2,.5)*-1.)); if(kd==1.||kd==2.){ float la=step(cw.y,.50+.012*sin(cw.x*60.))*(.62+.25*step(.5,fract(cw.x*17.+cw.y*17.))); cc=mix(vec3(.86,.85,.82),cc,cu); cu=max(cu,la); } if(kd==4.){ cu=smoothstep(.22,.32,fract(cw.y*24.))*step(.62*w2,cw.y)*.92; cc=vec3(.78,.76,.70); fold=.95; }
          if(w2>.6){ vec2 pq=(cw-vec2(.3+.4*fract(wid*71.),.02))*vec2(1.1,1.9); float lf=length(pq-vec2(0.,.26)); float pl=max(step(max(abs(pq.x)-.075,pq.y-.13),0.),step(lf,.15+.07*eT(pq*31.))*step(.42,eT(pq*43.+wid*50.))); c=mix(c,pq.y<.13?vec3(.50,.24,.13):vec3(.10,.22,.06),pl*(1.-cu*.6)); }
          vec3 cq=cc*fold*(.62+.18*uE[1].z)*uE[3].y; gLit=mix(.55+1.1*dot(c,vec3(.33)),.95*fold,cu); c=mix(c,cq,cu); outgoingLight = mix(outgoingLight, c*.85, .86*gGlass*smoothstep(48.,30.,gD)*step(tx.a,.3)); { // Gegenüber: Häuserzeile 19 m vor der Scheibe, mit Fenstern, Traufe und Baumkronen, verschiebt sich beim Gehen richtig
            float up=min(hg,16.), kk=19./max(dot(rn,N0),.05), gu=dot(vWp,gT)+dot(rn,gT)*kk, gy1=up+rn.y*kk, h1=fract(sin(floor(gu/12.5)*91.7)*437.5), hh=9.5+6.5*h1, aw=.03+gD*.02; vec3 wall=mix(vec3(.60,.52,.38),mix(vec3(.62,.60,.54),vec3(.54,.42,.33),fract(h1*7.)),step(.4,fract(h1*13.)))*.92; vec2 wq=vec2(fract(gu/2.6),fract((gy1-.6)/3.2)); wall=mix(wall,vec3(.16,.19,.22),smoothstep(.30,.27,abs(wq.x-.5)*1.15)*smoothstep(.34,.31,abs(wq.y-.5))*step(gy1,hh-1.)); wall=mix(wall,vec3(.40,.19,.13),step(hh-.5,gy1)); float tr=length(vec2((fract(gu/9.)-.5)*9.,(gy1-5.6-h1)*1.15))+eT(vec2(gu,gy1)*2.7)*1.4; wall=mix(wall,vec3(.16,.24,.07)*(.6+.9*eT(vec2(gu,gy1)*3.9)),smoothstep(3.1,2.8,tr)*(1.-uE[0].z)); wall=mix(wall,vec3(.24,.24,.23),smoothstep(.35,.1,gy1)); sky=mix(sky,wall*uE[3].y,smoothstep(aw,-aw,gy1-hh-1.8*max(0.,1.-abs(fract(gu/12.5)-.5)*2.2))*.92*smoothstep(48.,36.,gD)); }
          fr = .20+.80*pow(1.-abs(dot(vd,N0)),2.6); }
        #endif
        outgoingLight = mix(outgoingLight, sky, fr*gGlass*.85);
        if(uE[0].x>.02 && vUvl.x>=1. && li!=WARES && abs(vWn.y)<.3){ float id=fract(sin(floor(vUvl.x)*12.99+floor(vUvl.y)*78.23)*437.58); if(id<.46){ float w=smoothstep(.0,.15,uE[0].x-id*.8); vec3 wc=mix(vec3(1.,.62,.27),vec3(1.,.84,.60),fract(id*37.)); outgoingLight=mix(outgoingLight, wc*(.55+.75*tx.g)*(.75+.5*fract(id*91.))*gLit, gGlass*w*.93); } } }
      #endif
      if(gPud>.01){ vec3 vd=eye; vec2 q=vWp.xz*7.; vec2 g=vec2(eT(q+uE[3].z*3.),eT(q.yx-uE[3].z*2.6))-.5; g*=(.015+.065*uE[0].w)/(1.+gD*.06); vec3 rn=reflect(vd,normalize(vec3(g.x,1.,g.y))); rn.y=abs(rn.y); float fr=.05+.75*pow(1.-max(-vd.y,0.),4.); vec3 sky=mix(uE[2].rgb,uE[1].rgb*1.2,smoothstep(0.,.7,rn.y))*.9; { float rw=smoothstep(0.,.5,uE[0].w); vec2 ra=mix(rn.xz,vd.xz,.75*rw); float az=atan(ra.x,ra.y)*6.5+vWp.x*.05, ak=mix(.05,.5,rw), ai=floor(az-.5), id=mix(fract(sin(ai*91.7)*437.5),fract(sin((ai+1.)*91.7)*437.5),smoothstep(.5-ak,.5+ak,fract(az-.5))) /* Hauskanten im Regen weich */, bh=.10+.26*id; float hs=smoothstep(.05+.10*uE[0].w,-.03,rn.y-bh); vec3 wall=mix(vec3(.42,.36,.27),vec3(.30,.33,.28),id)*uE[3].y; vec2 wq=abs(fract(vec2(az*4.,rn.y*17.))-.5); wall*=.8; /* Fenster: ruhiges Wasser zeigt sie einzeln, im Regen verlaufen sie zu weichen Lichtbahnen */ float wd=(1.-smoothstep(.08,.36,max(wq.x,wq.y)))*step(.55,fract(sin(floor(az*4.)*12.9+floor(rn.y*17.)*78.2)*437.)), ws=(.5+.5*cos((fract(az*1.7)-.5)*6.2832))*max(.3+.7*sin(az*2.3+1.)*sin(az*.9),.06)*.24; wall+=vec3(1.,.62,.25)*uE[0].x*mix(wd*.8,ws,rw); sky=mix(sky,wall,hs*.75); } fr=max(fr,.16);
        if(uE[0].x>.01) for(int i=0;i<int(uE[3].w);i++){ vec3 d=uE[4+i].xyz-vWp; vec3 ln=normalize(d); float lk=max(dot(rn,ln),0.); sky+=vec3(1.5,1.02,.54)*uE[0].x*max(0.,uE[4+i].w-.45)*(pow(lk,36.)+.8*pow(lk,220.)); }
        outgoingLight=mix(outgoingLight,sky,fr*gPud*smoothstep(.2,.42,gPud)); /* Rasen (höchstens .25) spiegelt kaum */ }
      if(gGlow>.5) outgoingLight=mix(outgoingLight,vColor.rgb*vec3(1.5,1.32,1.),uE[0].x);
      #include <opaque_fragment>`));
  };
  return m;
}
