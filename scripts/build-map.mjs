// Wandelt maribor-gross.osm in src/data/base.json und src/data/tiles/*.json (120-m-Kacheln) um.
// Koordinaten: x = Ost, z = Süd (Norden ist -z), Einheit cm (ganzzahlig), Ursprung = Straßenpunkt vor Haus Nr. 24.
import fs from 'node:fs';
import Clip from 'clipper-lib';
globalThis.self = globalThis; globalThis.window = globalThis; // straight-skeleton erwartet eine Browserumgebung
const Sk = (await import('straight-skeleton')).default;
const { SkeletonBuilder } = Sk;
import { ease, facet, relief, sampler, RIVER, ZERO } from './relief.mjs';
const T0 = Date.now(), clock = (n) => console.log(((Date.now() - T0) / 1000).toFixed(1) + ' s', n);

const LAT0 = 46.56362, LON0 = 15.65162;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 111132;
const X0 = -1002, X1 = 370, Z0 = -1092, Z1 = 1008; // Meter, dargestellter Bereich
const HOUSE = [13.8, -18];
const xml = fs.readFileSync('maribor-gross.osm', 'utf8');

// ---------- Parser ----------
const attr = (s) => { const o = {}; for (const m of s.matchAll(/([\w:]+)="([^"]*)"/g)) o[m[1]] = m[2]; return o; };
const nodes = new Map(), ways = new Map(), rels = [];
for (const m of xml.matchAll(/<(node|way|relation)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g)) {
  const a = attr(m[2]), body = m[4] || '', tags = {};
  for (const t of body.matchAll(/<tag ([^>]*)\/>/g)) { const q = attr(t[1]); tags[q.k] = q.v; }
  if (m[1] === 'node') nodes.set(a.id, { id: a.id, x: (a.lon - LON0) * KX, z: -(a.lat - LAT0) * KY, tags });
  else if (m[1] === 'way') ways.set(a.id, { id: a.id, tags, nd: [...body.matchAll(/<nd ref="(\d+)"/g)].map((r) => r[1]) });
  else rels.push({ id: a.id, tags, members: [...body.matchAll(/<member ([^>]*)\/>/g)].map((r) => attr(r[1])) });
}
const pts = (w) => w.nd.map((i) => nodes.get(i)).filter(Boolean).map((n) => [n.x, n.z]);
const hyp = Math.hypot;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

// ---------- Polygon-Helfer (Clipper, Skala 1000) ----------
const S = 1000, toC = (r) => r.map(([x, z]) => ({ X: Math.round(x * S), Y: Math.round(z * S) }));
const { ctUnion, ctDifference, ctIntersection } = Clip.ClipType, NZ = Clip.PolyFillType.pftNonZero;
function bool(op, a, b = []) {
  const c = new Clip.Clipper(); c.AddPaths(a, Clip.PolyType.ptSubject, true); if (b.length) c.AddPaths(b, Clip.PolyType.ptClip, true);
  const out = new Clip.Paths(); c.Execute(op, out, NZ, NZ); return out;
}
function tree(a) {
  const c = new Clip.Clipper(); c.AddPaths(a, Clip.PolyType.ptSubject, true);
  const t = new Clip.PolyTree(); c.Execute(ctUnion, t, NZ, NZ); return Clip.JS.PolyTreeToExPolygons(t);
}
const orient = (r) => { const p = toC(r); if (!Clip.Clipper.Orientation(p)) p.reverse(); return p; };
function buf(line, half, end = 'round') {
  const co = new Clip.ClipperOffset(2, 60); co.AddPath(toC(line), Clip.JoinType.jtRound, end === 'round' ? Clip.EndType.etOpenRound : Clip.EndType.etOpenButt);
  const o = new Clip.Paths(); co.Execute(o, half * S); return o;
}
function grow(paths, d, join = Clip.JoinType.jtMiter) {
  const co = new Clip.ClipperOffset(2.5, 60); co.AddPaths(paths, join, Clip.EndType.etClosedPolygon); const o = new Clip.Paths(); co.Execute(o, d * S); return o;
}
const union = (a) => bool(ctUnion, a), sub = (a, b) => bool(ctDifference, a, b), inter = (a, b) => bool(ctIntersection, a, b);
const clean = (a, minA = 0.15) => Clip.Clipper.CleanPolygons(a, 0.03 * S).filter((p) => p.length > 2 && Math.abs(Clip.Clipper.Area(p)) > minA * S * S);
const cm = (v) => Math.round(v * 100);
const exp = (paths) => tree(clean(paths)).filter((e) => Math.abs(Clip.Clipper.Area(e.outer)) > 0.2 * S * S)
  .map((e) => [e.outer, ...e.holes].map((r) => r.flatMap((p) => [Math.round(p.X / 10), Math.round(p.Y / 10)])));
const rect = (x0, z0, x1, z1) => orient([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const BOX = [rect(X0, Z0, X1, Z1)];
function inPoly(rings, x, z) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  } return c;
}
const fromC = (paths) => paths.map((r) => r.map((p) => [p.X / S, p.Y / S]));
function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hyp(x - a[0] - t * dx, z - a[1] - t * dz); }
/** Nachbarn in Listen, die nur wachsen: 10-m-Raster, liefert alles im Umkreis von mindestens 10 m */
const ixs = new Map(); function nb(arr, x, z, o = 0, c = 1) { let q = ixs.get(arr); if (!q) ixs.set(arr, (q = { n: 0, m: new Map() })); for (; q.n < arr.length; q.n++) { const e = arr[q.n], k = Math.floor(e[o] / 10) * 4096 + Math.floor(e[o + 1] / 10); let a = q.m.get(k); if (!a) q.m.set(k, (a = [])); a.push(e); } const i = Math.floor(x / 10), j = Math.floor(z / 10), out = []; for (let u = i - c; u <= i + c; u++) for (let v = j - c; v <= j + c; v++) { const a = q.m.get(u * 4096 + v); if (a) out.push(...a); } return out; }
/** Abstand zur Linie; ab 40 m genügt die Untergrenze aus dem Umriss */
const lineDist = (x, z, l) => { if (l.length > 3) { const q = (l.bb ??= [Math.min(...l.map((p) => p[0])), Math.max(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[1]))]), e = Math.max(q[0] - x, x - q[1], q[2] - z, z - q[3]); if (e > 40) return e; } let d = 1e9; for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(x, z, l[i - 1], l[i])); return d; };
const shift = (l, o) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / L) * o, p[1] + ((b[0] - a[0]) / L) * o]; }); // +o = rechts in Fahrtrichtung
function along(l, step, start = step / 2) { const out = []; let next = start, s = 0; for (let i = 1; i < l.length; i++) { const dx = l[i][0] - l[i - 1][0], dz = l[i][1] - l[i - 1][1], L = hyp(dx, dz); while (next <= s + L && L > 0) { const t = (next - s) / L; out.push([l[i - 1][0] + dx * t, l[i - 1][1] + dz * t, dx / L, dz / L]); next += step; } s += L; } return out; }

