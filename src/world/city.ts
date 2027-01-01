import { hyp } from '../util';
import { loadPhotos, photoGrain, photo } from './photo';
import './env';
import { lamps } from './props';
import * as THREE from 'three';
import base from '../data/base.json';
import { buildTextures, kin, sinkMaterial, soilMaterial, worldMaterial } from './textures';
import { Geo, Void, release } from './geo';
import { FADE, Shade } from './shade';
import { buildGround, buildMarks } from './ground';
import { OPEN, buildBuildings, seats } from './buildings';
import { treeKit } from './trees';
import { carKit } from './cars';
import { propKit } from './props';
import { buildYard } from './school';
import { bitKit, buildShops } from './details';
import { StreetSigns } from './streets';
import { fenceKit, gateKit } from './fences';
import { buildPark, plantKit, jetMat } from './park';
import { buildHills, buildSky } from './sky';
import { Grass } from './grass';
import { device } from '../device';
import { relief } from './relief';
import { buildDecks } from './bridges';
import { Far } from './far';
import { buildLandmarks } from './landmarks';
import { buildPonds, Spray, waterMat } from './water';
import { Collision, PolyIndex } from '../collision';
import { Field, Kit } from './field';

/** Jede Kachel ist eine eigene Datei und wird erst geholt, wenn die Katze in ihre Nähe kommt */
const files = import.meta.glob('../data/tiles/*.json') as Record<string, () => Promise<{ default: any }>>;
const LISTS = ['buildings', 'trees', 'cars', 'props', 'walls', 'gates', 'plants', 'bridges', 'stairs', 'pitches', 'pav', 'fountains', 'jets', 'dash', 'shops', 'bits'];
const NEAR = [250, 310, 360, 420], SLACK = 90, SHOW = [30, 45, 50, 70]; // m je Grafikstufe: laden; erst SLACK weiter weg wieder freigeben
/** Feinnetz in 16 Felder ordnen (Nachbarn hintereinander), damit je Bild nur der Abschnitt gezeichnet wird, der im Blickfeld und nicht schon in der Wand versunken ist; kostet keinen Aufruf mehr */
const HIL = [0, 1, 5, 4, 8, 12, 13, 9, 10, 14, 15, 11, 7, 6, 2, 3], RANK = HIL.map((_, i) => HIL.indexOf(i)), fru = new THREE.Frustum(), pm = new THREE.Matrix4(), eye = new THREE.Vector3();
function* sorted(m: THREE.Mesh, show: { value: number }): Generator<undefined, void> {
  const g = m.geometry, P = g.attributes.position.array, ix = g.index!.array as Uint16Array, n = ix.length / 3, b = g.boundingBox!, sx = 4 / (b.max.x - b.min.x + 0.01), sz = 4 / (b.max.z - b.min.z + 0.01), cell = new Uint8Array(n), num = new Array(17).fill(0) as number[], box = HIL.map(() => new THREE.Box3());
  for (let i = 0; i < n; ) { const e = Math.min(n, i + 12000); for (; i < e; i++) { const a = ix[i * 3] * 3, c = RANK[Math.floor((P[a] - b.min.x) * sx) + 4 * Math.floor((P[a + 2] - b.min.z) * sz)]; cell[i] = c; num[c + 1]++; const B = box[c]; for (let k = 0; k < 3; k++) { const q = ix[i * 3 + k] * 3, x = P[q], y = P[q + 1], z = P[q + 2]; if (x < B.min.x) B.min.x = x; if (x > B.max.x) B.max.x = x; if (y < B.min.y) B.min.y = y; if (y > B.max.y) B.max.y = y; if (z < B.min.z) B.min.z = z; if (z > B.max.z) B.max.z = z; } } yield; }
  for (let k = 0; k < 16; k++) num[k + 1] += num[k]; const at = num.slice(), out = new (ix.constructor as Uint16ArrayConstructor)(ix.length); for (let i = 0; i < n; ) { const e = Math.min(n, i + 30000); for (; i < e; i++) { const o = at[cell[i]]++ * 3; out[o] = ix[i * 3]; out[o + 1] = ix[i * 3 + 1]; out[o + 2] = ix[i * 3 + 2]; } yield; } ix.set(out);
  m.onBeforeRender = (_r, _s, cam) => { fru.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); eye.setFromMatrixPosition(cam.matrixWorld); let lo = -1, hi = 0; for (let k = 0; k < 16; k++) if (num[k + 1] > num[k] && box[k].distanceToPoint(eye) < show.value && fru.intersectsBox(box[k])) { if (lo < 0) lo = num[k]; hi = num[k + 1]; } g.setDrawRange(Math.max(lo, 0) * 3, lo < 0 ? 0 : (hi - lo) * 3); };
}
interface Tile { key: string; i: number; j: number; load: () => Promise<any>; state: 0 | 1 | 2 | 3; job?: Promise<void>; data?: any; gen?: Generator; objs: THREE.Object3D[]; /** Feinnetz: 0 keines, 1 bestellt, 2 fertig */ fineAt?: number; src?: any; /** Läden, für Feinteile der Häuser in Nachbarkacheln */ shops?: number[][]; fine?: THREE.Object3D; /** Kontaktschatten */ foot?: THREE.Object3D; /** für Spielereien: Tische, Marktstände [x, z, Winkel], geparkte Autos */ near?: { tables: number[][]; stalls: number[][]; cars: number[][]; trees: number[][] } }

