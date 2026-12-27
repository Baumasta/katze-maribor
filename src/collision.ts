import { hyp } from './util';
// Kollision: Räumliches Raster mit Polygonen (Gebäude), gedrehten Quadern (Autos, Mauern) und Zylindern (Bäume, Masten).
import { bedAt, Pond } from './world/water';
import { relief } from './world/relief';
import type { Limb } from './world/limbs';
import type { Deck } from './world/bridges';
export const CURB = 0.12;
/** f: 0 fest, 1 dünner Zaun (Kamera sieht durch, wird im Lauf übersprungen), 3 Mensch/Rad (Kamera sieht durch) */
/** Sichtbarer Stamm: Radius r0 (in 0,35 m Höhe x1,1; oben x0,8), Höhe h, Neigung je m */
export interface Trunk { /** Bodenhöhe */ y?: number; x: number; z: number; r0: number; h: number; lx: number; lz: number; /** Verjüngung bis oben (sonst 0,3) */ tp?: number; /** großer Baum mit begehbaren Ästen (limbs.ts): Form, Drehung, Größe, Fußhöhe */ big?: { v: number; w: number; sc: number; sy: number; y0: number; l?: Limb[] } }
export const trunkR = (t: Trunk, y: number) => t.r0 * 0.975 * (y < 0.35 ? 1.55 - (0.45 * Math.max(0, y)) / 0.35 : 1.1 - ((t.tp ?? 0.3) * (y - 0.35)) / (t.h - 0.35));
export interface Facet { r: number[]; a: number; b: number; c: number }
export type Shape = { tree?: Trunk; f?: number; o?: string; st?: number; b: number; t: number; x0: number; x1: number; z0: number; z1: number; id: number } & (
  | { k: 'poly'; rings: number[][]; /** Dachflächen: Umriss und Ebene y = a·x + b·z + c; e = Traufhöhe */ roof?: Facet[]; e?: number } | { k: 'box'; x: number; z: number; hx: number; hz: number; c: number; s: number } | { k: 'cyl'; x: number; z: number; r: number });

/** Punkt-in-Polygon für viele große Polygone über Zeilen-Index */
export class PolyIndex {
  rows = new Map<number, Float32Array>();
  constructor(polys: number[][][]) {
    const t = new Map<number, number[]>();
    for (const rings of polys) for (const r of rings) for (let i = 0, n = r.length; i < n; i += 2) { const x0 = r[i], z0 = r[i + 1], x1 = r[(i + 2) % n], z1 = r[(i + 3) % n]; if (z0 === z1) continue; for (let y = Math.floor(Math.min(z0, z1)); y <= Math.floor(Math.max(z0, z1)); y++) { let a = t.get(y); if (!a) t.set(y, (a = [])); a.push(x0, z0, x1, z1); } }
    for (const [k, v] of t) this.rows.set(k, Float32Array.from(v));
  }
  has(x: number, z: number) { const e = this.rows.get(Math.floor(z)); if (!e) return false; let c = false; for (let i = 0; i < e.length; i += 4) { const z0 = e[i + 1], z1 = e[i + 3]; if (z0 > z !== z1 > z && x < ((e[i + 2] - e[i]) * (z - z0)) / (z1 - z0) + e[i]) c = !c; } return c; }
}
/** Bodenarten je Kachel */
export class TileIndex { m = new Map<string, PolyIndex>(); constructor(private size: number) {} set(k: string, polys: number[][][]) { this.m.set(k, new PolyIndex(polys)); } delete(k: string) { this.m.delete(k); } has(x: number, z: number) { return this.m.get(Math.floor(x / this.size) + '_' + Math.floor(z / this.size))?.has(x, z) ?? false; } }
const inRings = (rings: number[][], x: number, z: number) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