// ---------- Straßen ----------
const layers = { road: [], side: [], cycle: [], pave: [], gravel: [], water: [], pitch: [], flower: [], apron: [], bed: [], walk: [], sand: [], bank: [], sett: [], yard: [] };
const mainRoads = [], serviceRoads = [], slots = [], carPark = [], passages = [], marks = [];
const push = (k, p) => { for (const q of p) layers[k].push(q); };
const paths = [], streams = [], stepsL = [];
// Große Brücken: waagrechte Fahrbahnplatten über dem Gelände. half = halbe Breite, road = halbe Fahrbahn, Rest erhöhter Gehweg
const deckWay = (t, p) => (t.highway || t.railway) && t.bridge === 'yes' && p.length > 1 && hyp(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) > 60;
const DECK = [{ k: 'stari', a: [-432, 727], b: [-437.3, 988], half: 7.4, road: 3.6 }, { k: 'titov', a: [-53.4, 672.6], b: [-80.2, 980], half: 12.6, road: 8.6 }, { k: 'brv', a: [-471.2, 797.5], b: [-473.9, 937], half: 1.9, road: 0 }, { k: 'zelez', a: [286.9, 774], b: [278, 1030], half: 6.4, road: 0 }];
const rails = [], isSett = (t) => /sett|cobble/.test(t.surface || '');
const W = { secondary: 3.3, tertiary: 3.2, residential: 2.9, unclassified: 2.9, living_street: 2.6, busway: 3.3 };
for (const w of ways.values()) {
  const t = w.tags, h = t.highway, p = pts(w); if (t.railway === 'rail') { rails.push(p); if (!deckWay(t, p)) push('gravel', buf(p, 1.7, 'butt')); } if (deckWay(t, p)) continue; if (t.waterway === 'stream' && t.tunnel !== 'culvert') streams.push(p); if (['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'track'].includes(h) && p.length > 1 && !(t.layer < 0)) { paths.push({ p, half: h === 'pedestrian' ? 3 : 1.1 }); if (h === 'steps') stepsL.push(p); }
  if (!h || p.length < 2 || t.area === 'yes') continue;
  if (t.tunnel === 'building_passage') passages.push({ line: p, half: h === 'service' ? 1.7 : 1.3 });
  if (h in W) {
    const lanes = +t.lanes || (t.oneway === 'yes' ? 1 : 2), pres = t.name === 'Prešernova ulica' && h === 'residential';
    let half = Math.max(2.3, (lanes * W[h]) / 2);
    let L = t['parking:left'] || t['parking:both'], R = t['parking:right'] || t['parking:both'];
    if (pres) { half = 2.3; L = 'no'; R = 'lane'; }
    else if (h === 'residential' && lanes === 1 && !L && !R) R = 'lane';
    push('road', buf(p, half)); mainRoads.push({ p, half, name: t.name, h, lanes, oneway: t.oneway === 'yes' });
    push('side', buf(p, half + 3.4));
    for (const [v, s, o] of [[L, -1, t['parking:left:orientation'] || t['parking:both:orientation']], [R, 1, t['parking:right:orientation'] || t['parking:both:orientation']]]) {
      if (!['lane', 'street_side', 'on_kerb'].includes(v)) continue;
      const perp = o === 'perpendicular' || o === 'diagonal', wd = perp ? 4.8 : 2.2, sl = shift(p, s * (half + wd / 2));
      push('road', buf(sl, wd / 2, 'butt')); push('side', buf(shift(p, s * (half + wd)), 3.2));
      for (const [x, z, dx, dz] of along(sl, perp ? 2.7 : 5.7, 5)) slots.push({ x, z, a: perp ? Math.atan2(-dz * s, dx * s) : Math.atan2(dx, dz) + (h && rnd() < 0.06 ? Math.PI : 0), line: p, fill: pres ? 0.72 : 0.66 });
      const e = shift(p, s * half); marks.push({ k: 2, l: e });
    }
    if (lanes >= 2 && !/living/.test(h)) marks.push({ k: 1, l: p });
  } else if (h === 'service') { push('road', buf(p, t.service === 'driveway' ? 1.6 : 2)); serviceRoads.push(p); }
  else if (h === 'cycleway') push('cycle', buf(p, 1.0));
  else if (h === 'pedestrian') push(isSett(t) ? 'sett' : 'pave', buf(p, 3));
  else if (h === 'footway' || h === 'steps') push(/gravel|dirt|ground|compacted|unpaved|earth/.test(t.surface || '') ? 'gravel' : isSett(t) ? 'sett' : t.surface === 'asphalt' && p[0][0] < -125 && p[0][1] < 60 ? 'walk' : 'pave', buf(p, 1.1));
  else if (h === 'path' || h === 'track') push('gravel', buf(p, 1));
}
// Gegenüber Haus 24 gemeinsamer Geh-/Radweg: Gehsteig neben dem roten Radweg
push('pave', buf([[-8.0, 52], [-8.3, -18], [-8.7, -88]], 1.0));
push('side', buf([[9.7, 60], [8.55, 7], [7.7, -20], [6.0, -86]], 1.3)); // Gehsteig vor der Häuserzeile 22-32
push('pave', buf([[8.6, -18.2], [14.4, -18.2]], 0.75, 'butt')); // Zugang Haus Nr. 24
push('pave', [rect(-26, -14, -7.6, 14)]); // Vorplatz IZUM
push('pave', [rect(-21.4, -50.6, -11.2, -19.2), rect(-46, -28.6, -20, -19.2), rect(-26.4, -60, -9.2, -50.6)]); push('bed', [rect(-11.2, -50.6, -9.3, -19.2)]); push('pave', buf([[-36.4, -80], [-36.4, -90]], 1.5, 'butt')); // Schule: Vorplatz, Bodendecker, Zugang Altbau
// ---------- Flächen ----------
const relPolys = (r) => { const o = [], i = []; for (const m of r.members) { const w = ways.get(m.ref); if (w && pts(w).length > 2 && w.nd[0] === w.nd.at(-1)) (m.role === 'inner' ? i : o).push(orient(pts(w))); } return o.length ? sub(union(o), i) : []; };
const greens = [], fountains = [], playgrounds = [], pitches = [], parks = [], forests = [], vineyards = [], meadows = [];
const areaKind = (t) => t.natural === 'water' ? 'water' : t.amenity === 'fountain' ? 'pave' : t.amenity === 'parking' || t.parking === 'street_side' || t.parking === 'surface' ? 'road' : t.landuse === 'flowerbed' ? 'flower' : t.natural === 'shrubbery' ? 'bed' : t.leisure === 'playground' ? null : t.leisure === 'pitch' || t.leisure === 'track' ? (t.leisure === 'track' ? 'cycle' : 'pitch') : t.highway && t.highway !== 'service' ? (isSett(t) ? 'sett' : 'pave') : t.leisure === 'park' || t.landuse === 'grass' || t.landuse === 'meadow' || t.natural === 'grassland' || t.leisure === 'garden' ? 'green' : null;
const addArea = (t, polys) => {
  if (t.amenity === 'fountain') fountains.push(...polys); if (t.leisure === 'playground') playgrounds.push({ poly: polys[0], sand: 1 }); if (t.leisure === 'pitch' || t.leisure === 'track') pitches.push({ polys, track: t.leisure === 'track' });
  if (t.leisure === 'park' || t.leisure === 'garden') parks.push(...polys); if (t.landuse === 'forest') forests.push(...polys); if (t.landuse === 'vineyard') vineyards.push(...polys); if (t.landuse === 'meadow' || t.natural === 'grassland') meadows.push(...polys);
  const k = areaKind(t); if (!k || t.parking === 'underground' || t.layer < 0 || t.location === 'underground') return; if (k === 'green') greens.push(...polys); else push(k, polys); if (k === 'road' && t.parking !== 'street_side') carPark.push(...polys); };
for (const w of ways.values()) { const p = pts(w); if (w.nd[0] !== w.nd.at(-1) || p.length < 4 || w.tags.building || (w.tags.highway && w.tags.area !== 'yes')) continue; addArea(w.tags, [orient(p)]); }
for (const r of rels) if (r.tags.type === 'multipolygon' && !r.tags.building) addArea(r.tags, relPolys(r));

for (const g of playgrounds) { const q = grow([g.poly], 0.6); layers.road = sub(union(layers.road), q); const c = sub(union(carPark), q); carPark.length = 0; carPark.push(...c); } // Spielplatz geht vor Parkplatz
{ // Bäche: Wasser nur dort, wo kein Weg quert; an Querungen Brücken
  const cross = union([...layers.road, ...layers.cycle, ...layers.pave, ...layers.walk, ...layers.gravel]);
  push('bank', sub(union(streams.flatMap((l) => buf(l, 1.05))), cross)); push('water', sub(union(streams.flatMap((l) => buf(l, 0.6))), cross));
}
layers.water = inter(union(layers.water), BOX); const pondR = fromC(layers.water); push('bank', grow(union(layers.water), 0.45, Clip.JoinType.jtRound));
const bridges = [];
for (const l of streams) for (const w of paths) for (let i = 1; i < l.length; i++) for (let j = 1; j < w.p.length; j++) {
  const [a, b, c, d] = [l[i - 1], l[i], w.p[j - 1], w.p[j]], r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], k = r[0] * q[1] - r[1] * q[0]; if (Math.abs(k) < 1e-6) continue;
  const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
  const x = a[0] + r[0] * t, z = a[1] + r[1] * t; if (!bridges.some((v) => hyp(v[0] - x, v[1] - z) < 2.5)) bridges.push([x, z, Math.atan2(q[0], q[1]), w.half]);
}
// Spielplatz, der nur als Punkt eingetragen ist
for (const n of nodes.values()) if (n.tags.leisure === 'playground' && !playgrounds.some((g) => inPoly(fromC([g.poly]), n.x, n.z))) playgrounds.push({ poly: rect(n.x - 6, n.z - 5, n.x + 6, n.z + 5) });
for (const g of playgrounds) push('sand', grow([g.poly], -1.6));

clock('Flächen');
// ---------- Gebäude ----------
const raw = [];
for (const w of ways.values()) if (w.tags.building && !w.tags['building:part'] && w.tags.amenity !== 'shelter' && w.nd[0] === w.nd.at(-1)) raw.push({ id: w.id, t: w.tags, poly: [orient(pts(w))] });
for (const r of rels) if (r.tags.building) raw.push({ id: 'r' + r.id, t: r.tags, poly: relPolys(r) });
const ROW = '146800402', IZUM = '140311566';
const addr = [...nodes.values()].filter((n) => n.tags['addr:housenumber']);
const SOLO = new Set(['226259891', 'r2233620', '505640288', '539479841', '103104221', 'r1460864']); // Wahrzeichen nicht in Häuser teilen
const list = [];
const xf = (y) => 14.7 - (y + 7.2) * 0.0318;
for (const b of raw) {
  if (b.id === ROW) { // Häuserzeile Prešernova 22-32 in Einzelhäuser teilen
    const cuts = [-7.2, 10.6, 25.4, 39, 54, 69, 84.6], cfg = [
      { custom: 'h22', levels: 4, h: 13.2 }, { custom: 'h24', levels: 3, h: 11.6 }, { custom: 'h26', levels: 4, h: 13.0 }, { levels: 4, h: 12.8, style: 1 }, { levels: 3, h: 11.4, style: 0 }, { levels: 4, h: 13.4, style: 0 }];
    for (let i = 0; i < 6; i++) list.push({ id: ROW + i, t: { ...b.t, building: 'yes' }, poly: inter(b.poly, [orient([[0, -cuts[i]], [45, -cuts[i] - 1.4], [45, -cuts[i + 1] - 1.4], [0, -cuts[i + 1]]])]), ...cfg[i] });
    passages.push({ line: [[8, -29.2], [30, -29.9]], half: 1.6 }); push('road', buf([[5, -29.1], [31, -29.9]], 1.5, 'butt')); serviceRoads.push([[2, -29], [31, -29.9]]);
    continue;
  }
  if (b.id === IZUM) { b.custom = 'izum'; b.levels = 4; b.h = 15; b.style = 2; list.push(b); continue; }
  if (b.id === '140311571') { b.custom = 'neu19'; b.levels = 3; b.h = 10.5; b.style = 2; list.push(b); continue; } if (b.id === '140311569') { b.custom = 'alt6'; b.levels = 3; b.h = 15.2; b.style = 0; list.push(b); continue; } // Schule: Fassaden in school.ts
  // sonstige lange Zeilen an den Hausnummern trennen
  const cp = fromC(b.poly)[0]; if (!cp) continue;
  const inside = []; for (const n of addr) if (inPoly([cp], n.x, n.z) && !inside.some((q) => hyp(q.x - n.x, q.z - n.z) < 7)) inside.push(n);
  let best = [0, 1, 0]; for (let i = 0; i < cp.length; i++) { const q = cp[(i + 1) % cp.length], L = hyp(q[0] - cp[i][0], q[1] - cp[i][1]); if (L > best[2]) best = [(q[0] - cp[i][0]) / L, (q[1] - cp[i][1]) / L, L]; }
  if (!SOLO.has(b.id) && inside.length >= 2 && inside.length <= 9 && best[2] > 24 && b.poly.length === 1 && !/school|univers/.test(b.t.building)) {
    const s = inside.map((n) => n.x * best[0] + n.z * best[1]).sort((a, c) => a - c), c = [-1e4, ...s.slice(1).map((v, i) => (v + s[i]) / 2), 1e4].filter((v, i, a) => !i || v - a[i - 1] > 8);
    if (c.at(-1) < 1e4) c.push(1e4);
    for (let i = 0; i + 1 < c.length; i++) { const q = (u, v) => [best[0] * u - best[1] * v, best[1] * u + best[0] * v]; const cut = inter(b.poly, [orient([q(c[i], -2e3), q(c[i + 1], -2e3), q(c[i + 1], 2e3), q(c[i], 2e3)])]); cut.forEach((pp, j) => list.push({ id: b.id + '_' + i + j, t: b.t, poly: [pp] })); }
  } else list.push(b);
}
const passPoly = union(passages.flatMap((p) => buf(p.line, p.half, 'butt')));
await SkeletonBuilder.init();
const buildings = [];
let nSk = 0, nFlat = 0;
const DK = ['yes', 'apartments', 'residential'];
function emit(b, poly, minH, top, extra = {}) {
  for (const e of tree(clean(poly, 1.5))) {
    const rings = [e.outer, ...e.holes].map((r) => { const q = Clip.Clipper.CleanPolygon(r, 0.05 * S); return q.map((p) => [p.X / S, p.Y / S]); }).filter((r) => r.length > 2);
    const area = Math.abs(Clip.Clipper.Area(e.outer)) / S / S; if (!rings.length || area < 1.5) continue;
    const c = rings[0].reduce((a, p) => [a[0] + p[0] / rings[0].length, a[1] + p[1] / rings[0].length], [0, 0]);
    if (c[0] < X0 || c[0] > X1 || c[1] < Z0 || c[1] > Z1) continue;
    buildings.push({ b, rings, area, c, minH, ...extra });
  }
}
for (const b of list) {
  const t = b.t, area = b.poly.reduce((a, p) => a + Clip.Clipper.Area(p), 0) / S / S; b.area = Math.abs(area);
  const k = t.building, r = hash(b.id), c = fromC(b.poly)[0]?.[0] || [0, 0], old = c[1] > 60;
  let lv = b.levels || +t['building:levels'] || 0, small = /garage|kiosk|shed/.test(k) || (!lv && b.area < 45);
  const tag = parseFloat(t.height);
  if (!lv) lv = tag ? Math.max(1, Math.round((tag - 3) / 3.4)) : small ? 1 : k === 'house' ? 2 : /school|univers|public|office/.test(k) ? 3 : b.area < 110 ? 2 : b.area < 260 ? 2 + (r > 0.4) : 3 + (r > 0.45) + (old && r > 0.75);
  b.style = b.style ?? (b.custom ? 1 : small ? 3 : /office|commercial|retail|transport|public/.test(k) || (lv >= 6) ? 2 : k === 'apartments' && r < 0.6 ? 1 : k === 'house' && r < 0.6 ? 1 : 0);
  const fh = b.style === 0 ? 3.7 : b.style === 3 ? 2.6 : 3.05, shape = t['roof:shape'];
  b.flat = shape ? shape === 'flat' || shape === 'skillion' : b.custom === 'izum' || b.custom === 'neu19' || small || (b.style === 2 && (r > 0.3 || lv >= 6)) || b.area > 1800;
  let wall = b.h || (tag ? (b.flat ? tag : Math.max(tag * 0.78, tag - 4.5)) : lv * fh + (small ? 0 : 0.7));
  if (tag && small) wall = tag;
  if (b.id === 'r2233620') { wall = 13.5; lv = 3; b.style = 0; b.flat = false; b.t = { ...t, 'building:colour': '#e6d9b8' }; } if (b.id === '226259891') { wall = 12.5; lv = 3; b.style = 0; b.flat = false; b.t = { ...t, 'building:colour': '#ece2c8' }; } if (b.id === '505640288' || b.id === '539479841') { wall = 7.4; lv = 2; b.style = 0; b.flat = false; b.t = { ...t, 'building:colour': '#efe6d0' }; }
  b.lv = small ? 1 : Math.max(1, lv); b.wall = Math.max(wall, 2.2); b.small = small; b.r = r;
  const cut = inter(b.poly, passPoly);
  if (b.custom === 'izum') {
    const over = [rect(-22.6, -10, 0, 10)], body = sub(b.poly, over), part = inter(b.poly, over);
    emit(b, body, 0, b.wall); emit(b, inter(part, [rect(-22.7, -5.2, -14.5, 5.2)]), 0, 3.6, { top: 3.6, glass: 1 }); emit(b, part, 3.6, b.wall);
  } else if (b.custom === 'neu19') { const over = [rect(-21.27, -45.45, -19, -36.75)]; emit(b, sub(b.poly, over), 0, b.wall); emit(b, inter(b.poly, over), 6.88, b.wall);
  } else if (cut.length && !small && b.wall > 5) { const i0 = buildings.length; emit(b, sub(b.poly, passPoly), 0, b.wall); emit(b, cut, 3.4, b.wall, { bridge: 1 }); for (let i = i0; i < buildings.length; i++) buildings[i].noRoof = i > i0; if (buildings[i0]) buildings[i0].roofOf = b.poly; }
  else emit(b, b.poly, 0, b.wall);
}
const all = list.map((b) => ({ b, rings: fromC(b.poly) })).map((q) => { const xs = q.rings.flat().map((p) => p[0]), zs = q.rings.flat().map((p) => p[1]); return { ...q, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
const bG = new Map(); for (const q of all) for (let i = Math.floor((q.x0 - 20) / 20); i <= Math.floor((q.x1 + 20) / 20); i++) for (let j = Math.floor((q.z0 - 20) / 20); j <= Math.floor((q.z1 + 20) / 20); j++) { const k = i * 4096 + j; if (!bG.has(k)) bG.set(k, []); bG.get(k).push(q); }
/** Gebäude im Umkreis von bis zu 20 m */
const bAt = (x, z) => bG.get(Math.floor(x / 20) * 4096 + Math.floor(z / 20)) ?? [];
const hitB = (x, z, not) => { for (const q of bAt(x, z)) if (q.b !== not && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inPoly(q.rings, x, z)) return q.b; return null; };
const passR = fromC(passPoly);
// ---------- Wahrzeichen: eigene Geometrie (landmarks.ts), Teile aus building:part oder aus dem Umriss; Höhen ohne OSM-Angabe geschätzt ----------
const MK = { 121903442: ['syn', 10, 4.2, 'h'], 171854182: ['zid', 15.5, 4.5, 'p'], 121903446: ['vod', 11.5, 4.8, 'p'], 158684490: ['sod', 15, 5.5, 'p'], 155011798: ['cel', 21.5, 5.5, 'p'], 533191312: ['kap', 6.6, 2.2, 'p'], 542840571: ['bar', 10, 4, 'h'], 167435333: ['alo', 14.5, 5, 'h'], 154100445: ['eva', 13, 5, 'h'], 159954872: ['kir', 12, 5, 'h'], 753344418: ['kpl', 5, 1.8, 'p'], 1551732300: ['lor', 7.5, 3, 'h'] };
const lands = [], SHP = { skillion: 's', gabled: 'g', hipped: 'h', pyramidal: 'p', onion: 'o', flat: 'f' }, mring = (l) => { const c = orient(l), q = fromC([c])[0]; return simp0(q).flatMap((p) => [cm(p[0]), cm(p[1])]); };
function simp0(q) { return q.filter((p, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length]; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / (hyp(b[0] - a[0], b[1] - a[1]) || 1) > 0.04; }); }
{ const own = { 103104221: 'dom', r1460864: 'frz', r2233620: 'grad', 226259891: 'rat', 542840571: 'bar' }, host = (x, z) => list.find((b) => own[b.id] && inPoly(fromC(b.poly), x, z));
  for (const w of ways.values()) { const t = w.tags; if (!t['building:part'] || t['building:part'] === 'steps' || w.nd[0] !== w.nd.at(-1)) continue; const p = pts(w).slice(0, -1), h = host(p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length); if (!h) continue; const k = own[h.id], tower = t.man_made === 'tower', H = +t.height || (k === 'bar' ? 16 : 0); if (!H) continue;
    lands.push({ k, p: mring(p), h: H, r: +t['roof:height'] || (tower ? { dom: 6, rat: 9, bar: 5 }[k] : t['building:use'] === 'bastion' ? 6 : 0), s: SHP[t['roof:shape']] ?? (tower ? (k === 'rat' ? 'o' : 'p') : t['building:use'] === 'bastion' ? 'p' : t['roof:height'] ? 'g' : 'f'), d: +t['roof:direction'] || 0, ...(t['roof:orientation'] === 'across' ? { a: 1 } : {}), ...(tower ? { t: 1 } : {}) }); }
  // Burg: der übrige Umriss wird in drei eigene Teile zerlegt, sonst stünde ein gewöhnliches Haus in denselben Wänden
  if (list.some((b) => b.id === 'r2233620')) for (const p of ['-215.1,284.9 -215.8,297 -222.8,296.4 -239.4,299 -247.5,299.1 -247.8,288.6 -240.5,287.8 -230.3,286.7', '-222.8,296.4 -224.8,323.1 -218.4,323.6 -219.2,329 -225.6,328.6 -243.3,331.3 -253.2,330.1 -252.7,325.7 -251.6,320.8 -251.3,313.3 -241.3,314.4 -239.4,299', '-225.6,328.6 -227.9,350.6 -221.2,351.7 -218.5,359.2 -222.8,359.5 -240.9,358.1 -246.2,358.4 -247.7,356.5 -246.6,345 -244.7,345.2 -243.3,331.3']) lands.push({ k: 'grad', p: mring(p.split(' ').map((q) => q.split(',').map(Number))), h: 15.5, r: 4, s: 'h', d: 0 });
  for (const l of lands) if (l.k === 'grad' && l.h === 16) l.r = 4.2;
  for (const b of list) if (MK[b.id]) { const [k, h, r, s] = MK[b.id]; lands.push({ k, p: mring(fromC(b.poly)[0]), h, r, s, d: 0, ...(s === 'p' ? { t: 1 } : {}) }); } }
const isMark = (b) => MK[b.id] || b.id === '103104221' || b.id === 'r1460864' || b.id === 'r2233620';
const outB = buildings.map((q) => {
  const { b, rings, minH } = q, top = q.top ?? b.wall;
  const edges = rings.map((r) => r.map((p, i) => {
    const n = r[(i + 1) % r.length], dx = n[0] - p[0], dz = n[1] - p[1], L = hyp(dx, dz) || 1; let f = 0;
    const mx = (p[0] + n[0]) / 2, mz = (p[1] + n[1]) / 2, ox = dz / L, oz = -dx / L; // Orientierung -> außen
    const pr = [0.15, 0.5, 0.85].map((s) => hitB(p[0] + dx * s + ox * 0.35, p[1] + dz * s + oz * 0.35, b)).filter((h) => h);
    let bare = false; if (pr.length >= 2) for (let u = Math.min(0.25, L / 3); u < L; u += 0.4) if (!hitB(p[0] + (dx / L) * u + ox * 0.35, p[1] + (dz / L) * u + oz * 0.35, b)) bare = true; // steht der Nachbar nur vor einem Teil der Wand, bleibt sie stehen
    if (pr.length >= 2) f = !bare && Math.min(...pr.map((h) => h.wall)) >= top - 0.4 ? 4 : 1;
    else if (q.bridge ? inPoly(all.find((a) => a.b === b).rings, mx + ox * 0.2, mz + oz * 0.2) : inPoly(passR, mx + ox * 0.2, mz + oz * 0.2)) f = q.bridge ? 4 : 2;
    else if (mainRoads.some((m) => lineDist(mx + ox * 6, mz + oz * 6, m.p) < Math.max(8, lineDist(mx, mz, m.p) - 5) && lineDist(mx, mz, m.p) < 20)) f = 3;
    return f;
  }));
  const o = { p: rings.map((r) => r.flatMap((p) => [cm(p[0]), cm(p[1])])), e: edges.map((e) => e.join('')).join('|'), h: cm(top), n: b.lv, s: b.style, r: +b.r.toFixed(3) };
  if (minH) o.m = cm(minH); if (b.custom) o.c = b.custom; if (q.glass) o.g = 1; if (b.t['building:colour']) o.col = b.t['building:colour']; if (b.t['roof:colour']) o.rc = b.t['roof:colour'];
  if (q.noRoof) o.nr = 1; if (b.flat || q.glass || q.noRoof) { nFlat++; if (q.roofOf && b.flat) o.fr = exp(q.roofOf)[0]; } else {
    const g = tree(grow(q.roofOf ? clean(q.roofOf) : rings.map((r) => toC(r)), 0.32))[0]; let sk = null;
    try { const ring = (r, ccw) => { const a = r.map((p) => [p.X / S, p.Y / S]); if ((Clip.Clipper.Area(r) > 0) !== ccw) a.reverse(); return [...a, a[0]]; }; sk = SkeletonBuilder.buildFromPolygon([ring(g.outer, true), ...g.holes.map((h) => ring(h, false))]); } catch { }
    if (sk) { nSk++; const mx = Math.max(...sk.vertices.map((v) => v[2])); const s = Math.min(b.style === 0 ? 0.75 : 0.6, 5 / mx); o.rv = sk.vertices.flatMap((v) => [cm(v[0]), cm(v[1]), cm(v[2] * s)]); o.rf = sk.polygons; } else nFlat++;
  }
  if (isMark(b)) o.skip = 1; return o;
});

clock('Gebäude');
// ---------- Zäune, Mauern, Hecken ----------
const inside = (x, z, m = 2) => x > X0 + m && x < X1 - m && z > Z0 + m && z < Z1 - m;
const nearB = (x, z, d) => bAt(x, z).some((q) => x > q.x0 - d && x < q.x1 + d && z > q.z0 - d && z < q.z1 + d && (inPoly(q.rings, x, z) || q.rings.some((r) => lineDist(x, z, [...r, r[0]]) < d)));
/** schnelle Punktabfrage über Zeilen */
function rows(paths) { const t = new Map(); for (const r of fromC(paths)) for (let i = 0; i < r.length; i++) { const [a, b] = r[i], [c, d] = r[(i + 1) % r.length]; if (b === d) continue; for (let y = Math.floor(Math.min(b, d)); y <= Math.floor(Math.max(b, d)); y++) { if (!t.has(y)) t.set(y, []); t.get(y).push(a, b, c, d); } } return (x, z) => { const e = t.get(Math.floor(z)); let c = false; if (e) for (let i = 0; i < e.length; i += 4) if (e[i + 1] > z !== e[i + 3] > z && x < ((e[i + 2] - e[i]) * (z - e[i + 1])) / (e[i + 3] - e[i + 1]) + e[i]) c = !c; return c; }; }
const hardU = union(['road', 'side', 'cycle', 'pave', 'sett', 'gravel', 'walk', 'water'].flatMap((k) => layers[k])), hard = rows(hardU), hardFat = rows(grow(hardU, 0.3));
const osmTrees = [...nodes.values()].filter((n) => n.tags.natural === 'tree' && !/trta/i.test(n.tags.name || '') && hyp(n.x + 565, n.z - 766) > 6), osmT = osmTrees.map((n) => [n.x, n.z]);
const walls = [], gates = [], P2 = (l) => l.flatMap((p) => [cm(p[0]), cm(p[1])]);
walls.push(['hedge', 110, 960, -900, 975, -420], ['hedge', 110, 980, -240, 1000, 620]); // Hecke vor Nr. 22
for (const w of ways.values()) if (['fence', 'wall', 'hedge'].includes(w.tags.barrier)) { // echte OSM-Zäune, auf den Ausschnitt gekürzt
  let run = []; const flush = () => { if (run.length > 1) walls.push([w.tags.barrier === 'fence' ? 'mesh' : w.tags.barrier, cm(+w.tags.height || (w.tags.barrier === 'wall' ? 0.9 : 1.2)), ...P2(simp(run))]); run = []; };
  for (const [x, z] of along(pts(w), 0.5, 0)) if (inside(x, z) && !hard(x, z) && !nearB(x, z, 0.1)) run.push([x, z]); else flush(); flush(); }
function simp(l) { if (l.length < 3) return l; let m = 0, k = 0; for (let i = 1; i < l.length - 1; i++) { const d = segDist(l[i][0], l[i][1], l[0], l.at(-1)); if (d > m) { m = d; k = i; } } return m < 0.09 ? [l[0], l.at(-1)] : [...simp(l.slice(0, k + 1)), ...simp(l.slice(k)).slice(1)]; }
const special = (x, z) => (x > -48 && x < -9 && z > -58 && z < -15) || (x > -11 && x < -8 && z > -84 && z < -56) || (Math.abs(x + 36.4) < 1.6 && z < -80 && z > -92) || x > 8 && x < 16 && z > -40 && z < 9; // Zeile Nr. 22-26 ist von Hand gestaltet
const allee = [...ways.values()].filter((w) => w.tags.natural === 'tree_row').map(pts);
const okF = (x, z) => !allee.some((l) => lineDist(x, z, l) < 1.5) && inside(x, z) && !hardFat(x, z) && !nearB(x, z, 0.45) && !special(x, z) && !nb(osmT, x, z).some((n) => hyp(n[0] - x, n[1] - z) < 0.6);
/** Punktfolge (Abstand 0,5 m) in Zaunstücke zerlegen; hole = Wahrscheinlichkeit einer Schlupflücke je Punkt */
function fence(kind, h, line, hole = 0.02, skip = () => false) { let run = []; const flush = () => { if (run.length > 2) walls.push([kind, cm(h), ...P2(simp(run))]); run = []; }; for (const [x, z] of line) { const q = run.at(-1); if (q && hyp(q[0] - x, q[1] - z) > 0.9) flush(); if (!okF(x, z) || skip(x, z)) { flush(); continue; } if (run.length > 4 && rnd() < hole) flush(); run.push([x, z]); } flush(); }
const doors = new Map(); // Haustür je Gebäude, gleiche Regel wie in buildings.ts
outB.forEach((o, i) => { let bl = 0; o.e.split('|').forEach((e, k) => { const r = o.p[k], n = r.length / 2; for (let j = 0; j < n; j++) if (e[j] === '3') { const a = [r[j * 2], r[j * 2 + 1]], c = [r[(j * 2 + 2) % r.length], r[(j * 2 + 3) % r.length]], l = hyp(c[0] - a[0], c[1] - a[1]); if (l > bl) { bl = l; const nb = Math.max(1, Math.round((l / 100 - 0.6) / (o.s === 0 ? 2.9 : o.s === 2 ? 3.4 : 3))), f = 1 - (Math.floor(nb / 2) + 0.5) / nb; doors.set(buildings[i].b, [(a[0] + (c[0] - a[0]) * f) / 100, (a[1] + (c[1] - a[1]) * f) / 100]); } } }); });
const owner = (x, z, d) => { let b = null; for (const q of bAt(x, z)) { if (q.b.small || x < q.x0 - d || x > q.x1 + d || z < q.z0 - d || z > q.z1 + d) continue; for (const r of q.rings) { const e = lineDist(x, z, [...r, r[0]]); if (e < d) { d = e; b = q.b; } } } return b && { b, d }; };
const villa = (b) => b.villa ??= (b.c1 ??= fromC(b.poly)[0][0])[1] < -96 && b.area < 520 && (b.lv || 2) <= 4 && !/school|univers|commercial|kinder/.test(b.t.building);
let nGate = 0;
for (const m of mainRoads) for (const sd of [-1, 1]) {
  const sm = []; for (const [x, z, dx, dz] of along(m.p, 0.5, 0.25)) { let o = m.half, X, Z; for (; o < 13; o += 0.15) { X = x - dz * o * sd; Z = z + dx * o * sd; if (!hard(X, Z)) break; } o += 0.35; X = x - dz * o * sd; Z = z + dx * o * sd; if (o > 13 || !inside(X, Z)) continue; const w = owner(X, Z, 17); if (!w || w.d < 1.3) continue; const v = villa(w.b); if (!v && (Z > 62 || w.d > 9)) continue; sm.push({ x: X, z: Z, b: w.b, v, n: [-dz * sd, dx * sd] }); }
  for (let i = 0; i < sm.length;) { let j = i; while (j < sm.length && sm[j].b === sm[i].b && (j === i || hyp(sm[j].x - sm[j - 1].x, sm[j].z - sm[j - 1].z) < 1.2)) j++; const g = sm.slice(i, j), b = g[0].b; i = j; if (g.length < 5) continue;
    const r = hash(b.id + 'z'), kind = g[0].v ? (r < 0.24 ? 'metal' : r < 0.42 ? 'wood' : r < 0.56 ? 'mesh' : r < 0.74 ? 'sockel' : r < 0.86 ? 'hedge' : 'wall') : r < 0.45 ? 'metal' : r < 0.6 ? 'sockel' : 'hedge', h = kind === 'hedge' ? 0.9 + r * 0.5 : kind === 'wall' ? 0.75 : kind === 'mesh' ? 1.25 : kind === 'sockel' ? 1.15 : 0.95 + r * 0.25;
    const d = doors.get(b) || b.c1 || fromC(b.poly)[0][0]; let k = 0, bd = 1e9; g.forEach((q, n) => { const e = hyp(q.x - d[0], q.z - d[1]); if (e < bd) { bd = e; k = n; } }); const G = g[k], big = g[0].v ? 0.62 : 0.95;
    fence(kind, h, g.map((q) => [q.x, q.z]), 0.018, (x, z) => hyp(x - G.x, z - G.z) < big);
    if (bd < 17 && okF(G.x, G.z)) { nGate++; const a = Math.atan2(G.n[0], G.n[1]); gates.push([cm(G.x), cm(G.z), +a.toFixed(2), cm(big), cm(Math.min(h, 1.2)), kind === 'wood' ? 1 : 0]); if (doors.get(b)) push('pave', buf([[G.x - G.n[0] * 0.6, G.z - G.n[1] * 0.6], d], 0.55, 'butt')); }
    // Grundstücksgrenze zum nächsten Haus
    const e = g.at(-1), nx = sm[j]; if (e.v && nx && nx.v && nx.b !== b) { const l = []; for (let q = 0.5; q < 26; q += 0.5) { const X = e.x + e.n[0] * q, Z = e.z + e.n[1] * q; if (!okF(X, Z) || nearB(X, Z, 0.8)) break; l.push([X, Z]); } fence(r < 0.5 ? 'mesh' : r < 0.75 ? 'wood' : 'hedge', 1.1, l, 0.07); }
  }
}
// Schulen und Kindergarten: höherer Zaun mit breiten Öffnungen; Sportplätze: Ballfangzaun
const ringOf = (poly, d) => { const g = tree(grow([poly], d))[0]; if (!g) return []; const r = g.outer.map((p) => [p.X / S, p.Y / S]); return along([...r, r[0]], 0.5, 0.25).map((p) => [p[0], p[1]]); };
const openAt = (l, half) => { let k = 0, bd = 1e9; l.forEach((q, i) => { let e = 1e9; for (const w of paths) e = Math.min(e, lineDist(q[0], q[1], w.p)); if (okF(q[0], q[1]) && e < bd) { bd = e; k = i; } }); const o = l[k], o2 = l[(k + (l.length >> 1)) % l.length]; return [(x, z) => hyp(x - o[0], z - o[1]) < half || hyp(x - o2[0], z - o2[1]) < half, o]; };
for (const b of list) if (/school|kinder/.test(b.t.building + (b.t.amenity || '')) && b.poly[0] && fromC(b.poly)[0][0][1] < 100) { const l = ringOf(b.poly[0], 7); if (l.length) fence('metal', 1.7, l, 0.012, openAt(l, 2)[0]); }
for (const q of pitches) if (!q.track) { const l = ringOf(q.polys[0], 1.2); fence('mesh', 2.6, l, 0, openAt(l, 1.6)[0]); }
// Spielplätze: niedriger Zaun mit Öffnung, Geräte im Raster entlang der längsten Seite
const play = [];
for (const g of playgrounds) { const l = ringOf(g.poly, -0.3); if (!l.length) continue; const [skip, o] = openAt(l, 0.9); fence('wood', 0.8, l, 0.03, (x, z) => hyp(x - o[0], z - o[1]) < 0.9);
  const r = fromC([g.poly])[0]; let b = [1, 0, 0]; for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length], L = hyp(q[0] - r[i][0], q[1] - r[i][1]); if (L > b[2]) b = [(q[0] - r[i][0]) / L, (q[1] - r[i][1]) / L, L]; }
  const c = r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]), ang = Math.atan2(-b[1], b[0]), got = [], kinds = ['slide', 'swing', 'climb', 'seesaw', 'spring', 'sandbox', 'spring', 'climb'];
  const cand = []; for (let u = -20; u <= 20; u += 1) for (let v = -12; v <= 12; v += 1) cand.push([c[0] + b[0] * u - b[1] * v, c[1] + b[1] * u + b[0] * v, hyp(u, v)]); cand.sort((a, d) => a[2] - d[2]);
  for (const k of kinds) { const rad = { slide: 2.2, swing: 2, climb: 1.7, seesaw: 1.6, spring: 0.6, sandbox: 1.5 }[k]; const q = cand.find((q) => inPoly([r], q[0], q[1]) && lineDist(q[0], q[1], [...r, r[0]]) > rad + 0.7 && !hard(q[0], q[1]) && !nearB(q[0], q[1], rad + 0.5) && !osmTrees.some((n) => hyp(n.x - q[0], n.z - q[1]) < rad + 0.6) && !got.some((e) => hyp(e[0] - q[0], e[1] - q[1]) < rad + e[2] + 0.5)); if (q) { got.push([q[0], q[1], rad]); play.push([k, q[0], q[1], ang]); } } void skip; }