/** Stadt aus Kacheln: Laden im Hintergrund, Aufbau in kleinen Häppchen je Bild, Freigabe in der Ferne */
export class City {
  group = new THREE.Group(); col = new Collision(base.tile); fields: Field[] = []; sky = buildSky(); hills = buildHills(); grass: Grass; park: PolyIndex; streets: { name: string; p: number[] }[]; base: any = base;
  far = new Far(base); spray = new Spray(); tiles: Tile[] = []; private kits: Kit[]; mat: THREE.Material; private mark: THREE.Material; private keep = false; private wait = 0; /** Bauschritt, für scripts/ruckler.js */ st = ''; private rails: THREE.Object3D[] = []; private marks: THREE.Object3D[] = [];
  /** Textur sofort auf die Grafikkarte bringen (setzt main.ts) */ up: (t: THREE.Texture) => void = () => {};
  private tex!: THREE.DataArrayTexture; private aniso = 1; private since = 0;
  /** Shader übersetzen, ohne das Bild anzuhalten (setzt main.ts) */ compile: ((o: THREE.Object3D) => Promise<unknown>) | null = null; private pre = -1;
  /** Stufenwechsel im Spiel: die neuen Shader entstehen im Hintergrund an Kopien, erst dann schalten die Materialien um (sonst steht das Bild) */
  private async swap(d: number, on: boolean) {
    this.pre = d; const M = [this.mat, this.soil, this.bed, this.mark, this.fineMat, this.markFine].flatMap((m) => [m, ...kin(m)]), tmp: THREE.Material[] = [];
    if (on && this.compile) { const G = new THREE.Group(), C = new Map<THREE.Material, THREE.Material>(), seen = new Set<string>(); for (const m of M) { const k = m.clone(); k.defines = { ...m.defines, DETAIL: d }; k.onBeforeCompile = m.onBeforeCompile; C.set(m, k); tmp.push(k); }
      this.group.parent!.traverse((o) => { const e = o as THREE.InstancedMesh, k = C.get(e.material as THREE.Material); if (!k || !e.geometry) return; const id = k.id + (e.isInstancedMesh ? 'i' : '') + (e.instanceColor ? 'c' : ''); if (seen.has(id)) return; seen.add(id); const t = e.isInstancedMesh ? new THREE.InstancedMesh(e.geometry, k, 1) : new THREE.Mesh(e.geometry, k); if (e.instanceColor) (t as THREE.InstancedMesh).instanceColor = e.instanceColor; t.receiveShadow = true; G.add(t); });
      try { await Promise.race([this.compile(G), new Promise((r) => setTimeout(r, 8000))]); } catch { /* dann eben mit kurzem Halt */ } if (this.pre !== d) { for (const m of tmp) m.dispose(); return; } }
    for (const m of M) { m.defines!.DETAIL = d; m.needsUpdate = true; } this.pre = -1; if (tmp.length) setTimeout(() => { for (const m of tmp) m.dispose(); }, 4000);
  }
  /** Oberflächen je Grafikstufe: Niedrig bleibt beim gezeichneten Material; sonst Fotos nach dem Start nachladen und einblenden */
  look(q: number, on: boolean) {
    FADE.value = [16, 32, 52, 75][q]; const d = q; this.show.value = SHOW[q]; this.showB.value = [35, 70, 100, 130][q]; if (this.mat.defines!.DETAIL !== d && this.pre !== d) void this.swap(d, on); if (!q && on) { this.since ||= performance.now(); if (performance.now() - this.since > 1500) void photoGrain(this.tex, this.aniso, this.up); } if (photo.korn && photo.uKo.value < 1) photo.uKo.value = Math.min(1, photo.uKo.value + 0.03); if (!q) return;
    if (on && !this.since) this.since = performance.now(); if (this.since && performance.now() - this.since > 1500) { const big = q > 1 && device.big; void loadPhotos(this.tex, big ? 1024 : 512, this.aniso, this.up); } if (photo.ready && photo.uPh.value < 1) photo.uPh.value = Math.min(1, photo.uPh.value + 0.03);
  }
  /** Grafikkontext war weg: gezeichnete Oberflächen neu rechnen (nach dem Laden der Fotos freigegeben), Kacheln neu bauen */
  plates = new StreetSigns();
  async revive(x: number, z: number) { this.plates.reset(); this.fgen = undefined; for (const t of this.tiles) { if (t.state === 3 || t.gen) this.drop(t); } if (!(this.tex.image.data as unknown as Uint8Array | null)?.length) { const n = buildTextures(this.aniso); (this.tex.image as any).data = n.image.data; this.tex.needsUpdate = true; } this.since = 0; await this.ready(x, z, 90); }
  constructor(aniso: number) {
    const mat = (this.mat = worldMaterial((this.tex = buildTextures((this.aniso = aniso))))), mm = (this.mark = soilMaterial(mat)); this.soil = soilMaterial(mat); this.bed = soilMaterial(mat); this.bed.defines!.NOSNOW = ''; /* Teichgrund: unter Wasser liegt kein Schnee */ mm.polygonOffset = true; mm.polygonOffsetFactor = -2; mm.polygonOffsetUnits = -4; this.fineMat = sinkMaterial(mat, this.show); this.markFine = sinkMaterial(mat, this.showB); { const g = new Geo(); g.box([0, -99, 0], 0, -0.1, 0.1, 0, 0.1, -0.1, 0.1, 0, [1, 1, 1]); const o = new THREE.Mesh(g.build(), this.fineMat); o.visible = false; this.group.add(o); for (const m of [jetMat(), waterMat(), this.soil]) { const e = m === jetMat() ? new THREE.Points(new THREE.BufferGeometry().setAttribute('position', o.geometry.attributes.position).setAttribute('k', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 4), 4)), m) : new THREE.Mesh(o.geometry, m); e.visible = false; e.receiveShadow = m === this.soil; this.group.add(e); } /* damit warm() den Shader kennt, auch wenn gerade kein Feinnetz da ist */ }
    this.park = new PolyIndex(base.park.map((p) => p.map((r) => r.map((v) => v / 100)))); this.streets = base.streets.map((s: any[]) => ({ name: s[0], p: s.slice(1) }));
    this.kits = [treeKit(mat), carKit(mat), propKit(mat), bitKit(mat, mm), fenceKit(mat), gateKit(mat), plantKit(mat)]; this.fields = this.kits.flatMap((k) => k.fields); for (const f of this.fields) this.group.add(...f.meshes);
    this.grass = new Grass(this.col, this.park); this.group.add(this.plates.mesh, this.sky, this.hills, this.grass.mesh, this.grass.flowers);
    const decks = buildDecks(base.decks, base.rails, this.col, mat); this.rails = decks.filter((o) => o.userData.deck);
    const lm = buildLandmarks(base.lands as any, this.col, mat); this.marks = lm.filter((o) => o.userData.near); for (const o of this.marks) (o as THREE.Mesh).material = this.markFine; this.group.add(...buildPonds(base.ponds, base.pondY, base.box, this.col, this.bed), this.spray.points, ...decks, ...lm, this.far.group);
    for (const [f, load] of Object.entries(files)) { const key = f.match(/([-\d]+_[-\d]+)\.json/)![1], [i, j] = key.split('_').map(Number); this.tiles.push({ key, i, j, load, state: 0, objs: [] }); }
  }
  private *mesh(g: Geo, mat: THREE.Material, cast: boolean, to: THREE.Object3D[]) { if (!g.i.length) return; const o = new THREE.Mesh(yield* g.steps(), mat); release(o.geometry); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; to.push(o); }
  /** Kachel an dieser Stelle fertig aufgebaut? */
  ringAt(x: number, z: number) { const i = Math.floor(x / base.tile), j = Math.floor(z / base.tile); return this.tiles.some((t) => t.i === i && t.j === j && t.state === 3); }
  private dist(t: Tile, x: number, z: number) { const s = base.tile, dx = Math.max(t.i * s - x, 0, x - (t.i + 1) * s), dz = Math.max(t.j * s - z, 0, z - (t.j + 1) * s); return hyp(dx, dz); }
  private *build(t: Tile): Generator {
    const m = t.data, col = this.col, gg = new Geo(true), sg = new Geo(true), mg = new Geo(true), dg = new Void(); for (const g of [gg, sg, mg, dg]) g.H = relief; m.ground ??= {}; for (const k of LISTS) m[k] ??= [];
    /* st = laufender Bauschritt, nur für scripts/ruckler.js */ this.st = 'Boden'; const cg = new Geo(true); cg.H = gg.H; yield* buildGround(m, col, gg, cg, dg, t.key, base.tile, t.i, t.j); this.st = 'Bodennetz'; yield* this.mesh(gg, this.soil, false, t.objs); yield* this.mesh(cg, waterMat(), false, t.objs); yield; this.st = 'Striche'; buildMarks(m, mg); if (t.key === '-1_-1') buildYard(sg, dg, mg, col, m.trees); yield* this.mesh(mg, this.mark, false, t.objs); yield;
    this.st = 'Haus'; const sh = new Shade(); seats.length = 0; t.shops = m.shops; yield* buildBuildings(m.buildings, col, sg, dg, m.shops, sh); for (const [x, z, , s] of m.trees) sh.spot(x / 100, z / 100, 0.75 + (s > 3 ? s / 100 : s) * 0.6, 0.85); yield; if (sh.i.length) t.objs.push((t.foot = sh.build())); this.st = 'Geschäfte'; buildShops(m.shops, sg, dg, seats); yield; this.st = 'Park'; t.objs.push(...buildPark(m, col, sg)); yield; this.st = 'Hausnetz'; yield* this.mesh(sg, this.mat, true, t.objs); yield;
    for (const [i, k] of this.kits.entries()) { this.st = 'Ausstattung ' + i; k.place(m, col, t.key); yield; }
    for (const o of t.objs) { this.group.add(o); yield 'bild'; } // je Bild ein Netz auf die Grafikkarte
  }
  /** Feinteile (Randsteine, Fallrohre, Gesimse …) nur rund um die Katze: zweiter Baugang ohne Kollision und Grobnetz, in der Ferne wieder frei */
  private *detail(t: Tile): Generator {
    const m = t.src, no: any = new Proxy(function () {}, { get: () => no, set: () => true, apply: () => undefined }), v = new Void(), dg = new Geo(true); v.H = dg.H = relief; dg.lite = this.level === 0; for (const k of LISTS) m[k] ??= []; m.ground ??= {};
    this.st = 'Feinboden'; yield* buildGround(m, no, v, v, dg, t.key, base.tile, t.i, t.j); this.st = 'Feinhaus'; if (t.key === '-1_-1') buildYard(v, dg, v, no, m.trees); yield; seats.length = 0; yield* buildBuildings(m.buildings, no, v, dg, this.tiles.flatMap((o) => (o.shops && Math.abs(o.i - t.i) < 2 && Math.abs(o.j - t.j) < 2 ? o.shops : []))); buildShops(m.shops, v, dg, seats); yield; this.st = 'Feinnetz'; const o: THREE.Object3D[] = []; yield* this.mesh(dg, this.fineMat, false, o); const neu = o[0], alt = t.fine; if (neu) { yield* sorted(neu as THREE.Mesh, this.show); neu.visible = !!alt?.visible; this.group.add(neu); } if (alt) { this.group.remove(alt); (alt as THREE.Mesh).geometry.dispose(); } t.fine = neu;
  }
  private strip(t: Tile) { if (t.fine) { this.group.remove(t.fine); (t.fine as THREE.Mesh).geometry.dispose(); } t.fine = undefined; t.fineAt = 0; t.src = undefined; if (this.fgen?.t === t) this.fgen = undefined; }
  private fgen?: { t: Tile; g: Generator }; private fq = 2;
  private polish(until: number) { const f = this.fgen!; while (performance.now() < until) if (f.g.next().done) { f.t.fineAt = 2; f.t.src = undefined; this.fgen = undefined; return; } }
  private source(t: Tile) { t.fineAt = 1; return t.load().then((d) => { if (t.fineAt === 1 && t.state === 3) t.src = structuredClone(d.default); }, () => { t.fineAt = 0; this.miss(false); }); }
  private done(t: Tile) { t.state = 3; t.gen = undefined; { const f = (a: any[], re: RegExp) => a.filter((p) => re.test(p[0])).map((p) => [p[1] / 100, p[2] / 100, p[3]]), P = [...t.data.props, ...t.data.bits]; t.near = { tables: f(P, /^cafe/), stalls: f(P, /^stall/), cars: t.data.cars.map((c: number[]) => [c[0] / 100, c[1] / 100, c[2]]), trees: t.data.trees }; } if (!this.keep) t.data = undefined; this.grass.refresh(); }
  private run(t: Tile, until: number) { this.col.owner = t.key; this.col.flat = true; try { this.work(t, until); } finally { this.col.flat = false; } }
  private work(t: Tile, until: number) { t.gen ??= this.build(t); while (performance.now() < until) { const r = t.gen.next(); if (r.done) { this.done(t); return; } if (r.value === 'bild' && until < Infinity) return; } }
  /** Kein Netz: nach einem Fehlversuch warten (1, 2, 4 … 15 s), sonst fragt jedes Bild neu an */
  private fails = 0; private rest = 0; offline: () => void = () => {};
  /** Netz ist wieder da: sofort weiterladen */ retry() { this.fails = this.rest = 0; }
  private miss(ok: boolean) { const n = performance.now(); if (ok) { this.fails = this.rest = 0; return; } if (n < this.rest) return; if (++this.fails === 1) this.offline(); this.rest = n + Math.min(15, 2 ** (this.fails - 1)) * 1000; }
  private fetch(t: Tile) { t.state = 1; this.wait++; return (t.job = t.load().then((d) => { t.data = structuredClone(d.default); t.state = 2; this.miss(true); }, () => { t.state = 0; this.miss(false); }).finally(() => { this.wait--; })); }
  private drop(t: Tile) { for (const o of t.objs) { this.group.remove(o); (o as THREE.Mesh).geometry?.dispose(); } t.objs = []; OPEN.delete(t.key); this.strip(t); t.foot = undefined; for (const f of this.fields) f.remove(t.key); this.col.drop(t.key); lamps.delete(t.key); t.state = 0; t.data = t.near = undefined; }
  /** je Bild: nächste Kachel holen und höchstens ms Millisekunden weiterbauen */
  /** Grafikstufe: bestimmt den Laderadius */ level = 2; private show = { value: 50 }; private showB = { value: 100 }; private fineMat!: THREE.MeshLambertMaterial; private soil!: THREE.MeshLambertMaterial; private bed!: THREE.MeshLambertMaterial; private markFine!: THREE.MeshLambertMaterial;
  private grade() { if (this.fq !== this.level) { if (!this.fq !== !this.level) { /* Niedrig hat eigene Feinteile: die alten bleiben stehen, bis die neuen fertig sind (sonst fehlen sekundenlang die Randsteine) */ for (const t of this.tiles) { t.fineAt = 0; t.src = undefined; } this.fgen = undefined; } this.fq = this.level; } }
  update(x: number, z: number, ms = 3) { this.plates.update(x, z);
    const near = NEAR[this.level], drop = near + SLACK;
    const now = performance.now(), until = now + ms; this.grade(); let fine: Tile | undefined, fd = 1e9, gap = 1e9, next: Tile | undefined, nd = 1e9, job: Tile | undefined, jd = 1e9;
    for (const t of this.tiles) { const d = this.dist(t, x, z); if (t.fine) t.fine.visible = d < SHOW[this.level]; if (t.state === 3) { if (!t.fineAt && now >= this.rest && d < SHOW[this.level] + 55) void this.source(t); else if ((t.fineAt || t.fine) && d > SHOW[this.level] + 115) this.strip(t); if (t.src && t.fineAt === 1 && this.fgen?.t !== t && d < fd) { fd = d; fine = t; } } if (t.foot) t.foot.visible = d < FADE.value; if (t.state !== 3) gap = Math.min(gap, d); if (t.state === 0 && d < near && d < nd) { nd = d; next = t; } if (t.state === 2 && (t.gen ? -1 : d) < jd) { jd = t.gen ? -1 : d; job = t; } if (t.state === 3 && d > drop && !this.keep) this.drop(t); }
    for (const o of this.marks) { const q = o.userData.near; o.visible = hyp(q.x - x, q.z - z) < q.r + [35, 70, 100, 130][this.level]; }
    for (const o of this.rails) { const d = o.userData.deck, e = Math.max(0, Math.min(d.len, (x - d.d.a[0]) * d.dx + (z - d.d.a[1]) * d.dz)), p = d.pos(e, 0); o.visible = hyp(p[0] - x, p[1] - z) < 160; }
    this.far.hide(x, z, gap); if (next && this.wait < 3 && now >= this.rest) this.fetch(next); if (this.fgen) this.polish(until); else if (job && !(fine && fd < SHOW[this.level] && jd > fd)) this.run(job, until); else if (fine) { this.fgen = { t: fine, g: this.detail(fine) }; this.polish(until); }
  }
  /** alles im Umkreis sofort fertigstellen (Start, Tests) */
  async ready(x: number, z: number, r: number) { this.grade(); await Promise.all(this.tiles.filter((t) => t.state < 2 && this.dist(t, x, z) < r).map((t) => (t.state ? t.job : this.fetch(t)))); if (this.tiles.some((t) => t.state < 2 && this.dist(t, x, z) < r)) this.offline(); for (const t of this.tiles) if (t.state === 2 && this.dist(t, x, z) < r) { this.run(t, Infinity); await new Promise((q) => setTimeout(q)); }
    for (const t of this.tiles) if (t.state === 3 && t.fineAt !== 2 && this.dist(t, x, z) < Math.min(r, SHOW[this.level] + 20)) { while (this.fgen) this.polish(Infinity); await this.source(t); if (t.src && t.fineAt === 1) { this.fgen = { t, g: this.detail(t) }; this.polish(Infinity); await new Promise((q) => setTimeout(q)); } } }
  /** nur für Tests: ganze Karte laden, behalten und zusammengeführt zurückgeben */
  async loadAll() { this.keep = true; const all: any = { streets: base.streets }; for (const k of LISTS) all[k] = []; for (const t of this.tiles) if (t.state === 3) this.drop(t); await this.ready(0, 0, 1e9); for (const t of this.tiles) for (const k of LISTS) all[k].push(...(t.data[k] ?? [])); return all; }
}