export interface Inside { x0: number; x1: number; z0: number; z1: number; floor: (x: number, z: number) => number }
export class Collision {
  cell = 6; grid = new Map<number, Shape[]>(); road: TileIndex; grass: TileIndex; gravel: TileIndex; private n = 0; private stamp = 0;
  /** Kachel, der neue Hindernisse gehören; drop() entfernt sie wieder */
  owner = ''; private own = new Map<string, number[]>();
  constructor(tile: number) { this.road = new TileIndex(tile); this.grass = new TileIndex(tile); this.gravel = new TileIndex(tile); }
  drop(o: string) { for (const k of this.own.get(o) ?? []) { const a = this.grid.get(k); if (!a) continue; const b = a.filter((s) => s.o !== o); b.length ? this.grid.set(k, b) : this.grid.delete(k); } this.own.delete(o); this.road.delete(o); this.grass.delete(o); this.gravel.delete(o); }
  /** Geländehöhe über der Innenstadt (relief.ts) */
  terrain(x: number, z: number) { return this.room && x > 2000 ? this.room.floor(x, z) : relief.h(x, z); }
  /** Innenraum (indoor.ts), liegt weit außerhalb der Karte */ room: Inside | null = null;
  /** während des Kachelaufbaus zählen Höhen ab Gelände; add() und Field heben sie dann an */
  flat = false; /** Grundhöhe des Hauses, das gerade entsteht */ lift: number | null = null;
  /** große Brücken (immer geladen) */
  decks: Deck[] = [];
  /** Fahrbahnhöhe der Brücke an dieser Stelle, sonst null */
  deck(x: number, z: number) { for (const d of this.decks) { const y = d.at(x, z); if (y !== null) return y; } return null; }
  /** tiefe Gewässer (immer geladen) */
  ponds: Pond[] = [];
  /** Uferabstand im Teich, sonst -1 */
  shore(x: number, z: number) { for (const p of this.ponds) { const d = p.shore(x, z); if (d >= 0) return d; } return -1; }
  /** Steht jemand in Höhe y auf der Platte einer Brücke? */
  over(x: number, y: number, z: number) { const d = this.deck(x, z); return d !== null && y > d - 1; }
  /** Uferabstand, wenn in Höhe y wirklich Wasser ist (auf Brücken nicht), sonst -1 */
  wet(x: number, y: number, z: number) { const d = this.shore(x, z); return d >= 0 && this.over(x, y, z) ? -1 : d; }
  /** Boden für jemanden in Höhe y: Brückenplatte oder Grund */
  floor(x: number, y: number, z: number) { return this.over(x, y, z) ? this.support(x, z, y + 0.3) : this.ground(x, z); }
  /** Wasserspiegel-Grundhöhe des Gewässers an dieser Stelle */
  level(x: number, z: number) { for (const p of this.ponds) if (p.shore(x, z) >= 0) return p.y; return 0; }
  ground(x: number, z: number) { if (this.room && x > 2000) return this.room.floor(x, z); for (const p of this.ponds) { const d = p.shore(x, z); if (d >= 0) return bedAt(d, p.deep) + (this.flat ? 0 : p.y); } return (this.flat ? 0 : relief.h(x, z)) + (this.road.has(x, z) ? 0 : CURB); }
  private key(i: number, j: number) { return (i + 1024) * 4096 + j + 1024; }
  private add(s: any) { if (this.flat) { const h = this.lift ?? relief.h((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2); s.b += h; s.t += h; if (s.tree) s.tree.y = h; if (s.roof) { s.e += h; for (const f of s.roof) f.c += h; } } s.id = this.n++; s.o = this.owner; let own = this.own.get(s.o); if (!own) this.own.set(s.o, (own = [])); const c = this.cell; for (let i = Math.floor(s.x0 / c); i <= Math.floor(s.x1 / c); i++) for (let j = Math.floor(s.z0 / c); j <= Math.floor(s.z1 / c); j++) { const k = this.key(i, j); let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); if (a.at(-1)?.o !== s.o) own.push(k); a.push(s); } }
  /** Oberkante an dieser Stelle (Schrägdach) */
  private top(s: Shape, x: number, z: number) { if (s.k !== 'poly' || !s.roof) return s.t; for (const f of s.roof) if (inRings([f.r], x, z)) return f.a * x + f.b * z + f.c; return s.e!; }
  poly(rings: number[][], b: number, t: number, f = 0, roof?: Facet[], e?: number) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const r = rings[0]; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } this.add({ k: 'poly', f, rings, roof, e, b, t, x0, x1, z0, z1 }); }
  /** Quader, a = Drehung um y (lokale z-Achse zeigt nach (sin a, cos a)) */
  box(x: number, z: number, hx: number, hz: number, a: number, b: number, t: number, f = 0) { const c = Math.cos(a), s = Math.sin(a), ex = Math.abs(hx * c) + Math.abs(hz * s), ez = Math.abs(hx * s) + Math.abs(hz * c); this.add({ k: 'box', f, x, z, hx, hz, c, s, b, t, x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez }); }
  cyl(x: number, z: number, r: number, b: number, t: number, tree?: Trunk) { this.add({ k: 'cyl', tree, x, z, r, b, t, x0: x - r, x1: x + r, z0: z - r, z1: z + r }); }
  /** bewegliche Hindernisse (Fahrzeuge, Menschen), je Bild neu */
  dyn: Shape[] = [];
  moving(x: number, z: number, hx: number, hz: number, a: number, b: number, t: number, f = 0) { const r = hyp(hx, hz); this.dyn.push({ k: 'box', f, x, z, hx, hz, c: Math.cos(a), s: Math.sin(a), b, t, id: -1, x0: x - r, x1: x + r, z0: z - r, z1: z + r }); }
  private each(x: number, z: number, r: number, f: (s: Shape) => void) {
    this.stamp++; const c = this.cell; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) { const a = this.grid.get(this.key(i, j)); if (a) for (const s of a) if (x + r >= s.x0 && x - r <= s.x1 && z + r >= s.z0 && z - r <= s.z1 && s.st !== this.stamp) { s.st = this.stamp; f(s); } }
    for (const s of this.dyn) if (x + r >= s.x0 && x - r <= s.x1 && z + r >= s.z0 && z - r <= s.z1) f(s);
  }
  private dist(s: Shape, x: number, z: number, out: [number, number]): number { // Abstand (negativ innen), out = Richtung nach außen
    if (s.k === 'cyl') { const dx = x - s.x, dz = z - s.z, d = hyp(dx, dz) || 1e-6; out[0] = dx / d; out[1] = dz / d; return d - s.r; }
    if (s.k === 'box') {
      const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = Math.abs(lx) - s.hx, qz = Math.abs(lz) - s.hz; let nx = 0, nz = 0, d;
      if (qx > 0 || qz > 0) { const ax = Math.max(qx, 0), az = Math.max(qz, 0); d = hyp(ax, az); nx = (ax / d) * Math.sign(lx); nz = (az / d) * Math.sign(lz); } else if (qx > qz) { d = qx; nx = Math.sign(lx) || 1; } else { d = qz; nz = Math.sign(lz) || 1; }
      out[0] = nx * s.c + nz * s.s; out[1] = -nx * s.s + nz * s.c; return d;
    }
    let best = 1e9, bx = 0, bz = 0; for (const r of s.rings) for (let i = 0, n = r.length; i < n; i += 2) { const ax = r[i], az = r[i + 1], ex = r[(i + 2) % n] - ax, ez = r[(i + 3) % n] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), dx = x - ax - t * ex, dz = z - az - t * ez, d = dx * dx + dz * dz; if (d < best) { best = d; bx = dx; bz = dz; } }
    best = Math.sqrt(best) || 1e-6; const i = inRings(s.rings, x, z) ? -1 : 1; out[0] = (bx / best) * i; out[1] = (bz / best) * i; return best * i;
  }
  private o: [number, number] = [0, 0];
  /** Höchste begehbare Fläche unter (x,z) bis yMax; r verbreitert die Auflage etwas */
  support(x: number, z: number, yMax: number, r = 0.02) { let h = this.ground(x, z); this.each(x, z, r, (s) => { if ((s.k === 'poly' && s.roof ? s.e! : s.t) <= yMax && s.t > h && this.dist(s, x, z, this.o) < r) { const t = this.top(s, x, z); if (t <= yMax && t > h) h = t; } }); return h; }
  /** Unterkante des nächsten Hindernisses über der Höhe y (Podest, Tischplatte), sonst unendlich */
  above(x: number, z: number, y: number, r = 0.1) { let h = Infinity; this.each(x, z, r, (s) => { if (s.b >= y && s.b < h && this.dist(s, x, z, this.o) < r) h = s.b; }); return h; }
  /** Schiebt einen Kreis aus allen Hindernissen, die höher als y+step sind; foot = zusätzlicher Abstand zu Hausmauern (Sockel stehen 5 cm vor) */
  push(p: { x: number; z: number }, r0: number, y: number, step: number, height = 0.28, foot = 0) {
    let hit = false; for (let it = 0; it < 3; it++) { let any = false; this.each(p.x, p.z, r0 + foot, (s) => { if (s.t <= y + step || s.b >= y + height) return; const r = foot && s.k === 'poly' && s.t - s.b > 2.5 ? r0 + foot : r0, d = this.dist(s, p.x, p.z, this.o); if (d < r - 1e-4 && (s.k !== 'poly' || !s.roof || this.top(s, p.x, p.z) > y + step)) { p.x += this.o[0] * (r - d); p.z += this.o[1] * (r - d); any = hit = true; } }); if (!any) break; } return hit;
  }
  /** nächster kletterbarer Stamm, dessen Rinde höchstens m entfernt ist */
  trunk(x: number, z: number, m: number): Trunk | null { let b = m, r: Trunk | null = null; this.each(x, z, m, (s) => { if (s.tree && s.tree.r0 > 0.22 && s.k === 'cyl') { const d = hyp(x - s.x, z - s.z) - s.r; if (d < b) { b = d; r = s.tree; } } }); return r; }
  /** große Bäume mit begehbaren Ästen im Umkreis */
  trees(x: number, z: number, m: number): Trunk[] { const o: Trunk[] = []; this.each(x, z, m, (s) => { if (s.tree?.big && hyp(x - s.tree.x, z - s.tree.z) < m) o.push(s.tree); }); return o; }
  /** Ist eine Kugel in einem Hindernis? (Kamera) */
  /** Abstand der Kamera zu Hausmauern: Sockel und Gesimse stehen vor der gerechneten Wand. Liefert die Verschiebung nach außen */
  berth(x: number, y: number, z: number, m: number): [number, number] { let u = 0, w = 0; this.each(x, z, m, (s) => { if (s.k !== 'poly' || s.f || s.t - s.b < 2.5 || y < s.b || y > (s.roof ? s.e! : s.t)) return; const d = this.dist(s, x + u, z + w, this.o); if (d < m) { u += this.o[0] * (m - d); w += this.o[1] * (m - d); } }); return [u, w]; }
  solid(x: number, y: number, z: number, r: number) { if (y - r < this.ground(x, z)) return true; let h = false; this.each(x, z, r, (s) => { if (!h && !s.f && y + r > s.b && y - r < s.t && this.dist(s, x, z, this.o) < r && y - r < this.top(s, x, z)) h = true; }); return h; }
  /** Liegt die Kante h an dieser Stelle auf einem dünnen Zaun? */
  thin(x: number, z: number, h: number) { let q = false; this.each(x, z, 0.03, (s) => { if (s.f === 1 && Math.abs(s.t - h) < 0.01 && this.dist(s, x, z, this.o) < 0.03) q = true; }); return q; }
  /** Oberkante eines Zauns oder Geländers an dieser Stelle zwischen lo und hi, sonst null */
  rail(x: number, z: number, lo: number, hi: number) { let h: number | null = null; this.each(x, z, 0.03, (s) => { if (s.f === 1 && s.t >= lo && s.t <= hi && (h === null || s.t > h) && this.dist(s, x, z, this.o) < 0.03) h = s.t; }); return h as number | null; }
  /** Oberste Kante vor der Katze zwischen lo und hi (für Sprungziele), sonst null (Höhen unter der Prešernova sind negativ!) */
  ledge(x: number, z: number, lo: number, hi: number) { const NO = -Infinity; let h = NO; this.each(x, z, 0.03, (s) => { const t = this.top(s, x, z); if (t > lo && t <= hi && t > h && this.dist(s, x, z, this.o) < 0.0) h = t; }); if (h > NO) this.each(x, z, 0.03, (s) => { if (this.top(s, x, z) > h + 0.05 && s.b < h + 0.3 && this.dist(s, x, z, this.o) < 0.03) h = NO; }); return h > NO ? h : null; }
}