clock('Zäune');
// ---------- Bodenflächen als überschneidungsfreie Partition ----------
const bUnion = union(list.flatMap((b) => b.poly)), solidGround = sub(bUnion, [...passPoly, ...sub([rect(-22.6, -8.4, -7.5, 8.2)], [rect(-22.7, -5.2, -14.5, 5.2)])]);
const near24 = [rect(8.9, -26.2, 14.2, -10.2)], nearRow = [rect(8.9, -39, 14.6, 7.2)];
const strip24 = [rect(-5.0, -90, -2.4, 54)];
push('apron', grow(bUnion, 0.7));
let road = inter(union(layers.road), BOX); road = clean(sub(road, solidGround), 0.5);
const curb = sub(inter(grow(road, 0.16, Clip.JoinType.jtRound), BOX), union([...road, ...solidGround]));
let used = union([...road, ...curb]);
const ground = { road: exp(road), curb: exp(curb) };
const greenU = union(greens);
// Altstadt und Lent: was nicht als Grün eingetragen ist, ist gepflastert (Plätze) oder Hof
const OLD = [orient([[-1002, 470], [-800, 440], [-640, 372], [-470, 372], [-270, 330], [20, 330], [20, 700], [-20, 800], [-440, 802], [-1002, 760]])]; push('yard', sub(OLD, greenU));
const steps = [['water'], ['bank'], ['sand'], ['cycle'], ['walk'], ['sett'], ['pave'], ['flower'], ['bed'], ['gravel'], ['pitch'], ['side'], ['apron'], ['yard']];
for (const [k] of steps) {
  let p = inter(union(layers[k]), BOX); if (k === 'side') p = sub(p, [...greenU, ...strip24, ...nearRow]); if (k === 'apron') p = sub(p, near24);
  p = sub(p, union([...used, ...solidGround])); ground[k] = exp(p); used = union([...used, ...p]);
}
{ // Ausgesparte Umrisse, auf denen dann doch kein Haus steht (Wahrzeichen sind aus Teilen gebaut): pflastern, sonst klafft dort ein Loch
  const flat = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] / 100, r[i + 1] / 100]); return orient(o); };
  const built = union([...buildings.filter((b) => !isMark(b.b)).map((b) => orient(b.rings[0])), ...lands.map((l) => flat(l.p))]), gap = clean(sub(solidGround, grow(built, 0.03)), 0.3);
  if (process.env.LOCH) for (const r of fromC(gap)) { const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); console.log('Lücke', Math.min(...xs).toFixed(0), Math.max(...xs).toFixed(0), Math.min(...zs).toFixed(0), Math.max(...zs).toFixed(0)); }
  ground.yard.push(...exp(inter(gap, BOX))); console.log('Lücken geschlossen', gap.length); }
{ // Wiese in 60-m-Feldern: große Flächen mit vielen Löchern lassen sich sonst nicht sauber in Dreiecke zerlegen
  const G = sub(BOX, union([...used, ...solidGround])); ground.grass = []; for (let z = Z0; z < Z1; z += 60) { const row = inter(G, [rect(X0, z, X1, Math.min(Z1, z + 60.02))]); for (let x = X0; x < X1; x += 60) ground.grass.push(...exp(inter(row, [rect(x, z, Math.min(X1, x + 60.02), Math.min(Z1, z + 60.02))]))); }
}

