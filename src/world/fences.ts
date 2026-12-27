import * as THREE from 'three';
import { Geo, L, rgb, WHITE } from './geo';
import { Field, Item, Kit, Lod } from './field';
import { Collision, CURB } from '../collision';
import { hash2, rng, hyp } from '../util';
import { leafMat, leafTexture } from './trees';
import { relief } from './relief';
const P = 1.6, W = WHITE, HW: Record<string, number> = { hedge: 0.32, wall: 0.16, sockel: 0.1, metal: 0.035, mesh: 0.035, wood: 0.04 };
/** Maschendraht: durchsichtige Rautentextur, eine Fläche je Feld */
function netMaterial() {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!; c.strokeStyle = '#fff'; c.lineWidth = 7; for (const o of [-S, 0, S]) { c.beginPath(); c.moveTo(o, 0); c.lineTo(o + S, S); c.moveTo(o + S, 0); c.lineTo(o, S); c.stroke(); }
  const im = c.getImageData(0, 0, S, S).data; for (let i = 0; i < im.length; i += 4) im[i] = im[i + 1] = im[i + 2] = 255;
  const t = new THREE.DataTexture(new Uint8Array(im.buffer), S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map: t, color: '#4c5c50', transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
}
/** Ein Feld: x 0..1,6 m, Höhe 1 m; Länge und Höhe kommen aus der Instanzmatrix */
const near: Record<string, (g: Geo) => void> = {
  metal: (g) => { g.box([0, 0, 0], 0, -0.022, 0.022, 0, 1.04, -0.022, 0.022, L.plain, W); for (const y of [0.1, 0.86]) g.box([0, 0, 0], 0, 0, P, y, y + 0.035, -0.012, 0.012, L.plain, W, 1, false); for (let i = 1; i < 13; i++) g.tube([(i * P) / 13, 0.06, 0], [(i * P) / 13, 1, 0], 0.009, 0.007, 3, L.plain, W); },
  wood: (g) => { g.box([0, 0, 0], 0, -0.045, 0.045, 0, 0.96, -0.075, 0.0, L.wood, W, 1.2); for (const y of [0.2, 0.7]) g.box([0, 0, 0], 0, 0, P, y, y + 0.08, -0.03, -0.005, L.wood, W, 1.6, false); for (let i = 0; i < 12; i++) { const x = 0.02 + (i * P) / 12; g.box([0, 0, 0], 0, x, x + 0.095, 0.05, 0.96 + (i % 2) * 0.03, 0, 0.022, L.wood, W, 1.1); } },
  sockel: (g) => { g.box([0, 0, 0], 0, 0, P, 0, 0.42, -0.1, 0.1, L.concrete, rgb('#d9d2c2'), 1.6); g.box([0, 0, 0], 0, 0, P, 0.42, 0.46, -0.125, 0.125, L.concrete, rgb('#eee8da'), 1.6); g.box([0, 0, 0], 0, -0.13, 0.13, 0, 1.06, -0.13, 0.13, L.concrete, rgb('#e4dccb'), 1.2); g.box([0, 0, 0], 0, 0, P, 0.92, 0.955, -0.012, 0.012, L.plain, rgb('#2b302d'), 1, false); for (let i = 1; i < 13; i++) g.tube([(i * P) / 13, 0.45, 0], [(i * P) / 13, 1, 0], 0.009, 0.007, 3, L.plain, rgb('#2b302d')); },
  wall: (g) => { g.box([0, 0, 0], 0, 0, P, 0, 0.92, -0.15, 0.15, L.rubble, W, 1.4); g.box([0, 0, 0], 0, -0.02, P + 0.02, 0.92, 1, -0.19, 0.19, L.concrete, rgb('#c9c2b4'), 2); },
  mesh: (g) => { g.tube([0, 0, 0], [0, 1.03, 0], 0.024, 0.024, 6, L.plain, rgb('#5a6b5e'), true); g.tube([0, 0.98, 0], [P, 0.98, 0], 0.01, 0.01, 3, L.plain, rgb('#5a6b5e')); },
  hedge: (g) => hedge(g, 3),
};
function hedge(g: Geo, n: number) { // gewölbter Querschnitt mit Beulen
  const pr = [[0.3, 0], [0.33, 0.45], [0.3, 0.86], [0.16, 1], [-0.16, 1], [-0.3, 0.86], [-0.33, 0.45], [-0.3, 0]], at = (i: number, q: number): [number, number, number] => { const j = i === 0 || i === n ? 0 : hash2(i, q) - 0.5; return [(i * P) / n, pr[q][1] * (1 + (q > 0 && q < 7 ? j * 0.1 : 0)), pr[q][0] * (1 + j * 0.3)]; };
  for (let i = 0; i < n; i++) for (let q = 0; q < 7; q++) g.quad(at(i, q), at(i + 1, q), at(i + 1, q + 1), at(i, q + 1), L.hedge, W, [i * 0.45, q * 0.35, (i + 1) * 0.45, (q + 1) * 0.35], q < 2 || q > 5 ? rgb('#c4cdb8') : W);
  for (const [i, s] of [[0, 1], [n, -1]]) { const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => at(i, q)); if (s < 0) for (const [a, b, d, e] of [[0, 1, 6, 7], [1, 2, 5, 6], [2, 3, 4, 5]]) g.quad(c[a], c[e], c[d], c[b], L.hedge, W, [0, 0, 0.5, 0.4]); else for (const [a, b, d, e] of [[0, 1, 6, 7], [1, 2, 5, 6], [2, 3, 4, 5]]) g.quad(c[e], c[a], c[b], c[d], L.hedge, W, [0, 0, 0.5, 0.4]); }
}
/** Laubkarten auf der Hecke, damit der Rand nicht glatt wirkt */
function hedgeLeaves() {
  const r = rng(77), p: number[] = [], n: number[] = [], u: number[] = [], c: number[] = [], ix: number[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  for (let i = 0; i < 64; i++) { const top = i % 4 === 0, s = i % 2 ? 1 : -1, x = ((i * 0.618) % 1) * P, y = top ? 0.99 + r() * 0.05 : 0.1 + r() * 0.85, z = top ? (r() - 0.5) * 0.4 : s * (0.325 + r() * 0.05), S = 0.16 + r() * 0.06, N = top ? [0, 1, z] : [0, 0.35, s], l = Math.hypot(...N), g = top ? 0.3 : 0.13 + y * 0.13, k = p.length / 3; q.setFromEuler(e.set(top ? -1.45 + r() * 0.5 : (r() - 0.5) * 0.45, (s < 0 ? Math.PI : 0) + (r() - 0.5) * 0.45, r() * 6.28));
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * S, b * S, 0).applyQuaternion(q); p.push(x + v.x, Math.max(0.02, y + v.y), z + v.z); n.push(N[0] / l, N[1] / l, N[2] / l); u.push((a + 1) / 2, (b + 1) / 2); c.push(g, g, g); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, a, m] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]] as [string, number[], number][]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); g.setIndex(ix); return g;
}
const far: Record<string, (g: Geo) => void> = {
  metal: (g) => { for (const y of [0.1, 0.86]) for (const s of [1, -1]) g.box([s > 0 ? 0 : P, 0, 0], s > 0 ? 0 : Math.PI, 0, P, y, y + 0.035, -0.012, 0.012, L.plain, W); for (let i = 0; i < 6; i++) g.tube([(i * P) / 6, 0, 0], [(i * P) / 6, 1, 0], 0.013, 0.012, 3, L.plain, W); },
  wood: (g) => g.box([0, 0, 0], 0, 0, P, 0.05, 0.97, -0.012, 0.022, L.wood, rgb('#d5d0c8'), 0.55),
  sockel: (g) => { g.box([0, 0, 0], 0, 0, P, 0, 0.46, -0.11, 0.11, L.concrete, rgb('#dcd5c5'), 1.6); g.box([0, 0, 0], 0, -0.13, 0.13, 0, 1.06, -0.13, 0.13, L.concrete, rgb('#e4dccb'), 1.2); g.box([0, 0, 0], 0, 0, P, 0.92, 0.955, -0.012, 0.012, L.plain, rgb('#2b302d')); for (let i = 1; i < 6; i++) g.tube([(i * P) / 6, 0.45, 0], [(i * P) / 6, 1, 0], 0.013, 0.012, 3, L.plain, rgb('#2b302d')); },
  wall: near.wall, hedge: (g) => hedge(g, 1),
};
const TINTS: Record<string, string[]> = { metal: ['#23302a', '#262829', '#4a4f50', '#e6e4dc', '#2c4436'], wood: ['#a9794c', '#8b6a4c', '#e8e3d6', '#6d5138', '#b48d62'], hedge: ['#ffffff', '#e2efc8', '#d4e2d0'] };
export function fenceKit(mat: THREE.Material): Kit {
  const net = netMaterial(), ng = new THREE.PlaneGeometry(P, 0.95); ng.translate(P / 2, 0.5, 0); { const u = ng.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 22, u.getY(i) * 13); }
  const F: Record<string, Field> = {}; for (const k in near) {
    const g = new Geo(); near[k](g); const lods: Lod[] = [];
    if (k === 'mesh') { const g2 = new Geo(); g2.tube([0, 0, 0], [0, 1.03, 0], 0.028, 0.028, 3, L.plain, rgb('#5a6b5e')); lods.push({ geo: g.build(), mat, max: 30 }, { geo: ng, mat: net, max: 30, cast: false }, { geo: g2.build(), mat, max: 110, cast: false }, { geo: ng, mat: net, max: 110, cast: false }); }
    else { if (k === 'hedge') lods.push({ geo: hedgeLeaves(), mat: Object.assign(leafMat(leafTexture(4), 4).m, { emissiveIntensity: 0.03 }), max: 26, cast: false, tint: true, fine: true }); const f = new Geo(); far[k](f); lods.push({ geo: g.build(), mat, max: 26, tint: true }, { geo: f.build(), mat, max: k === 'hedge' || k === 'wall' ? 220 : 130, cast: false, tint: true }); }
    F[k] = new Field(lods, 1.4, 0.6, 20); F[k].drape = -P;
  }
  return { fields: Object.values(F), place(map, col: Collision, key) {
  const by: Record<string, Item[]> = {}, up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  map.walls.forEach((w: any[]) => { const id = w[2] * 0.01, [k, hc, ...p] = w, h = hc / 100, y = CURB - 0.03, tl = TINTS[k], tint = tl && new THREE.Color(tl[Math.floor(hash2(Math.floor(p[0] / 1500), Math.floor(p[1] / 1500)) * tl.length)]);
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2] / 100, az = p[i - 1] / 100, bx = p[i] / 100, bz = p[i + 1] / 100, l = hyp(bx - ax, bz - az); if (l < 0.1) continue; const a = Math.atan2(-(bz - az), bx - ax), n = Math.max(1, Math.round(l / P)), s = l / n / P; q.setFromAxisAngle(up, a);
      for (let j = 0; j < n; j++) (by[k] ??= []).push({ m: new THREE.Matrix4().compose(new THREE.Vector3(ax + ((bx - ax) * j) / n, y, az + ((bz - az) * j) / n), q, new THREE.Vector3(s, k === 'hedge' ? h * (0.96 + hash2(id, i + j) * 0.09) : h, 1)), c: tint });
      const m = Math.ceil(l / (relief.plane(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)) ? 7 : 1.1)); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m; col.box(ax + (bx - ax) * t, az + (bz - az) * t, l / m / 2, HW[k], a, 0, y + h, k === 'hedge' || k === 'wall' ? 0 : 1); }
    } });
  for (const k in by) F[k].add(key, by[k]); } };
}
/** Offen stehende Gartentore: Pfosten beiderseits, Flügel nach innen geschwenkt */
export function gateKit(mat: THREE.Material): Kit {
  const fields = [0, 1].map((wood) => { const mk = (n: number) => { const g = new Geo(), l = wood ? L.wood : L.plain, c = rgb(wood ? '#9c7450' : '#2b302d'); for (const s of [-1, 1]) { g.box([s, 0, 0], 0, -0.09, 0.09, 0, 1.08, -0.09, 0.09, wood ? L.wood : L.concrete, rgb(wood ? '#7f5d40' : '#d9d2c2'), 1.2); g.box([s, 0, 0], 0, -0.12, 0.12, 1.08, 1.12, -0.12, 0.12, L.concrete, rgb('#c9c2b4')); } for (const y of [0.12, 0.84]) g.box([-0.93, 0, 0], 0, -0.02, 0.02, y, y + 0.05, 0.05, 1.6, l, c, 1, false); for (let i = 0; i < n; i++) { const z = 0.08 + (i * 1.5) / (n - 1); if (wood) g.box([-0.93, 0, 0], 0, 0.02, 0.045, 0.06, 0.95, z - 0.055, z + 0.055, l, c, 1.1, false); else g.tube([-0.93, 0.06, z], [-0.93, 0.98, z], 0.014, 0.012, 4, l, c); } return g.build(); };
    return new Field([{ geo: mk(12), mat, max: 28 }, { geo: mk(5), mat, max: 120, cast: false }], 1.8, 0.6, 20); });
  return { fields, place(map, col: Collision, key) {
  const kinds: { m: THREE.Matrix4; c?: THREE.Color }[][] = [[], []], up = new THREE.Vector3(0, 1, 0);
  for (const [gx, gz, a, hf, hh, wood] of map.gates) { const x = gx / 100, z = gz / 100, w = hf / 100, h = hh / 100, X = Math.cos(a), Z = -Math.sin(a);
    kinds[wood].push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, CURB - 0.02, z), new THREE.Quaternion().setFromAxisAngle(up, a), new THREE.Vector3(w, h, w)) });
    for (const s of [-1, 1]) col.box(x + X * w * s, z + Z * w * s, 0.07, 0.07, a, 0, CURB + h * 1.1); const o = w * 0.93, sx = Math.sin(a), sz = Math.cos(a); col.box(x - X * o + sx * w * 0.8, z - Z * o + sz * w * 0.8, 0.03, w * 0.78, a, 0, CURB + h * 0.95, 1); }
  kinds.forEach((it, wood) => fields[wood].add(key, it)); } };
}