// Flächen, die sich nicht fehlerfrei in Dreiecke zerlegen lassen, so lange halbieren, bis die Flächensumme stimmt
const { ShapeUtils, Vector2 } = await import('three'); let split; { const ar = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
  const okTri = (rings) => { const cs = rings.map((r) => r.map((p) => new Vector2(p[0], p[1]))), want = ar(rings[0]) - rings.slice(1).reduce((a, r) => a + ar(r), 0); let got = 0; try { const t = ShapeUtils.triangulateShape(cs[0], cs.slice(1)), f = cs.flat(); for (const [a, b, c] of t) got += Math.abs((f[b].x - f[a].x) * (f[c].y - f[a].y) - (f[b].y - f[a].y) * (f[c].x - f[a].x)) / 2; } catch { return false; } return Math.abs(got - want) < Math.max(0.05, want * 0.002); };
  let bad = 0; split = (p, d) => { const rings = p.map((r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] / 100, r[i + 1] / 100]); return o; }); if (okTri(rings)) return [p]; if (d > 9) { bad++; return [p]; } const xs = rings[0].map((q) => q[0]), zs = rings[0].map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), h = x1 - x0 > z1 - z0, f = 0.47, mx = x0 + (x1 - x0) * f, mz = z0 + (z1 - z0) * f, G = rings.map((r, i) => { const o = toC(r); if (Clip.Clipper.Orientation(o) !== (i === 0)) o.reverse(); return o; }); return [h ? rect(x0 - 1, z0 - 1, mx + 0.01, z1 + 1) : rect(x0 - 1, z0 - 1, x1 + 1, mz + 0.01), h ? rect(mx - 0.01, z0 - 1, x1 + 1, z1 + 1) : rect(x0 - 1, mz - 0.01, x1 + 1, z1 + 1)].flatMap((c) => exp(inter(G, [c])).flatMap((q) => split(q, d + 1))); };
  { // Schlusskontrolle: was trotz allem keine Fläche hat, wird Wiese (Grünfläche) oder Hof
    const back = (p) => p.map((r, i) => { const o = []; for (let j = 0; j < r.length; j += 2) o.push([r[j] / 100, r[j + 1] / 100]); const c = toC(o); if (Clip.Clipper.Orientation(c) !== (i === 0)) c.reverse(); return c; });
    let rest = [rect(X0, Z0, X1, Z1)]; for (const k in ground) for (let i = 0; i < ground[k].length; i += 400) rest = sub(rest, ground[k].slice(i, i + 400).flatMap(back)); rest = sub(rest, solidGround); const fine = grow(grow(rest, -0.003), 0.03); rest = clean(rest, 0.15); let A = 0; for (const r of fromC(rest)) A += ar(r); console.log('ohne Boden m²', A.toFixed(0), rest.length); ground.grass.push(...exp(inter(rest, greenU))); ground.yard.push(...exp(sub(rest, greenU)));
    // Ritzen (wenige mm bis cm zwischen Nachbarflächen): verbreitert und eine Spur tiefer darunterlegen
    ground.gap = tree(fine).filter((e) => Clip.Clipper.Area(e.outer) > 0.035 * S * S).map((e) => [e.outer, ...e.holes].map((r) => r.flatMap((p) => [Math.round(p.X / 10), Math.round(p.Y / 10)]))); console.log('Ritzen', ground.gap.length); }
  for (const k in ground) if (k !== 'water') ground[k] = ground[k].flatMap((p) => split(p, 0)); console.log('nicht zerlegbar', bad); }

clock('Boden');
// ---------- Objekte ----------
const roadR = fromC(road), waterR = fromC(union(layers.water)), hardR = fromC(union([...layers.cycle, ...layers.pave, ...layers.sett, ...layers.walk, ...layers.gravel, ...layers.sand, ...layers.pitch]));
const roadH = rows(road), trees = []; // x,z,typ,größe
const addTree = (x, z, k, s, d = 3) => { if (inside(x, z) && !nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < d)) trees.push([x, z, k, s]); };
for (const n of osmTrees) if (!nearB(n.x, n.z, 0.8)) addTree(n.x, n.z, hash(n.id) < 0.55 ? 0 : hash(n.id) < 0.8 ? 1 : 2, 0.75 + hash(n.id + 'a') * 0.45, 1.5);
for (const w of ways.values()) if (w.tags.natural === 'tree_row') for (const [x, z] of along(pts(w), 8.5)) if (!roadH(x, z)) addTree(x, z, 0, 0.9 + rnd() * 0.3);
// Prešernova ulica: große alte Bäume am Gehsteigrand (nicht in OSM, laut Vorgabe)
for (let y = -50; y < 184; y += 9.2) for (const [ox, dy] of [[5.35, 0], [-3.9, 4.5]]) { const yy = y + dy + (rnd() - 0.5), x = (y > 7 ? -0.1 - (y - 7) * 0.0215 : 1.7 - (y + 61) * 0.0265) + ox; if (Math.abs(yy - 93.8) < 9 || (ox > 0 && (Math.abs(yy - 29.2) < 2.6 || Math.abs(yy - 18) < 3)) || serviceRoads.some((s) => lineDist(x, -yy, s) < 2.4) || nearB(x, -yy, 1.4)) continue; addTree(x, -yy, 0, 1.02 + rnd() * 0.25); }
for (const z of [-78, -72.5, -67, -61.5]) addTree(-10.7, z, 2, 0.62 + rnd() * 0.12, 1); // Magnolien vor dem Altbau
const wallSeg = walls.map((w) => { const l = []; for (let i = 2; i < w.length; i += 2) l.push([w[i] / 100, w[i + 1] / 100]); return { l, x0: Math.min(...l.map((p) => p[0])) - 1, x1: Math.max(...l.map((p) => p[0])) + 1, z0: Math.min(...l.map((p) => p[1])) - 1, z1: Math.max(...l.map((p) => p[1])) + 1 }; });
const wG = new Map(); for (const w of wallSeg) for (let i = Math.floor(w.x0 / 20); i <= Math.floor(w.x1 / 20); i++) for (let j = Math.floor(w.z0 / 20); j <= Math.floor(w.z1 / 20); j++) { const k = i * 4096 + j; if (!wG.has(k)) wG.set(k, []); wG.get(k).push(w); }
const nearW = (x, z, d) => (wG.get(Math.floor(x / 20) * 4096 + Math.floor(z / 20)) ?? []).some((w) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && lineDist(x, z, w.l) < d);
const zone = (polys) => { const f = rows(union(polys)); return f; }, inPark = zone(parks), inForest = zone(forests), inMeadow = zone(meadows), inVine = zone(vineyards) , hardH = rows(union([...layers.cycle, ...layers.pave, ...layers.sett, ...layers.walk, ...layers.gravel, ...layers.sand, ...layers.pitch, ...layers.flower, ...layers.bank])), hardH1 = rows(grow(union([...layers.cycle, ...layers.pave, ...layers.sett, ...layers.walk, ...layers.gravel, ...layers.sand, ...layers.pitch, ...layers.flower, ...layers.bank, ...road]), 0.9));
const freeT = (x, z) => inside(x, z) && !hardH1(x, z) && !nearW(x, z, 0.7) && !props0.some((q) => hyp(q[0] - x, q[1] - z) < 1);
const props0 = [...nodes.values()].filter((n) => n.tags.amenity || n.tags.tourism || n.tags.historic).map((n) => [n.x, n.z]);
{ // Park mit großen Bäumen auffüllen, Wald auf der Piramida-Seite, Baumgürtel als Kulisse jenseits der Grenze
  let n = 0; for (let i = 0; i < 60000 && n < 760; i++) { const x = -640 + rnd() * 540, z = -1040 + rnd() * 1110; if (!inPark(x, z) || !freeT(x, z) || nearB(x, z, 5)) continue; const c = trees.length; addTree(x, z, rnd() < 0.72 ? 0 : rnd() < 0.6 ? 1 : 2, 0.95 + rnd() * 0.45, 9.5); if (trees.length > c) n++; }
  n = 0; for (let i = 0; i < 90000 && n < 3300; i++) { const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0); if (!inForest(x, z) || inMeadow(x, z) || inVine(x, z) || !freeT(x, z) || nearB(x, z, 5)) continue; const c = trees.length; addTree(x, z, rnd() < 0.7 ? 0 : 1, 0.7 + rnd() * 0.5, 7.5); if (trees.length > c) n++; }
  // Kulisse jenseits der Grenze, der Fluss bleibt frei
  for (let i = 0; i < 9000; i++) { const x = X0 - 60 + rnd() * (X1 - X0 + 120), z = Z0 - 60 + rnd() * (Z1 - Z0 + 120); if ((x > X0 - 3 && x < X1 + 3 && z > Z0 - 3 && z < Z1 + 3) || (z > 700 && z < 1000) || (z > Z1 && DECK.some((d) => Math.abs(x - d.b[0]) < 18))) continue; if (!nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < 8.5)) trees.push([x, z, rnd() < 0.8 ? 0 : 1, 0.8 + rnd() * 0.5]); }
}
const seedBase = trees.length;
for (let i = 0; i < 40000 && trees.length < seedBase + 1100; i++) {
  const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0);
  if (inPark(x, z) || inForest(x, z) || inVine(x, z) || !freeT(x, z) || nearB(x, z, 3.2) || mainRoads.some((m) => lineDist(x, z, m.p) < m.half + 6.5) || serviceRoads.some((m) => lineDist(x, z, m) < 3)) continue;
  addTree(x, z, [0, 1, 1, 2, 2][Math.floor(rnd() * 5)], 0.55 + rnd() * 0.4, 7);
}
const cars = [];
const crossN = [...nodes.values()].filter((n) => n.tags.highway === 'crossing');
const addCar = (x, z, a) => { if (inside(x, z, 4) && !nearB(x, z, 1.1) && !nb(cars, x, z).some((c) => hyp(c[0] - x, c[1] - z) < (Math.abs(Math.sin(c[2] - a)) < 0.3 ? 2.3 : 3.4) || (Math.abs(Math.sin(c[2] - a)) < 0.3 && hyp(c[0] - x, c[1] - z) < 5.0 && Math.abs((x - c[0]) * Math.cos(a) - (z - c[1]) * Math.sin(a)) < 1.7))) cars.push([x, z, a]); };
for (const s of slots) if (rnd() < s.fill && !mainRoads.some((m) => m.p !== s.line && lineDist(s.x, s.z, m.p) < m.half + 3.6) && !crossN.some((n) => hyp(n.x - s.x, n.z - s.z) < 5) && !serviceRoads.some((m) => lineDist(s.x, s.z, m) < 4) && !(Math.abs(s.x - 3.4) < 2 && Math.abs(s.z + 18) < 3.2)) addCar(s.x, s.z, s.a);
for (const poly of fromC(carPark)) { // Parkplätze: Reihen quer zur längsten Kante
  let b = [1, 0, 0, poly[0]]; for (let i = 0; i < poly.length; i++) { const q = poly[(i + 1) % poly.length], L = hyp(q[0] - poly[i][0], q[1] - poly[i][1]); if (L > b[2]) b = [(q[0] - poly[i][0]) / L, (q[1] - poly[i][1]) / L, L, poly[i]]; }
  for (let u = -120; u < 120; u += 2.7) for (let v = -90; v < 90; v += 5.6) { if (((Math.round(v / 5.6) % 3) + 3) % 3 === 0) continue; const x = b[3][0] + b[0] * u - b[1] * (v + 2.8), z = b[3][1] + b[1] * u + b[0] * (v + 2.8); if (rnd() < 0.55 && inPoly([poly], x, z) && lineDist(x, z, [...poly, poly[0]]) > 2.3 && !nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < 2.4)) addCar(x, z, Math.atan2(-b[1], b[0])); }
}
const props = []; // typ,x,z,winkel
// Marktstände: Mariborska tržnica (Vodnikov trg) in Reihen, dazu einige am Glavni trg; Lage frei gewählt
{ const mk = [...ways.values()].filter((w) => w.tags.amenity === 'marketplace').map((w) => pts(w).slice(0, -1)); for (const r of mk) { let bi = 0, bl = 0; for (let i = 0; i + 1 < r.length; i++) { const l = hyp(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]); if (l > bl) { bl = l; bi = i; } } const ux = (r[bi + 1][0] - r[bi][0]) / bl, uz = (r[bi + 1][1] - r[bi][1]) / bl, a = Math.atan2(-uz, ux); let q = 0; for (let v = -60; v <= 60; v += 4.4) for (let u = -80; u <= 80; u += 3.6) { const x = r[bi][0] + ux * u - uz * v, z = r[bi][1] + uz * u + ux * v; if ([[0, 0], [1.6, 1.3], [-1.6, 1.3], [1.6, -1.3], [-1.6, -1.3]].every(([p, s]) => { const X = x + ux * p - uz * s, Z = z + uz * p + ux * s; return inPoly([r], X, Z) && !nearB(X, Z, 1) && !roadH(X, Z); }) && (Math.round(u / 3.6) % 5) && !osmTrees.some((n) => hyp(n.x - x, n.z - z) < 1.8)) props.push([q++ % 3 ? 'stall' : 'stallB', x, z, a + (Math.round(v / 4.4) % 2 ? Math.PI : 0)]); } }
  for (let i = 0; i < 9; i++) { const x = -520 - (i % 5) * 4.2, z = 662 + Math.floor(i / 5) * 6; if (!nearB(x, z, 2.5) && !roadH(x, z) && !osmTrees.some((n) => hyp(n.x - x, n.z - z) < 2)) props.push([i % 3 ? 'stall' : 'stallB', x, z, 0]); } }
const roadDir = (x, z) => { let d = 1e9, r = [1, 0, 0, 0]; for (const m of mainRoads) if (d > 60 || lineDist(x, z, m.p) <= d) for (let i = 1; i < m.p.length; i++) { const q = segDist(x, z, m.p[i - 1], m.p[i]); if (q < d) { d = q; const a = m.p[i - 1], b = m.p[i], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, t = (x - a[0]) * dx + (z - a[1]) * dz; r = [dx, dz, a[0] + dx * t, a[1] + dz * t, m.half, d]; } } return r; };
const toRoad = (x, z) => { const r = roadDir(x, z); return Math.atan2(r[2] - x, r[3] - z); };
const free = (x, z, d = 1.2) => inside(x, z) && !nearB(x, z, 0.35) && !nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < d) && !nb(props, x, z, 1).some((p) => hyp(p[1] - x, p[2] - z) < 0.7);
const NK = { bench: 'bench', waste_basket: 'bin', post_box: 'post', recycling: 'recycle', bicycle_parking: 'bikes', vending_machine: 'meter', drinking_water: 'fountain', shelter: 'shelter', bicycle_rental: 'bikes', binoculars: 'binocs', parcel_locker: 'meter' };
const AK = { statue: 'statue', bust: 'bust', sculpture: 'sphere' }, HK = { memorial: 'memorial', monument: 'memorial' };
const toPath = (x, z) => { let d = 9, r = null; for (const w of paths) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], q = segDist(x, z, a, b); if (q < d && q > 0.25) { d = q; const L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L)); r = Math.atan2(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z); } } return r ?? toRoad(x, z); };
const lost = {};
for (const n of nodes.values()) { const t = n.tags, x = n.x, z = n.z; let k = NK[t.amenity] || AK[t.artwork_type] || (t.memorial === 'obelisk' && 'obelisk') || HK[t.historic] || (t.tourism === 'information' && (t.information === 'guidepost' ? 'guide' : 'board')) || (t.man_made === 'flagpole' && 'flag') || (t.man_made === 'planter' && 'planter') || (t.man_made === 'water_well' && 'well') || (t.playground === 'structure' && 'climb') || (t.highway === 'street_lamp' && 'lamp') || (t.barrier === 'bollard' && 'bollard') || (t.emergency === 'fire_hydrant' && 'hydrant') || (t.highway === 'bus_stop' && 's_bus'); if (k && inside(x, z) && !(free(x, z, 0.6) && !(roadH(x, z) && k !== 'bollard'))) lost[k] = (lost[k] || 0) + 1; else if (k && inside(x, z)) props.push([k, x, z, t.direction && !isNaN(+t.direction) ? Math.PI - (+t.direction * Math.PI) / 180 : toPath(x, z)]); }
const OSMP = {}; for (const p of props) OSMP[p[0]] = (OSMP[p[0]] || 0) + 1; console.log('OSM-Objekte', JSON.stringify(OSMP), 'verworfen', JSON.stringify(lost));
props.push(...play);
for (const w of paths) if (w.p[0][0] < -125 && w.p[0][1] < 60) for (const [x, z, dx, dz] of along(w.p, 34, 17)) { const X = x - dz * 1.5, Z = z + dx * 1.5; if (inPark(X, Z) && !hardH(X, Z) && !roadH(X, Z) && free(X, Z, 1) && !nb(props, X, Z, 1, 3).some((p) => p[0] === 'lamp' && hyp(p[1] - X, p[2] - Z) < 24)) props.push(['lamp', X, Z, Math.atan2(x - X, z - Z)]); }
for (const m of mainRoads) { let s = 1; for (const [x, z, dx, dz] of along(m.p, 26, 12)) { s = -s; for (const o of [m.half + 0.7, m.half + 2.9, m.half + 5.5]) { const px = x - dz * o * s, pz = z + dx * o * s; if (!roadH(px, pz) && !roadH(px + 0.3, pz) && free(px, pz, 1.6) && !nb(props, px, pz, 1, 2).some((p) => p[0] === 'lamp' && hyp(p[1] - px, p[2] - pz) < 17)) { props.push(['lamp', px, pz, Math.atan2(x - px, z - pz)]); break; } } } }
props.push(['hydrant', -4.1, -13.2, Math.PI / 2], ['bench', -4.2, -23.2, -Math.PI / 2], ['bin', -4.3, -25.2, 0], ['sign', 5.2, -5.4, Math.PI]);
clock('Objekte');
// ---------- Pflanzen ----------
const plants = []; // typ, x, z, größe %: 0 Schilf 1 Strauch 2 Blütenstrauch 3 hohes Gras 4 Beetblumen 5 Rebe 6 Stein
const plant = (k, x, z, s) => plants.push([k, cm(x), cm(z), Math.round(s * 100)]);
const clash = (x, z, d) => nb(trees, x, z).some((t) => Math.abs(t[0] - x) < d && hyp(t[0] - x, t[1] - z) < d) || nb(props, x, z, 1).some((p) => hyp(p[1] - x, p[2] - z) < d + 0.5);
const walkF = rows(grow(union([...layers.cycle, ...layers.pave, ...layers.sett, ...layers.walk, ...layers.gravel, ...layers.road]), 1.6));
for (const r of pondR) { const big = Math.abs(Clip.Clipper.Area(toC(r))) / S / S > 100; const R1 = [...r, r[0]]; for (const [x, z, dx, dz] of along(R1, big ? 0.3 : 0.9)) { if (!inside(x, z)) continue; const n = Math.sin(x * 0.35) + Math.sin(z * 0.27 + 1.3) + Math.sin((x + z) * 0.11), o = (rnd() - 0.65) * (big ? 1.5 : 0.35); if (n > (big ? 0.1 : 0.9) && !walkF(x, z)) plant(0, x - dz * o, z + dx * o, 0.7 + rnd() * 0.55); else if (rnd() < (big ? 0.3 : 0.25) && !walkF(x, z) === !walkF(x, z)) { const q = 0.15 + rnd() * 0.2; if (!hardH(x + dz * q, z - dx * q) || true) plant(6, x + dz * 0.12, z - dx * 0.12, 0.5 + rnd() * 0.8); } } }
for (const r of fromC(union([...layers.flower, ...layers.bed]))) { const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.45) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.45) if (inPoly([r], x, z) && inside(x, z) && lineDist(x, z, [...r, r[0]]) > 0.15) if (x > -11.4 && x < -9 && z > -51 && z < -19) { if (z > -50 && ((z + 60) % 6.2) > 1.7 && rnd() < 0.62) plant(1, x + rnd() * 0.2, z + rnd() * 0.2, 0.3 + rnd() * 0.12); } else plant(4, x + rnd() * 0.12, z + rnd() * 0.12, 0.8 + rnd() * 0.4); }
for (const r of fromC(inter(union(vineyards), BOX))) for (let x = X0 + 2; x < X1; x += 2.8) for (let z = Z0 + 2; z < -340; z += 4) if (inPoly([r], x, z) && !hardH1(x, z) && !nearB(x, z, 2) && !nearW(x, z, 1) && !clash(x, z, 1.6)) plant(5, x, z, 0.95 + rnd() * 0.15);
let nS = 0; for (let i = 0; i < 30000 && nS < 620; i++) { const x = -640 + rnd() * 540, z = -1040 + rnd() * 1110; if (!inPark(x, z) || !freeT(x, z) || nearB(x, z, 1.5) || clash(x, z, 1.5)) continue; if (Math.sin(x * 0.09) + Math.sin(z * 0.08 + 2) < 0.4) continue; nS++; plant(rnd() < 0.6 ? 1 : 2, x, z, 0.8 + rnd() * 0.8); }
nS = 0; for (let i = 0; i < 40000 && nS < 3600; i++) { const w = i % 3, x = w ? -640 + rnd() * 540 : X0 + rnd() * (X1 - X0), z = w ? -1040 + rnd() * 1110 : Z0 + rnd() * 760; if (!(inPark(x, z) || inMeadow(x, z) || inForest(x, z)) || !freeT(x, z) || Math.sin(x * 0.13 + 1) + Math.sin(z * 0.12) < 0.5) continue; nS++; plant(3, x, z, 0.7 + rnd() * 0.7); }
for (const w of wallSeg) if (w.l[0][1] < -96) for (const [x, z, dx, dz] of along(w.l, 3.6, 1.8)) { const s = rnd() < 0.5 ? 1 : -1, X = x - dz * 0.95 * s, Z = z + dx * 0.95 * s; if (rnd() < 0.55 && freeT(X, Z) && !hard(X, Z) && !nearB(X, Z, 1) && !clash(X, Z, 1.2)) plant(rnd() < 0.55 ? 1 : 2, X, Z, 0.6 + rnd() * 0.5); }
{ // Aufräumen: nichts auf Pflaster, Wegen oder vor Eingängen
  const waterF = rows(union(layers.water)), onW = rows(sub(union(['road', 'side', 'cycle', 'pave', 'sett', 'gravel', 'walk'].flatMap((k) => layers[k])), union([...layers.bed, ...layers.flower]))), D = []; // Türen: Punkt und Richtung nach außen
  for (const [b, d] of doors) { const r = fromC(b.poly); let bd = 9, n = [0, 0]; for (const q of r) for (let i = 0; i < q.length; i++) { const a = q[i], c = q[(i + 1) % q.length], e = segDist(d[0], d[1], a, c); if (e < bd) { bd = e; const L = hyp(c[0] - a[0], c[1] - a[1]) || 1; n = [(c[1] - a[1]) / L, -(c[0] - a[0]) / L]; } } if (inPoly(r, d[0] + n[0] * 0.3, d[1] + n[1] * 0.3)) n = [-n[0], -n[1]]; D.push([d[0], d[1], n[0], n[1]]); }
  const atDoor = (x, z, r) => nb(D, x, z).some(([a, b, nx, nz]) => { const f = (x - a) * nx + (z - b) * nz, s = Math.abs((x - a) * nz - (z - b) * nx); return f > -0.3 && f < 2 + r && s < 0.75 + r; }), foot = (x, z, r) => onW(x, z) || [0, 1, 2, 3, 4, 5].some((i) => onW(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r));
  const cnt = { busch: 0, bankVersetzt: 0, bankWeg: 0, zaun: 0 }; for (let i = plants.length - 1; i >= 0; i--) { const [k, x, z, s] = plants[i]; if (k === 0 || k === 6) continue; const r = k === 1 || k === 2 ? (0.42 * s) / 100 : 0.05; if (foot(x / 100, z / 100, r) || atDoor(x / 100, z / 100, r)) { plants.splice(i, 1); cnt.busch++; } }
  const plan = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [[-0.8, 0], [0, 0], [0.8, 0], [-0.8, 0.25], [0.8, 0.25], [-0.8, -0.25], [0.8, -0.25]].some(([l, d]) => onW(x + c * l + s * d, z - s * l + c * d)) || atDoor(x, z, 0.8); };
  for (let i = props.length - 1; i >= 0; i--) { const p = props[i]; if (p[0] !== 'bench' || !plan(p[1], p[2], p[3])) continue; props.splice(i, 1); ixs.delete(props); let ok = false; for (let r = 0.3; r <= 3 && !ok; r += 0.3) for (let q = 0; q < 12 && !ok; q++) { const a = p[3] + Math.PI + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 0.52, x = p[1] + Math.sin(a) * r, z = p[2] + Math.cos(a) * r; if (plan(x, z, p[3]) || !free(x, z, 0.9) || nearB(x, z, 0.8) || nearW(x, z, 0.6) || waterF(x, z)) continue; ok = true; props.push(['bench', x, z, p[3]]); cnt.bankVersetzt++; } if (!ok) cnt.bankWeg++; }
  for (let i = plants.length - 1; i >= 0; i--) { const [k, x, z] = plants[i]; if ((k === 1 || k === 2) && nb(props, x / 100, z / 100, 1).some((p) => p[0] === 'bench' && hyp(p[1] - x / 100, p[2] - z / 100) < 1.1)) plants.splice(i, 1); }
  const neu = []; for (const w of walls) { const l = []; for (let i = 2; i < w.length; i += 2) l.push([w[i] / 100, w[i + 1] / 100]); const th = w[0] === 'hedge' ? 0.3 : 0.1; let hit = false; const runs = [[]]; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], L = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.25)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; if (foot(x, z, th) || atDoor(x, z, 0.1)) { hit = true; if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push([x, z]); } } if (!hit) neu.push(w); else { cnt.zaun++; for (const r of runs) if (r.length > 2) neu.push([w[0], w[1], ...P2(simp(r))]); } } walls.length = 0; walls.push(...neu); console.log('Aufgeräumt', JSON.stringify(cnt), 'Bänke', props.filter((p) => p[0] === 'bench').length);
}
const stepOut = stepsL.filter((l) => l.some((p) => inside(p[0], p[1]))).map((l) => P2(l));
const goals = []; for (const q of pitches) { const r = fromC(q.polys); if (q.track) { goals.push({ t: 1, p: r.map(P2) }); continue; } let b = [1, 0, 0, 0]; const e = r[0]; for (let i = 0; i < e.length; i++) { const n = e[(i + 1) % e.length], L = hyp(n[0] - e[i][0], n[1] - e[i][1]); if (L > b[2]) b = [(n[0] - e[i][0]) / L, (n[1] - e[i][1]) / L, L, 0]; } const c = e.slice(0, 4).reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); const wd = Math.abs(Clip.Clipper.Area(q.polys[0])) / S / S / b[2]; goals.push({ c: P2([c]), d: [+b[0].toFixed(4), +b[1].toFixed(4)], L: cm(b[2]), W: cm(wd), ball: b[2] < 28 ? 1 : 0 }); }
const pav = [...ways.values()].filter((w) => w.tags.amenity === 'shelter').map((w) => P2(pts(w).slice(0, -1)));
const zebra = []; // x,z,dx,dz,halbeBreite
for (const n of crossN) { const r = roadDir(n.x, n.z); if (r[5] < 1.2 && inside(n.x, n.z) && n.tags.crossing !== 'unmarked') zebra.push([cm(n.x), cm(n.z), +r[0].toFixed(3), +r[1].toFixed(3), cm(r[4])]); }
const mk = marks.map((m) => [m.k, ...m.l.filter((p) => inside(p[0], p[1], -20)).flatMap((p) => [cm(p[0]), cm(p[1])])]).filter((m) => m.length > 4);
const streets = mainRoads.filter((m) => m.name).map((m) => [m.name, ...m.p.flatMap((p) => [Math.round(p[0]), Math.round(p[1])])]);
clock('Pflanzen');
// ---------- Einzelheiten aus Katzenhöhe: Verkehrsschilder, Geschäfte, Tische, Mülltonnen, Kanaldeckel, Laub, Grasbüschel ----------
const shops = [], bits = [], stopL = []; { // bits: art (0 Kanaldeckel, 1 Gully, 2 Laub, 3 Gras), x, z, Winkel
  const cyF = rows(union(layers.cycle)), sideF = rows(union([...layers.side, ...layers.apron, ...layers.pave, ...layers.sett])), near = (x, z, d) => nb(props, x, z, 1).some((p) => hyp(p[1] - x, p[2] - z) < d) || nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < d * 0.6 + 0.35);
  // Schild am rechten Rand der Fahrtrichtung (dx,dz)
  const post = (k, x, z, dx, dz, h, side = 1, face = -1) => { for (let o = 0.45; o < 3.6; o += 0.3) for (const b of [0, 1.2, -1.2]) { const X = x - dz * (h + o) * side - dx * b, Z = z + dx * (h + o) * side - dz * b; if (!inside(X, Z) || roadH(X, Z) || cyF(X, Z) || nearB(X, Z, 0.35) || near(X, Z, 0.7)) continue; props.push([k, X, Z, Math.atan2(dx * face, dz * face)]); return true; } return false; };
  const half = (w) => mainRoads.find((m) => m.name === w.tags.name && m.p[0][0] === pts(w)[0][0])?.half ?? 2.6, VEH = [...ways.values()].filter((w) => w.tags.highway in W && w.tags.area !== 'yes' && !(w.tags.tunnel || w.tags.layer < 0) && w.tags.highway !== 'service'), at = new Map(); for (const w of VEH) for (const n of w.nd) at.set(n, [...(at.get(n) ?? []), w]);
  const dirAt = (w, i) => { const a = nodes.get(w.nd[Math.max(0, i - 1)]), b = nodes.get(w.nd[Math.min(w.nd.length - 1, i + 1)]), l = hyp(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  for (const w of ways.values()) if (w.tags.highway in W) w.nd.forEach((id, i) => { const n = nodes.get(id), k = { stop: 's_stop', give_way: 's_yield' }[n?.tags.highway]; if (!k || !inside(n.x, n.z)) return; let [dx, dz] = dirAt(w, i); if (n.tags.direction ? n.tags.direction === 'backward' : i < w.nd.length / 2 && w.tags.oneway !== 'yes') { dx = -dx; dz = -dz; } const h = half(w); post(k, n.x, n.z, dx, dz, h); if (k === 's_stop') stopL.push([n.x, n.z, dx, dz, h, w.tags.oneway === 'yes']); });
  for (const w of VEH) { if (w.tags.oneway !== 'yes') continue; const e = w.nd.at(-1), s = w.nd[0], cont = (n) => (at.get(n) ?? []).every((q) => q === w || (q.tags.oneway === 'yes' && q.tags.name === w.tags.name)), E = nodes.get(e), A = nodes.get(s); if (!cont(e) && E && inside(E.x, E.z)) { const [dx, dz] = dirAt(w, w.nd.length - 1); post('s_noentry', E.x - dx * 7, E.z - dz * 7, dx, dz, half(w), -1, 1); } if (!cont(s) && A && inside(A.x, A.z)) { const [dx, dz] = dirAt(w, 0); post('s_oneway', A.x + dx * 7, A.z + dz * 7, dx, dz, half(w)); } }
  { const seen = []; for (const w of VEH) if (w.tags.maxspeed === '30') for (const [i, s] of [[0, 1], [w.nd.length - 1, -1]]) { if (s < 0 && w.tags.oneway === 'yes') continue; const n = nodes.get(w.nd[i]); if (!n || !inside(n.x, n.z) || (at.get(n.id ?? w.nd[i]) ?? []).every((q) => q.tags.maxspeed === '30') || seen.some((q) => hyp(q[0] - n.x, q[1] - n.z) < 60)) continue; const [dx, dz] = dirAt(w, i); if (post('s_30', n.x + dx * s * 10, n.z + dz * s * 10, dx * s, dz * s, half(w))) seen.push([n.x, n.z]); } }
  for (const [x, z, dx, dz, h] of zebra) for (const s of [1, -1]) post('s_zebra', x / 100 - dx * s * 1.8, z / 100 - dz * s * 1.8, dx * s, dz * s, h / 100);
  // Geschäfte und Lokale an die nächste Hauswand setzen
  const T = { bakery: 0, pastry: 0, cafe: 1, restaurant: 2, fast_food: 2, pharmacy: 3, herbalist: 3, optician: 4, florist: 5, hairdresser: 6, beauty: 6, cosmetics: 6, clothes: 7, tailor: 7, charity: 7, curtain: 7, jewelry: 7, convenience: 8, greengrocer: 8, variety_store: 8, alcohol: 8, kiosk: 8, yes: 8, pet_grooming: 8, mobile_phone: 8, lottery: 8, pawnbroker: 8, locksmith: 8, bank: 9, butcher: 10, ice_cream: 11, bicycle: 12, copyshop: 13, printer_ink: 13, '3d_printing': 13, travel_agency: 14, bar: 15, pub: 15 };
  const used = []; for (const n of [...nodes.values(), ...[...ways.values()].filter((w) => w.nd.length).map((w) => ({ tags: w.tags, x: pts(w).reduce((a, p) => a + p[0], 0) / pts(w).length, z: pts(w).reduce((a, p) => a + p[1], 0) / pts(w).length }))]) { const k = T[n.tags.shop] ?? T[n.tags.amenity]; if (k === undefined || !inside(n.x, n.z, 4)) continue; const w = 3.6; let b = 15, B = null;
    for (const h of outB) { if (h.c === 'h24' || h.m || h.s === 3) continue; const fl = h.e.split('|')[0], r = h.p[0], c = r.length / 2; for (let i = 0; i < c; i++) { if (fl[i] !== '0' && fl[i] !== '3') continue; const ax = r[i * 2] / 100, az = r[i * 2 + 1] / 100, bx = r[(i * 2 + 2) % r.length] / 100, bz = r[(i * 2 + 3) % r.length] / 100, L = hyp(bx - ax, bz - az); if (L < w + 0.3) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, t0 = Math.max(w / 2 + 0.1, Math.min(L - w / 2 - 0.1, (n.x - ax) * dx + (n.z - az) * dz)), d0 = hyp(ax + dx * t0 - n.x, az + dz * t0 - n.z) + (fl[i] === '3' ? 0 : 5); if (d0 > b) continue;
        for (let q = 0; q < 9; q++) { const t = t0 + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * (w + 0.35); if (t < w / 2 || t > L - w / 2) continue; const x = ax + dx * t, z = az + dz * t, d = d0 + Math.abs(t - t0) * 0.5; if (d >= b || used.some((u) => hyp(u[0] - x, u[1] - z) < w + 0.2) || nearB(x + dz * 0.8, z - dx * 0.8, 0.5) || trees.some((o) => hyp(o[0] - x - dz * 0.7, o[1] - z + dx * 0.7) < 0.7)) continue; b = d; B = [x, z, dz, -dx]; } } }
    if (!B) continue; used.push(B); const a = Math.atan2(B[2], B[3]); shops.push([k, cm(B[0]), cm(B[1]), +a.toFixed(3), cm(w)]);
    if ([1, 2, 11, 15].includes(k) || (B[1] > 330 && (cm(B[0]) + k) % 3 === 0)) for (const o of [1.9, 4]) for (const s of [-1.25, 1.25]) { const X = B[0] + B[2] * o - B[3] * s, Z = B[1] + B[3] * o + B[2] * s; if (roadH(X, Z) || roadH(X + B[2] * 0.9, Z + B[3] * 0.9) || cyF(X, Z) || !sideF(X, Z) || nearB(X, Z, 0.9) || near(X, Z, 1.5) || nearW(X, Z, 0.9)) continue; props.push([k === 11 || (cm(B[0]) + k) % 3 ? 'cafe' : 'cafeS', X, Z, a + (rnd() - 0.5) * 0.5]); } }
  // Mülltonnen am Haus
  outB.forEach((h, q) => { if (h.skip || h.s > 1 || h.c || h.m || rnd() > 0.42) return; const fl = h.e.split('|')[0], r = h.p[0], c = r.length / 2; for (let i = 0; i < c; i++) { const j = (i + q) % c; if (fl[j] !== '0' && fl[j] !== '3') continue; const ax = r[j * 2] / 100, az = r[j * 2 + 1] / 100, bx = r[(j * 2 + 2) % r.length] / 100, bz = r[(j * 2 + 3) % r.length] / 100, L = hyp(bx - ax, bz - az); if (L < 4) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, X = ax + dx * 1.3 + dz * 0.5, Z = az + dz * 1.3 - dx * 0.5; if (!inside(X, Z) || roadH(X, Z) || cyF(X, Z) || nearB(X, Z, 0.36) || near(X, Z, 1.3) || nearW(X, Z, 0.7) || used.some((u) => hyp(u[0] - X, u[1] - Z) < 2.9)) continue; props.push(['wheelie', X, Z, Math.atan2(dz, -dx)]); break; } });
  const bit = (k, x, z, a) => bits.push([k, cm(x), cm(z), +a.toFixed(2)]);
  for (const m of mainRoads) { let q = 0; for (const [x, z, dx, dz] of along(m.p, 31, 9)) { const o = m.half * 0.42 * (q++ % 2 ? 1 : -1), X = x - dz * o, Z = z + dx * o; if (inside(X, Z) && roadH(X, Z) && !zebra.some((c) => hyp(c[0] / 100 - X, c[1] / 100 - Z) < 2.6)) bit(0, X, Z, rnd() * 6); } for (const s of [-1, 1]) for (const [x, z, dx, dz] of along(m.p, 27, 14)) { const o = (m.half - 0.3) * s, X = x - dz * o, Z = z + dx * o; if (inside(X, Z) && roadH(X, Z)) bit(1, X, Z, Math.atan2(dx, dz)); } }
  for (const t of trees) if (inside(t[0], t[1]) && rnd() < (t[2] === 0 ? 0.8 : 0.3)) for (let i = 0; i < (t[2] === 0 ? 2 : 1); i++) { const a = rnd() * 6.28, d = 0.9 + rnd() * 2.2, X = t[0] + Math.sin(a) * d, Z = t[1] + Math.cos(a) * d; if (!nearB(X, Z, 0.7)) bit(2, X, Z, rnd() * 6.28); }
  for (const r of fromC(road)) for (const [x, z, dx, dz] of along([...r, r[0]], 1.5, 0.4)) if (rnd() < 0.42 && inside(x, z)) for (const s of [1, -1]) { const X = x - dz * 0.035 * s, Z = z + dx * 0.035 * s; if (roadH(X, Z)) { bit(3, X, Z, rnd() * 6.28); break; } }
  for (const h of outB) if (h.s < 2 && !h.m && !h.skip) { const r = h.p[0], fl = h.e.split('|')[0]; for (let i = 0; i < r.length / 2; i++) { if (fl[i] !== '0' && fl[i] !== '3') continue; const a = [r[i * 2] / 100, r[i * 2 + 1] / 100], b = [r[(i * 2 + 2) % r.length] / 100, r[(i * 2 + 3) % r.length] / 100]; if (hyp(a[0] - b[0], a[1] - b[1]) > 2) for (const [x, z, dx, dz] of along([a, b], 2.6, 0.7)) if (rnd() < 0.3 && inside(x, z) && sideF(x + dz * 0.1, z - dx * 0.1) && !used.some((u) => hyp(u[0] - x, u[1] - z) < 2)) bit(3, x + dz * 0.08, z - dx * 0.08, rnd() * 6.28); } }
  const cn = {}; for (const p of props) if (p[0].startsWith('s_') || ['cafe', 'cafeS', 'wheelie'].includes(p[0])) cn[p[0]] = (cn[p[0]] || 0) + 1; console.log('Einzelheiten', JSON.stringify(cn), 'Geschäfte', shops.length, 'Kleinkram', bits.length);
}
clock('Einzelheiten');
// ---------- Verkehrs- und Wegenetz (für Autos, Räder, Fußgänger): Kanten zwischen Kreuzungen ----------
const net = {}, cycH = rows(union(layers.cycle)), layersSide = rows(union([...layers.side, ...layers.apron])); {
  const IN = (p) => inside(p[0], p[1], -8), use = new Map(), VEH = (t) => t.highway in W && !(t.tunnel || t.layer < 0) && t.area !== 'yes', CYC = (t) => t.highway === 'cycleway' && !(t.tunnel || t.layer < 0), nid = new Map(), id = (k) => { if (!nid.has(k)) nid.set(k, nid.size); return nid.get(k); };
  const cut = (test) => { const cnt = new Map(), out = []; for (const w of ways.values()) if (test(w.tags)) w.nd.forEach((n, i) => cnt.set(n, (cnt.get(n) || 0) + (i === 0 || i === w.nd.length - 1 ? 2 : 1)));
    for (const w of ways.values()) if (test(w.tags)) { let cur = []; const nd = w.tags.oneway === '-1' ? [...w.nd].reverse() : w.nd, end = () => { if (cur.length > 1) out.push({ w, nd: cur }); cur = []; }; for (const n of nd) { const q = nodes.get(n); if (!q || !IN([q.x, q.z])) { end(); continue; } cur.push(n); if (cnt.get(n) > 1 && cur.length > 1) { end(); cur.push(n); } } end(); } return out; };
  const flat = (nd) => nd.flatMap((n) => { const q = nodes.get(n); return [cm(q.x), cm(q.z)]; });
  net.road = cut(VEH).map(({ w, nd }) => { const t = w.tags, dk = deckWay(t, pts(w)), m = mainRoads.find((q) => q.p[0][0] === pts(w)[0][0] && q.p.length === pts(w).length && q.name === t.name), sig = []; let s = 0; nd.forEach((n, i) => { const q = nodes.get(n), h = q.tags.highway; if (i) { const o = nodes.get(nd[i - 1]); s += hyp(q.x - o.x, q.z - o.z); } if (['traffic_signals', 'stop', 'give_way'].includes(h) && !(i === 0)) sig.push([cm(s), h === 'traffic_signals' ? 0 : 1, (q.tags['traffic_signals:direction'] || q.tags.direction) === 'backward' ? -1 : 1, cm(q.x), cm(q.z)]); }); return { a: id(nd[0]), b: id(nd.at(-1)), p: flat(nd), ...(dk ? { d: 1 } : {}), h: cm(m?.half ?? (dk ? 3.4 : 2.6)), l: m?.lanes ?? 2, o: ['yes', '-1'].includes(t.oneway) ? 1 : 0, c: ['secondary', 'tertiary', 'busway'].includes(t.highway) ? 2 : 1, b2: t.highway === 'busway' ? 1 : 0, s: sig }; });
  const okC = rows(grow(bUnion, 0.8)), busy = (e) => { if (deckWay(e.w.tags, pts(e.w))) return false; let n = 0; for (const [x, z] of along(e.nd.map((k) => { const q = nodes.get(k); return [q.x, q.z]; }), 0.7, 0)) if (nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < 0.5 + (t[2] === 0 ? 0.4 * t[3] : 0.12)) || nb(props, x, z, 1).some((q) => hyp(q[1] - x, q[2] - z) < 0.5) || nb(cars, x, z).some((q) => hyp(q[0] - x, q[1] - z) < 1.3) || nearW(x, z, 0.4) || okC(x, z)) n++; return n > 0; }; net.bike = cut(CYC).filter((e) => !busy(e)).filter((e) => deckWay(e.w.tags, pts(e.w)) || !e.nd.some((n) => { const q = nodes.get(n); return okC(q.x, q.z); })).map(({ w, nd }) => ({ a: id('c' + nd[0]), b: id('c' + nd.at(-1)), p: flat(nd), ...(deckWay(w.tags, pts(w)) ? { d: 1 } : {}), o: w.tags.oneway === 'yes' ? 1 : 0 }));
  net.stop = [...nodes.values()].filter((n) => n.tags.highway === 'bus_stop' && inside(n.x, n.z)).map((n) => [cm(n.x), cm(n.z)]);
  // Ampelmasten am rechten Straßenrand
  net.lights = []; for (const e of net.road) for (const g of e.s) if (g[1] === 0) { let b = 1e9, d = [1, 0]; for (let i = 2; i < e.p.length; i += 2) { const q = segDist(g[3] / 100, g[4] / 100, [e.p[i - 2] / 100, e.p[i - 1] / 100], [e.p[i] / 100, e.p[i + 1] / 100]), l = hyp(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]); if (q < b) { b = q; d = [((e.p[i] - e.p[i - 2]) / l) * g[2], ((e.p[i + 1] - e.p[i - 1]) / l) * g[2]]; } }
    let X, Z; for (const o of [0.6, 1, 1.6, 2.4, 3.2]) { X = g[3] / 100 - d[1] * (e.h / 100 + o); Z = g[4] / 100 + d[0] * (e.h / 100 + o); if (!roadH(X, Z) && !nearB(X, Z, 0.4) && !nb(trees, X, Z).some((t) => hyp(t[0] - X, t[1] - Z) < 0.8)) break; } g[5] = net.lights.length; const a = +Math.atan2(-d[0], -d[1]).toFixed(2); net.lights.push([cm(X), cm(Z), a]); props.push(['signal', X, Z, a]); }
  // Gehlinien: eingetragene Wege + errechnete Gehsteige längs der Straßen
  const bF = rows(grow(sub(bUnion, passPoly), 0.45)), blockT = (x, z, d) => nb(trees, x, z).some((t) => hyp(t[0] - x, t[1] - z) < d + (t[2] === 0 ? 0.35 * t[3] : 0.1)), hit = (x, z, road) => !inside(x, z, 3) || bF(x, z) || (road && roadH(x, z)) || blockT(x, z, 0.45) || nearW(x, z, 0.35) || nb(props, x, z, 1).some((q) => hyp(q[1] - x, q[2] - z) < (q[0].startsWith('cafe') ? 1.15 : 0.55)), walk = [];
  const seg = (l, road, min) => { let cur = []; const end = () => { if (cur.length * 1.5 >= min) { const o = [cur[0]]; for (let i = 1; i < cur.length - 1; i++) { const a = o.at(-1), b = cur[i + 1]; if (segDist(cur[i][0], cur[i][1], a, b) > 0.08) o.push(cur[i]); } o.push(cur.at(-1)); walk.push(o); } cur = []; }; for (const [x, z] of along(l, 1.5, 0.05)) hit(x, z, road) ? end() : cur.push([x, z]); end(); };
  for (const w of ways.values()) { const t = w.tags; if (!['footway', 'path', 'pedestrian', 'steps'].includes(t.highway) || t.area === 'yes' || t.tunnel === 'yes' || t.layer < 0) continue; const p = pts(w); if (deckWay(t, p)) { if (t.highway === 'footway') walk.push(Object.assign(p.map((q) => [...q]), { d: 1 })); continue; } if (p.length > 1) seg(p, false, 3); }
  for (const m of mainRoads) for (const sd of [-1, 1]) { let best = 0, bo = 0; for (let o = m.half + 0.7; o < m.half + 8.5; o += 0.4) { const n = along(shift(m.p, o * sd), 3).filter(([x, z]) => !hit(x, z, true) && hardH(x, z) + layersSide(x, z)).reduce((q, [x, z]) => q + (cycH(x, z) ? 0.45 : 1), 0); if (n > best * 1.05) { best = n; bo = o; } } if (best > 3) seg(shift(m.p, bo * sd), true, 9); }
  walk.sort((a, b) => (b.d ?? 0) - (a.d ?? 0)); net.deck = walk.filter((l) => l.d).length; net.walk = walk.map(P2); net.bench = props.filter((p) => p[0] === 'bench').map((p) => [cm(p[1]), cm(p[2]), +p[3].toFixed(2)]);
  console.log('Netz: Straßenkanten', net.road.length, 'Radkanten', net.bike.length, 'Gehlinien', walk.length, Math.round(walk.reduce((a, l) => a + l.reduce((b, p, i) => b + (i ? hyp(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0), 0)) + ' m', 'Ampeln', net.lights.length, 'KB', Math.round(JSON.stringify(net).length / 1024));
}
// Zebrastreifen, Leit- und Parklinien als fertige Striche: art (0 Zebra, 1 Leitlinie, 2 Parkfeld), x, z, dx, dz
const dash = []; { const roadF = rows(road);
  for (const [x, z, dx, dz, h] of zebra) for (let o = -h / 100 + 0.4; o <= h / 100 - 0.2; o += 1) { const px = x / 100 - dz * o, pz = z / 100 + dx * o; if (roadF(px, pz)) dash.push([0, cm(px), cm(pz), dx, dz]); }
  // Haltelinien vor Ampeln und Stoppschildern
  for (const e of net.road) for (const g of e.s) if (g[1] === 0) { let b = 1e9, d = [1, 0]; for (let i = 2; i < e.p.length; i += 2) { const q = segDist(g[3] / 100, g[4] / 100, [e.p[i - 2] / 100, e.p[i - 1] / 100], [e.p[i] / 100, e.p[i + 1] / 100]), l = hyp(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]); if (q < b) { b = q; d = [((e.p[i] - e.p[i - 2]) / l) * g[2], ((e.p[i + 1] - e.p[i - 1]) / l) * g[2]]; } } stopL.push([g[3] / 100, g[4] / 100, d[0], d[1], e.h / 100, !!e.o]); }
  for (const [x, z, dx, dz, h, one] of stopL) for (const o of one ? [-0.5, 0.5] : [0.5]) for (const w of [-0.22, 0.22]) { const X = x - dx * 2.7 - dz * h * (o + w), Z = z - dz * 2.7 + dx * h * (o + w); if (roadF(X, Z)) dash.push([3, cm(X), cm(Z), +dx.toFixed(3), +dz.toFixed(3)]); }
  const busy = (x, z, own) => mk.some((o) => { if (o === own || o[0] !== 1 || (hyp(o[1] - own[1], o[2] - own[2]) < 1500 && own[0] === 2)) return false; for (const i of [1, o.length - 2]) if (hyp(o[i] / 100 - x, o[i + 1] / 100 - z) < 8) return true; return false; });
  for (const m of mk) { let next = 1, s = 0; for (let i = 3; i + 1 < m.length; i += 2) { const ax = m[i - 2] / 100, az = m[i - 1] / 100, l = hyp(m[i] / 100 - ax, m[i + 1] / 100 - az), dx = (m[i] / 100 - ax) / l, dz = (m[i + 1] / 100 - az) / l; while (next < s + l) { const t = next - s, x = ax + dx * t, z = az + dz * t; if (roadF(x, z) && !busy(x, z, m) && !zebra.some((c) => hyp(c[0] / 100 - x, c[1] / 100 - z) < 4)) dash.push([m[0], cm(x), cm(z), +dx.toFixed(3), +dz.toFixed(3)]); next += m[0] === 1 ? 6 : 5.7; } s += l; } } }

clock('Netz');
// ---------- Ausgabe: base.json (klein, immer geladen) + eine Datei je Kachel (wird nachgeladen) ----------
const TILE = 120, tiles = new Map(), tk = (x, z) => Math.floor(x / TILE) + '_' + Math.floor(z / TILE);
const at = (x, z) => { const k = tk(x, z); let t = tiles.get(k); if (!t) tiles.set(k, (t = {})); return t; };
const lay = (name, list, pos) => { for (const e of list) { const [x, z] = pos(e); (at(x / 100, z / 100)[name] ??= []).push(e); } };
const areaC = (r) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(a / 2e4); }, mid = (r) => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; } return [(x * 2) / r.length, (z * 2) / r.length]; };
const ponds = ground.water.filter((p) => areaC(p[0]) > 400); ground.water = ground.water.filter((p) => !ponds.includes(p));
{ // Bodenflächen an den Kachelgrenzen schneiden (1 cm Überlappung gegen Ritzen)
  const expT = (paths) => tree(Clip.Clipper.CleanPolygons(paths, 0.012 * S).filter((p) => p.length > 2)).filter((e) => Math.abs(Clip.Clipper.Area(e.outer)) > 0.003 * S * S).map((e) => [e.outer, ...e.holes].map((r) => r.flatMap((p) => [Math.round(p.X / 10), Math.round(p.Y / 10)])));
  const toP = (p) => p.map((r, i) => { const o = []; for (let k = 0; k < r.length; k += 2) o.push({ X: r[k] * 10, Y: r[k + 1] * 10 }); if (Clip.Clipper.Orientation(o) !== (i === 0)) o.reverse(); return o; });
  for (const [k, polys] of Object.entries(ground)) for (const p of polys) { const r = p[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } const T = TILE * 100, i0 = Math.floor((x0 + 2) / T), i1 = Math.floor((x1 - 2) / T), j0 = Math.floor((z0 + 2) / T), j1 = Math.floor((z1 - 2) / T);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const t = at((i + 0.5) * TILE, (j + 0.5) * TILE); t.ground ??= {}; const q = i0 === i1 && j0 === j1 ? [p] : expT(inter(toP(p), [rect(i * TILE - 0.01, j * TILE - 0.01, (i + 1) * TILE + 0.01, (j + 1) * TILE + 0.01)])).flatMap((e) => split(e, 0)); if (q.length) (t.ground[k] ??= []).push(...q); } }
}
const P0 = (e) => [e[0], e[1]], P1 = (e) => [e[1], e[2]];
// Pfosten, die der Bus beim Abbiegen streifen würde, vom Bordstein wegrücken: [x, z, Richtung, Weg] aus scripts/pruef-bus.js
// Torflügel ragte in den Radweg: nach innen öffnen
for (const g of gates) if (hyp(g[0] - 22151, g[1] - 5284) < 60) g[2] = 0;
for (const [x, z, nx, nz, d] of [[-54.39, 612.74, -0.74, -0.67, 0.45], [-653.89, 57.75, -0.25, 0.97, 0.4], [-661.32, 49.44, 0.25, -0.97, 0.35], [-40.43, 580.34, 1, -0.08, 0.45], [-300.08, 682.47, -0.13, 0.99, 0.7], [-450.06, 690.37, 1, -0.1, 0.55], [-450.21, 694.22, -0.3, 0.95, 1.25], [-445.39, 687.44, -0.12, 0.99, 0.8], [-40.96, 639.32, -0.46, 0.89, 0.65], [-1.68, 170.59, -0.15, -0.99, 0.55], [-673.67, 184.16, -0.6, 0.8, 1.5], [108.93, 55.65, -0.44, -0.9, 0.5], [108.14, 55.65, -0.44, -0.9, 0.5], [112.29, 63.5, -0.61, 0.79, 0.75], [-648.74, 54.69, 0, -1, 0.4], [-649.03, 61.8, -0.71, 0.71, 0.6], [250.1, 48.1, -0.8, -0.6, 0.9]]) { const p = props.find((q) => hyp(q[1] - x, q[2] - z) < 0.08); if (p) { p[1] += nx * d; p[2] += nz * d; } else console.log('Pfosten fehlt', x, z); }
// Parkende Autos nicht auf Radwegen
for (let i = cars.length - 1; i >= 0; i--) { const [X, Z, a] = cars[i], C = Math.cos(a), N = Math.sin(a); if (net.bike.some((r) => { const p = r.p || r; for (let j = 2; j < p.length; j += 2) { const ax = p[j - 2] / 100, az = p[j - 1] / 100, dx = p[j] / 100 - ax, dz = p[j + 1] / 100 - az, n = Math.ceil(hyp(dx, dz) / 0.3) || 1; if (Math.abs(ax - X) + Math.abs(az - Z) > 10 + hyp(dx, dz)) continue; for (let k = 0; k <= n; k++) { const x = ax + (dx * k) / n - X, z = az + (dz * k) / n - Z; if (hyp(Math.max(0, Math.abs(x * C - z * N) - 0.9), Math.max(0, Math.abs(x * N + z * C) - 2.2)) < 0.45) return true; } } return false; })) cars.splice(i, 1); }
// Stufen enden vor Radweg und Fahrbahn (volle Breite), sonst liegen sie als Platte darin
{ const way = rows(union([...layers.cycle, ...road])); let n = 0; for (const l of stepOut) for (const end of [0, 1]) { const at0 = () => { const m = l.length, i = end ? m - 2 : 0, j = end ? m - 4 : 2; return [l[i] / 100, l[i + 1] / 100, l[j] / 100, l[j + 1] / 100, i]; }; const [x, z, u, v, i] = at0(), L = hyp(u - x, v - z), dx = (u - x) / L, dz = (v - z) / L, bad = (d) => [-1.1, -0.55, 0, 0.55, 1.1].some((s) => way(x + dx * d - dz * s, z + dz * d + dx * s)); let d = 0; for (let q = 0; q < L - 0.9 && q < 6; q += 0.1) if (bad(q)) d = q + 0.15; if (d && d < L - 0.6) { l[i] = Math.round((x + dx * d) * 100); l[i + 1] = Math.round((z + dz * d) * 100); n++; } } console.log('Stufen gekürzt', n); }
lay('shops', shops, P1); lay('bits', bits, P1); lay('buildings', outB.filter((o) => !o.skip), (b) => mid(b.p[0])); lay('trees', trees.map((t) => [cm(t[0]), cm(t[1]), t[2], cm(t[3])]), P0); lay('cars', cars.map((c) => [cm(c[0]), cm(c[1]), +c[2].toFixed(2)]), P0); lay('walls', walls, (w) => { const i = 2 + 2 * Math.floor((w.length - 2) / 4); return [w[i], w[i + 1]]; }); lay('gates', gates, P0); lay('bridges', bridges.map((b) => [cm(b[0]), cm(b[1]), +b[2].toFixed(2), cm(b[3])]), P0); lay('stairs', stepOut, P0); lay('pitches', goals, (g) => g.c ?? mid(g.p[0])); lay('pav', pav, P0); lay('fountains', fromC(fountains).map(P2), P0); lay('jets', [...nodes.values()].filter((n) => n.tags.amenity === 'fountain' && inside(n.x, n.z)).map((n) => [cm(n.x), cm(n.z)]), P0); lay('dash', dash, P1);
const riverR = fromC(inter(union(ways.size ? relPolys(rels.find((r) => r.id === '1017069')) : []), [rect(X0 - 400, 500, X1 + 400, 1100)]))[0], river = (x) => { x = Math.max(X0 - 150, Math.min(X1 + 150, x)); let a = 1e9, b = -1e9; for (let i = 0; i < riverR.length; i++) { const p = riverR[i], q = riverR[(i + 1) % riverR.length]; if (p[0] > x === q[0] > x) continue; const z = p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]); a = Math.min(a, z); b = Math.max(b, z); } return [a, b]; };
const pondY = ponds.map((p) => { const [x, z] = mid(p[0]).map((v) => v / 100); return z > 500 ? RIVER : z > -200 ? undefined : (z > -775 ? 295 : z > -960 ? 299 : 304) - ZERO; });
const flats = ponds.map((p, i) => { const r = p.map((q) => { const o = []; for (let k = 0; k < q.length; k += 2) o.push([q[k] / 100, q[k + 1] / 100]); return o; }), L = [...r[0], r[0][0]]; return { y: pondY[i], d: (x, z) => (inPoly([r[0]], x, z) ? 0 : lineDist(x, z, L)) }; }).filter((f) => f.y !== RIVER);
// Brückenköpfe: Fahrbahnhöhe Nord und Süd (geschätzt nach dem Gelände dahinter)
const HEAD = { stari: [271.5, 268], titov: [270.5, 265.5], zelez: [263.5, 260.5], brv: [251, 251] }, dk = (k) => HEAD[k].map((v) => +(v - ZERO).toFixed(2));
const R = relief([X0, Z0, X1, Z1], river, flats, [[-55, 700, 12, dk('titov')[0] - 5.8, 30, 25], [-53, 662, 16, dk('titov')[0], 24, 22], [-431, 718, 12, dk('stari')[0], 12, 16], [-436, 997, 17.5, dk('stari')[1], 20, 16], [-80, 990, 18.5, dk('titov')[1], 20, 20], [287, 768, 14.5, dk('zelez')[0], 24, 5], [278, 1036, 14.5, dk('zelez')[1], 20, 12]], inForest), HT = sampler(R);
{ let k = 0; pondY.forEach((y, i) => { if (y !== RIVER) pondY[i] = flats[k++].y; }); }
{ const [rn, rs] = [(x) => river(x)[0], (x) => river(x)[1]], pairs = [...mainRoads.map((m) => m.p), ...serviceRoads].flatMap((l) => { const a = [...along(l, 4, 0), l.at(-1)].filter((p) => inside(p[0], p[1], -20)); return a.slice(1).map((q, i) => [a[i], q]).filter(([a, b]) => hyp(a[0] - b[0], a[1] - b[1]) > 0.7); });
  ease(R, pairs, 0.13, (x, z) => (z > rn(x) - 9 && z < rs(x) + 9) || flats.some((f) => f.d(x, z) < 13) || (Math.abs(x + 53) < 20 && z > 650 && z < 678) || (Math.abs(x + 431) < 15 && z > 706 && z < 731) || (Math.abs(x + 435) < 18 && z > 977) || (Math.abs(x + 80) < 19 && z > 971) || (Math.abs(x - 286) < 14 && z > 757 && z < 783) || (Math.abs(x - 278) < 14 && z > 1021 && z < 1046) || hyp(x - 14, z + 18) < 60); }
facet(R, 0.18, (x, z) => flats.some((f) => f.d(x, z) < 14) || DECK.some((d) => [d.a, d.b].some((p) => hyp(p[0] - x, p[1] - z) < 40)) || z > river(x)[0] - 9 && z < river(x)[1] + 9);
{ let g = 0; for (const m of mainRoads) for (const [x, z, dx, dz] of along(m.p, 8)) g = Math.max(g, Math.abs(HT(x + dx * 4, z + dz * 4) - HT(x - dx * 4, z - dz * 4)) / 8); console.log('Höhen', Math.min(...R.H).toFixed(1), Math.max(...R.H).toFixed(1), 'steilste Straße', (g * 100).toFixed(0) + ' %', 'Teiche', pondY.join()); }
const rel = { x0: R.x0, z0: R.z0, w: R.w, h: R.h, c: R.c, d: Array.from(R.H, (v) => Math.round(v * 1000)).map((v, i, a) => v - (i % R.w ? a[i - 1] : i ? a[i - R.w] : 0)) };
// ---------- Höfe: umschlossene Hofflächen erkennen, Wände und Mitte ausstatten, zwölf Fundstücke an gut erreichbaren Stellen (courts.ts) ----------
const nooks = []; {
  const t0 = Date.now(), h3 = (x, z, k) => { let h = Math.floor(hash(`${k}${Math.round(x * 10)}_${Math.round(z * 10)}`) * 4294967296); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, solidB = (x, z) => bAt(x, z).some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inPoly(q.rings, x, z)), DR = [...doors.values()];
  const wallB = (x, z) => { let n = 0; for (let i = 0; i < 16; i++) { const c = Math.cos(i * 0.3927), s = Math.sin(i * 0.3927); for (let d = 1; d < 27; d += 1.6) if (solidB(x + c * d, z + s * d)) { n++; break; } } return n; };
  const bad = (x, z) => hard(x, z) || roadH(x, z) || solidB(x, z) || nearW(x, z, 0.25), taken = [], open = (x, z, r) => !taken.some((q) => hyp(q[0] - x, q[1] - z) < q[2] + r) && !nb(props, x, z, 1).some((p) => hyp(p[1] - x, p[2] - z) < r + 0.7) && !nb(trees, x, z, 1).some((t) => hyp(t[0] - x, t[1] - z) < r + 0.45) && !cars.some((c) => Math.abs(c[0] - x) < 5 && hyp(c[0] - x, c[1] - z) < r + 2.2) && !DR.some((d) => Math.abs(d[0] - x) < 5 && hyp(d[0] - x, d[1] - z) < r + 1.3) && !shops.some((o) => Math.abs(o[1] / 100 - x) < 5 && hyp(o[1] / 100 - x, o[2] / 100 - z) < r + 2);
  /** Rechteck an der Wand (Mitte m, Wandrichtung d, nach außen n) frei? */ const fits = (x, z, dx, dz, nx, nz, hl, dep) => { if (!inside(x, z, 4) || !open(x + nx * dep * 0.5, z + nz * dep * 0.5, Math.max(0.5, hl * 0.8))) return false; for (let u = -hl; u <= hl + 0.01; u += hl / 3) { for (const v of [0.3, dep * 0.6, dep + 0.25]) if (bad(x + dx * u + nx * v, z + dz * u + nz * v)) return false; if (!solidB(x + dx * u - nx * 0.12, z + dz * u - nz * 0.12)) return false; } const g = [-hl, 0, hl].map((u) => HT(x + dx * u, z + dz * u)); return Math.max(...g) - Math.min(...g) < 0.3 * hl; };
  const put = (k, x, z, a, r) => { props.push([k, x, z, a]); taken.push([x, z, r]); for (let i = plants.length - 1; i >= 0; i--) if (Math.abs(plants[i][1] / 100 - x) < r + 0.3 && Math.abs(plants[i][2] / 100 - z) < r + 0.3) plants.splice(i, 1); };
  const spots = []; for (const h of outB) { if (h.skip || h.m || h.c || h.s === 3) continue; h.e.split('|').forEach((fl, q) => { const r = h.p[q], n = r.length / 2; for (let i = 0; i < n; i++) { if (fl[i] !== '0') continue; const ax = r[i * 2] / 100, az = r[i * 2 + 1] / 100, bx = r[(i * 2 + 2) % r.length] / 100, bz = r[(i * 2 + 3) % r.length] / 100, L = hyp(bx - ax, bz - az); if (L < 2.6) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz, nz = -dx; if (!inside(ax, az, 6) || (ax > -52 && ax < -6 && az > -98 && az < -8)) continue; for (let t = 1.3; t < L - 1.2; t += 2.9) { const x = ax + dx * t, z = az + dz * t; if (bad(x + nx * 0.5, z + nz * 0.5) || bad(x + nx * 1.6, z + nz * 1.6)) continue; const e = wallB(x + nx * 2.2, z + nz * 2.2); if (e >= 9) spots.push({ x, z, dx, dz, nx, nz, e, t, L }); } } }); }
  /** Fußweg der Katze vom Hof zur nächsten Straße (Raster 0,6 m) */ const reach = (x, z) => { const C = 0.6, seen = new Set(['0_0']); let q = [[0, 0]], n = 0; for (let st = 0; q.length && st < 170 && n < 26000; st++) { const w = []; for (const [i, j] of q) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = u + '_' + v; if (seen.has(k)) continue; seen.add(k); n++; const X = x + u * C, Z = z + v * C; if (nearB(X, Z, 0.16) || waterR.length && layers.water.length && hardWater(X, Z)) continue; if (roadH(X, Z)) return st * C; w.push([u, v]); } q = w; } return 0; };
  const hardWater = rows(union(layers.water)), near = (s) => Math.min(hyp(s.x, s.z), hyp(s.x + 420, s.z - 560), hyp(s.x + 700, s.z - 520) + 60);
  const rank = spots.filter((s) => near(s) < 430 && s.e >= 11).map((s) => ({ ...s, v: s.e * 1.0 - near(s) / 90 + h3(s.x, s.z, 'n') * 2 })).sort((a, b) => b.v - a.v);
  for (const s of rank) { if (nooks.length >= 12) break; if (nooks.some((o) => hyp(o[0] - s.x, o[1] - s.z) < 70) || !fits(s.x, s.z, s.dx, s.dz, s.nx, s.nz, 1.15, 0.9)) continue; const g = [-0.9, 0.9].map((u) => HT(s.x + s.dx * u, s.z + s.dz * u)); if (Math.abs(g[0] - g[1]) > 0.12) continue; const w = reach(s.x + s.nx * 1.4, s.z + s.nz * 1.4); if (!w) continue; nooks.push([s.x, s.z, Math.atan2(s.nx, s.nz), w, s.e]); taken.push([s.x, s.z, 1.5]); }
  nooks.sort((a, b) => hyp(a[0], a[1]) - hyp(b[0], b[1])); taken.length = 0; ['nest', 'tub', 'moped', 'gnome', 'boat', 'igel', 'teddy', 'sew', 'cart', 'chess', 'bowl', 'horn'].forEach((k, i) => nooks[i] && put('n_' + k, nooks[i][0], nooks[i][1], nooks[i][2], 1.5));
  const cnt = {}, KIND = [['h_wood', 1.65, 0.6, 1.5], ['h_bike', 1.0, 0.75, 1.1], ['h_cellar', 1.5, 0.12, 1.2], ['h_barrel', 0.95, 0.65, 1.0], ['h_pots', 1.05, 0.55, 1.0], ['h_crates', 1.15, 0.65, 1.1], ['h_hutch', 0.85, 0.75, 1.0], ['wheelie', 0.7, 0.4, 0.8]], WT = [0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 7], MID = [['h_line', 2.3], ['h_beat', 1.4], ['h_bed', 1.6], ['h_shed', 1.7], ['h_line', 2.3], ['h_bed', 1.6]], add = (k) => (cnt[k] = (cnt[k] || 0) + 1);
  // Hofmitte zuerst: braucht freien Kreis
  for (const s of spots) { const u = h3(s.x, s.z, 'm'); if (u > 0.34 || s.e < 10) continue; const [k, r] = MID[Math.floor(h3(s.x, s.z, 'k') * MID.length)], shed = k === 'h_shed', d = shed ? 1.45 : 3.2 + h3(s.x, s.z, 'd') * 2.2, x = s.x + s.nx * d, z = s.z + s.nz * d; if (!inside(x, z, 6) || taken.some((q) => q[3] === k && hyp(q[0] - x, q[1] - z) < 26) || taken.some((q) => q[3] && hyp(q[0] - x, q[1] - z) < 7) || !open(x, z, r) || nearB(x, z, shed ? 0.9 : r + 0.7) || nearW(x, z, r) || [0, 1, 2, 3, 4, 5, 6, 7].some((i) => { const X = x + Math.cos(i * 0.785) * r * 0.9, Z = z + Math.sin(i * 0.785) * r * 0.9; return hard(X, Z) || roadH(X, Z); })) continue; const g = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => HT(x + a * r * 0.7, z + b * r * 0.7)); if (Math.max(...g) - Math.min(...g) > (k === 'h_bed' || shed ? 0.16 : 0.3)) continue; put(k, x, z, Math.atan2(s.nx, s.nz) + (shed ? 0 : (h3(s.x, s.z, 'a') - 0.5) * 0.3), r); taken.at(-1)[3] = k; add(k); }
  for (const s of spots) { if (h3(s.x, s.z, 'w') > 0.44) continue; const [k, hl, dep, r] = KIND[WT[Math.floor(h3(s.x, s.z, 'i') * WT.length)]]; if (s.t < hl + 0.15 || s.L - s.t < hl + 0.15 || taken.some((q) => q[4] === k && hyp(q[0] - s.x, q[1] - s.z) < 6.5) || !fits(s.x, s.z, s.dx, s.dz, s.nx, s.nz, hl, dep)) continue; const w = k === 'wheelie' ? 0.5 : 0.01; put(k, s.x + s.nx * w, s.z + s.nz * w, Math.atan2(s.nx, s.nz), r); taken.at(-1)[4] = k; add(k); }
  console.log('Höfe: Wandstellen', spots.length, JSON.stringify(cnt), 'Fundstücke', JSON.stringify(nooks.map((n) => [Math.round(n[0]), Math.round(n[1]), 'Weg ' + Math.round(n[3]) + ' m', n[4]])), Math.round((Date.now() - t0) / 1000) + ' s');
}
// ---------- Straßenleben: Blumenkübel und Aufsteller vor Geschäften, Bänke auf Plätzen, Fahrradständer, Briefkästen, Hydranten, Altstadtlaternen; Straßenschilder an Hausecken ----------
const signs = []; {
  const h4 = (x, z, k) => { let h = Math.floor(hash(`s${k}${Math.round(x * 10)}_${Math.round(z * 10)}`) * 4294967296); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, cyH = rows(union(layers.cycle)), floor = rows(union([...layers.side, ...layers.apron, ...layers.pave, ...layers.sett])), DR = [...doors.values()], cnt = {};
  const busy = (x, z, r) => nb(props, x, z, 1).some((p) => hyp(p[1] - x, p[2] - z) < r + 0.55) || nb(trees, x, z, 1).some((t) => hyp(t[0] - x, t[1] - z) < r + 0.5) || DR.some((d) => Math.abs(d[0] - x) < 4 && hyp(d[0] - x, d[1] - z) < r + 1.1) || cars.some((c) => Math.abs(c[0] - x) < 5 && hyp(c[0] - x, c[1] - z) < r + 2.2) || plants.some((p) => Math.abs(p[1] / 100 - x) < r && Math.abs(p[2] / 100 - z) < r);
  /** frei: r = Halbmesser, (nx, nz) weg von der Wand, clear = so breit bleibt der Weg davor */ const ok = (x, z, r, nx, nz, clear, wall = r) => { if (!inside(x, z, 4) || !floor(x, z) || busy(x, z, r) || nearB(x, z, wall) || nearW(x, z, r + 0.1) || zebra.some((c) => hyp(c[0] / 100 - x, c[1] / 100 - z) < r + 3)) return false; for (let i = 0; i < 8; i++) { const X = x + Math.cos(i * 0.785) * (r + 0.1), Z = z + Math.sin(i * 0.785) * (r + 0.1); if (roadH(X, Z) || cyH(X, Z)) return false; } for (let d = r + 0.3; d <= r + clear; d += 0.3) if (roadH(x + nx * d, z + nz * d) || cyH(x + nx * d, z + nz * d) || nearB(x + nx * d, z + nz * d, 0.1) || nearW(x + nx * d, z + nz * d, 0.1)) return false; const g = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => HT(x + a * r, z + b * r)); return Math.max(...g) - Math.min(...g) < 0.22 * (r + 0.4); };
  const put = (k, x, z, a) => { props.push([k, x, z, a]); cnt[k] = (cnt[k] || 0) + 1; };
  for (const [k, X, Z, a, w] of shops) { const x = X / 100, z = Z / 100, nx = Math.sin(a), nz = Math.cos(a), dx = nz, dz = -nx, at = (u, v) => [x + dx * u + nx * v, z + dz * u + nz * v], t = h4(x, z, 'a') < 0.5 ? 'tubA' : 'tubB';
    if (h4(x, z, 't') < 0.62) for (const u of [-1.5, 2.12]) { const [p, q] = at(u, 0.42); if (ok(p, q, 0.28, nx, nz, 1.3, 0.3)) put(t, p, q, a); }
    if ([0, 1, 2, 5, 11, 15].includes(k) && h4(x, z, 'm') < 0.7) { const [p, q] = at(-0.4, 1.05); if (ok(p, q, 0.34, nx, nz, 1.1)) put('menu', p, q, a + (h4(x, z, 'n') - 0.5) * 0.5); }
    if (h4(x, z, 'b') < 0.16) { const [p, q] = at(3.2, 0.75); if (ok(p, q, 1.05, nx, nz, 1.3, 0.4)) put('bikes', p, q, a); }
    // Kübel fassen den Gastgarten ein
    const T = nb(props, x, z, 1).filter((p) => (p[0] === 'cafe' || p[0] === 'cafeS') && hyp(p[1] - x, p[2] - z) < 5.2); if (T.length > 1) for (const [u, v] of [[-2.7, 4.9], [2.7, 4.9], [-2.7, 1.6]]) { const [p, q] = at(u, v); if (ok(p, q, 0.28, nx, nz, 1.2)) put('tubA', p, q, a); } }
  // Bänke mit Blumenkästen und Briefkästen an breiten Gehsteigen und Plätzen, mit dem Rücken zur Hauswand
  const seats = [], posts = props.filter((p) => p[0] === 'post').map((p) => [p[1], p[2]]); for (const h of outB) { if (h.skip || h.m || h.c || h.s === 3) continue; h.e.split('|').forEach((fl, q) => { const r = h.p[q], n = r.length / 2; for (let i = 0; i < n; i++) { if (fl[i] !== '0' && fl[i] !== '3') continue; const ax = r[i * 2] / 100, az = r[i * 2 + 1] / 100, bx = r[(i * 2 + 2) % r.length] / 100, bz = r[(i * 2 + 3) % r.length] / 100, L = hyp(bx - ax, bz - az); if (L < 5) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz, nz = -dx; for (let t = 2; t < L - 1.8; t += 1.7) { const x = ax + dx * t, z = az + dz * t, a = Math.atan2(nx, nz); if (shops.some((o) => hyp(o[1] / 100 - x, o[2] / 100 - z) < 3.6)) continue;
      if (!posts.some((p) => hyp(p[0] - x, p[1] - z) < 170) && ok(x + nx * 0.24, z + nz * 0.24, 0.24, nx, nz, 1.6, 0.05)) { put('post', x + nx * 0.24, z + nz * 0.24, a); posts.push([x, z]); continue; }
      if (!seats.some((p) => hyp(p[0] - x, p[1] - z) < 38) && shops.some((o) => hyp(o[1] / 100 - x, o[2] / 100 - z) < 45) && ok(x + nx * 0.42, z + nz * 0.42, 1.3, nx, nz, 2.6, 0.1)) { put('seat', x + nx * 0.42, z + nz * 0.42, a); seats.push([x, z]); } } } }); }
  const hy = props.filter((p) => p[0] === 'hydrant').map((p) => [p[1], p[2]]); for (const m of mainRoads) for (const s of [1, -1]) for (const [x, z, dx, dz] of along(m.p, 9, 5)) for (const o of [0.35, 0.6]) { const X = x - dz * (m.half + o) * s, Z = z + dx * (m.half + o) * s; if (hy.some((p) => hyp(p[0] - X, p[1] - Z) < 115) || roadH(X, Z) || !ok(X, Z, 0.14, -dz * s, dx * s, 1.1)) continue; put('hydrant', X, Z, Math.atan2(dz * s, -dx * s)); hy.push([X, Z]); }
  // Altstadt: niedrige Laternen statt Peitschenmasten auf Plätzen und in schmalen Gassen
  for (const p of props) if (p[0] === 'lamp' && p[1] > -760 && p[1] < -120 && p[2] > 380 && p[2] < 860) { let half = 0; for (const m of mainRoads) if (lineDist(p[1], p[2], m.p) < m.half + 6) half = Math.max(half, m.half); if (half < 3.1) { p[0] = 'lampo'; cnt.lampo = (cnt.lampo || 0) + 1; } }
  // Straßenschild: an Kreuzungen und Enden jeder benannten Straße das nächste Hauseck, Tafel zur Straße
  const names = [...new Set(streets.map((s) => s[0]))], E = []; for (const h of outB) { if (h.skip || h.m || h.c || h.s === 3) continue; const r = h.p[0], fl = h.e.split('|')[0], n = r.length / 2; for (let i = 0; i < n; i++) { if (fl[i] !== '0' && fl[i] !== '3') continue; const ax = r[i * 2] / 100, az = r[i * 2 + 1] / 100, bx = r[(i * 2 + 2) % r.length] / 100, bz = r[(i * 2 + 3) % r.length] / 100, L = hyp(bx - ax, bz - az); if (L > 4) for (const t of [1.0, L - 1.0]) E.push([ax + ((bx - ax) * t) / L, az + ((bz - az) * t) / L, (bz - az) / L, -(bx - ax) / L]); } }
  for (const s of streets) { const id = names.indexOf(s[0]), P = []; for (let i = 1; i < s.length; i += 2) P.push([s[i], s[i + 1]]); const K = [P[0], P.at(-1)]; for (const o of streets) if (o[0] !== s[0]) for (let i = 1; i < o.length; i += 2) if (P.some((p) => hyp(p[0] - o[i], p[1] - o[i + 1]) < 3)) K.push([o[i], o[i + 1]]);
    for (const [x, z] of K) { let b = 26, B = null; for (const e of E) { const d = hyp(e[0] - x, e[1] - z); if (d >= b || !inside(e[0], e[1], 3)) continue; const l = lineDist(e[0], e[1], P), l2 = lineDist(e[0] + e[2] * 2, e[1] + e[3] * 2, P); if (l > 17 || l - l2 < 1.5 || signs.some((q) => hyp(q[1] - e[0], q[2] - e[1]) < (q[0] === id ? 34 : 0.8)) || nearB(e[0] + e[2] * 0.7, e[1] + e[3] * 0.7, 0.4) || shops.some((o) => hyp(o[1] / 100 - e[0], o[2] / 100 - e[1]) < 2.6)) continue; b = d; B = e; } if (B) signs.push([id, B[0], B[1], Math.atan2(B[2], B[3])]); } }
  signs.names = names; console.log('Straßenleben', JSON.stringify(cnt), 'Straßenschilder', signs.length, 'Straßen', new Set(signs.map((q) => q[0])).size + '/' + names.length);
}
lay('props', props.map((p) => [p[0], cm(p[1]), cm(p[2]), +p[3].toFixed(2)]), P1); lay('plants', plants, P1);
// Fernsicht: Gebäude als grobe Klötze [Höhe, Dachart, Ring …]
const far = list.filter((b) => !isMark(b) && b.area > 60 && fromC(b.poly)[0]).map((b) => { const r = fromC(b.poly)[0], q = simp([...r, r[0]]), o = q.length > 14 ? Clip.Clipper.CleanPolygon(b.poly[0], 1.6 * S).map((p) => [p.X / S, p.Y / S]) : q.slice(0, -1); return o.length > 2 ? [Math.round(b.wall * 10), b.flat ? 1 : 0, ...o.flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)])] : null; }).filter(Boolean);
const vineF = zone(vineyards), riverF = rows([...layers.water].filter((p) => p.length > 2)), kinds = []; { const nx = Math.floor((R.w - 1) / 2), nz = Math.floor((R.h - 1) / 2); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = R.x0 + i * 16, z = R.z0 + j * 16, [rn, rs] = z > 560 ? river(x) : [1e9, 0]; kinds.push(z > rn - 1 && z < rs + 1 || riverF(x, z) ? 'w' : inForest(x, z) || z < -560 && !inside(x, z) ? 'f' : vineF(x, z) ? 'v' : !inPark(x, z) && (roadH(x, z) || hardH(x, z) || nearB(x, z, 9)) ? 's' : 'g'); } }
const railP = rails.map((l) => { const o = []; let run = []; for (const [x, z] of along(l, 4, 0)) if (inside(x, z, -4)) run.push([x, z]); else { if (run.length > 1) o.push(simp(run)); run = []; } if (run.length > 1) o.push(simp(run)); return o; }).flat().map(P2);
const base = { signs: signs.map((q) => [q[0], cm(q[1]), cm(q[2]), +q[3].toFixed(3)]), names: signs.names, nooks: nooks.map((n) => [cm(n[0]), cm(n[1]), +n[2].toFixed(3)]), lands, kinds: kinds.join(''), relief: rel, pondY, far, rails: railP, decks: DECK.map((d) => ({ ...d, y: dk(d.k)[0], y2: dk(d.k)[1] })), box: [X0, Z0, X1, Z1], tile: TILE, ponds, park: exp(inter(union([...parks, ...meadows]), BOX)), streets, net };
fs.rmSync('src/data', { recursive: true, force: true }); fs.mkdirSync('src/data/tiles', { recursive: true }); fs.writeFileSync('src/data/base.json', JSON.stringify(base)); let kb = 0, big = 0; for (const [k, t] of tiles) { const j = JSON.stringify(t); kb += j.length / 1024; big = Math.max(big, j.length / 1024); fs.writeFileSync(`src/data/tiles/${k}.json`, j); }
console.log('Kacheln', tiles.size, 'gesamt KB', Math.round(kb), 'größte KB', Math.round(big), 'base KB', Math.round(fs.statSync('src/data/base.json').size / 1024));
console.log('Gebäude', outB.length, 'Skelett', nSk, 'flach', nFlat, 'Bäume', trees.length, 'Autos', cars.length, 'Objekte', props.length, 'Mauern', walls.length, 'Zebra', zebra.length, 'Tore', nGate, 'Brücken', bridges.length, 'Zaunmeter', Math.round(walls.reduce((a, w) => { for (let i = 4; i < w.length; i += 2) a += hyp(w[i] - w[i - 2], w[i + 1] - w[i - 1]) / 100; return a; }, 0)), 'Pflanzen', [0, 1, 2, 3, 4, 5, 6].map((k) => plants.filter((p) => p[0] === k).length).join('/'), 'Spielgeräte', play.length, Object.fromEntries(Object.entries(ground).map(([k, v]) => [k, v.length])));
clock('fertig');
