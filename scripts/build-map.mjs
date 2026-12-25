// Wandelt maribor.osm in src/data/map.json um.
// Koordinaten: x = Ost, z = Süd (Norden ist -z), Einheit cm (ganzzahlig), Ursprung = Straßenpunkt vor Haus Nr. 24.
import fs from 'node:fs';
import Clip from 'clipper-lib';
globalThis.self = globalThis; globalThis.window = globalThis; // straight-skeleton erwartet eine Browserumgebung
const Sk = (await import('straight-skeleton')).default;
const { SkeletonBuilder } = Sk;

const LAT0 = 46.56362, LON0 = 15.65162;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 111132;
const X0 = -355, X1 = 360, Z0 = -385, Z1 = 360; // Meter, dargestellter Bereich
const HOUSE = [13.8, -18];
const xml = fs.readFileSync('maribor.osm', 'utf8');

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
const lineDist = (x, z, l) => { let d = 1e9; for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(x, z, l[i - 1], l[i])); return d; };
const shift = (l, o) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / L) * o, p[1] + ((b[0] - a[0]) / L) * o]; }); // +o = rechts in Fahrtrichtung
function along(l, step, start = step / 2) { const out = []; let next = start, s = 0; for (let i = 1; i < l.length; i++) { const dx = l[i][0] - l[i - 1][0], dz = l[i][1] - l[i - 1][1], L = hyp(dx, dz); while (next <= s + L && L > 0) { const t = (next - s) / L; out.push([l[i - 1][0] + dx * t, l[i - 1][1] + dz * t, dx / L, dz / L]); next += step; } s += L; } return out; }

// ---------- Straßen ----------
const layers = { road: [], side: [], cycle: [], pave: [], gravel: [], water: [], pitch: [], flower: [], apron: [], bed: [] };
const mainRoads = [], serviceRoads = [], slots = [], carPark = [], passages = [], marks = [];
const push = (k, p) => { for (const q of p) layers[k].push(q); };
const W = { secondary: 3.3, tertiary: 3.2, residential: 2.9, unclassified: 2.9, living_street: 2.6, busway: 3.3 };
for (const w of ways.values()) {
  const t = w.tags, h = t.highway, p = pts(w); if (!h || p.length < 2 || t.area === 'yes') continue;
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
  else if (h === 'pedestrian') push('pave', buf(p, 3));
  else if (h === 'footway' || h === 'steps') push(/gravel|dirt|ground|compacted|unpaved|earth/.test(t.surface || '') ? 'gravel' : 'pave', buf(p, 1.1));
  else if (h === 'path' || h === 'track') push('gravel', buf(p, 1));
}
// Gegenüber Haus 24 gemeinsamer Geh-/Radweg: Gehsteig neben dem roten Radweg
push('pave', buf([[-8.0, 52], [-8.3, -18], [-8.7, -88]], 1.0));
push('side', buf([[9.7, 60], [8.55, 7], [7.7, -20], [6.0, -86]], 1.3)); // Gehsteig vor der Häuserzeile 22-32
push('pave', buf([[8.6, -18.2], [14.4, -18.2]], 0.75, 'butt')); // Zugang Haus Nr. 24
push('pave', [rect(-26, -14, -7.6, 14)]); // Vorplatz IZUM
// ---------- Flächen ----------
const relPolys = (r) => { const o = [], i = []; for (const m of r.members) { const w = ways.get(m.ref); if (w && pts(w).length > 2 && w.nd[0] === w.nd.at(-1)) (m.role === 'inner' ? i : o).push(orient(pts(w))); } return o.length ? sub(union(o), i) : []; };
const greens = [];
const areaKind = (t) => t.natural === 'water' || t.amenity === 'fountain' ? 'water' : t.amenity === 'parking' || t.parking === 'street_side' || t.parking === 'surface' ? 'road' : t.landuse === 'flowerbed' ? 'flower' : t.natural === 'shrubbery' ? 'bed' : t.leisure === 'playground' ? 'gravel' : t.leisure === 'pitch' || t.leisure === 'track' ? 'pitch' : t.highway && t.highway !== 'service' ? 'pave' : t.leisure === 'park' || t.landuse === 'grass' || t.landuse === 'meadow' || t.natural === 'grassland' || t.leisure === 'garden' ? 'green' : null;
const addArea = (t, polys) => { const k = areaKind(t); if (!k || t.parking === 'underground' || t.layer < 0 || t.location === 'underground') return; if (k === 'green') greens.push(...polys); else push(k, polys); if (k === 'road' && t.parking !== 'street_side') carPark.push(...polys); };
for (const w of ways.values()) { const p = pts(w); if (w.nd[0] !== w.nd.at(-1) || p.length < 4 || w.tags.building || (w.tags.highway && w.tags.area !== 'yes')) continue; addArea(w.tags, [orient(p)]); }
for (const r of rels) if (r.tags.type === 'multipolygon' && !r.tags.building) addArea(r.tags, relPolys(r));

// ---------- Gebäude ----------
const raw = [];
for (const w of ways.values()) if (w.tags.building && w.nd[0] === w.nd.at(-1)) raw.push({ id: w.id, t: w.tags, poly: [orient(pts(w))] });
for (const r of rels) if (r.tags.building) raw.push({ id: 'r' + r.id, t: r.tags, poly: relPolys(r) });
const ROW = '146800402', IZUM = '140311566';
const addr = [...nodes.values()].filter((n) => n.tags['addr:housenumber']);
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
  // sonstige lange Zeilen an den Hausnummern trennen
  const cp = fromC(b.poly)[0]; if (!cp) continue;
  const inside = []; for (const n of addr) if (inPoly([cp], n.x, n.z) && !inside.some((q) => hyp(q.x - n.x, q.z - n.z) < 7)) inside.push(n);
  let best = [0, 1, 0]; for (let i = 0; i < cp.length; i++) { const q = cp[(i + 1) % cp.length], L = hyp(q[0] - cp[i][0], q[1] - cp[i][1]); if (L > best[2]) best = [(q[0] - cp[i][0]) / L, (q[1] - cp[i][1]) / L, L]; }
  if (inside.length >= 2 && inside.length <= 9 && best[2] > 24 && b.poly.length === 1 && !/school|univers/.test(b.t.building)) {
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
  b.flat = shape ? shape === 'flat' || shape === 'skillion' : b.custom === 'izum' || small || (b.style === 2 && (r > 0.3 || lv >= 6)) || b.area > 1800;
  let wall = b.h || (tag ? (b.flat ? tag : Math.max(tag * 0.78, tag - 4.5)) : lv * fh + (small ? 0 : 0.7));
  if (tag && small) wall = tag;
  b.lv = small ? 1 : Math.max(1, lv); b.wall = Math.max(wall, 2.2); b.small = small; b.r = r;
  const cut = inter(b.poly, passPoly);
  if (b.custom === 'izum') {
    const over = [rect(-22.6, -10, 0, 10)], body = sub(b.poly, over), part = inter(b.poly, over);
    emit(b, body, 0, b.wall); emit(b, inter(part, [rect(-22.7, -5.2, -14.5, 5.2)]), 0, 3.6, { top: 3.6, glass: 1 }); emit(b, part, 3.6, b.wall);
  } else if (cut.length && !small && b.wall > 5) { const i0 = buildings.length; emit(b, sub(b.poly, passPoly), 0, b.wall); emit(b, cut, 3.4, b.wall, { bridge: 1 }); for (let i = i0; i < buildings.length; i++) buildings[i].noRoof = i > i0; if (buildings[i0]) buildings[i0].roofOf = b.poly; }
  else emit(b, b.poly, 0, b.wall);
}
const all = list.map((b) => ({ b, rings: fromC(b.poly) })).map((q) => { const xs = q.rings.flat().map((p) => p[0]), zs = q.rings.flat().map((p) => p[1]); return { ...q, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
const hitB = (x, z, not) => { for (const q of all) if (q.b !== not && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inPoly(q.rings, x, z)) return q.b; return null; };
const passR = fromC(passPoly);
const outB = buildings.map((q) => {
  const { b, rings, minH } = q, top = q.top ?? b.wall;
  const edges = rings.map((r) => r.map((p, i) => {
    const n = r[(i + 1) % r.length], dx = n[0] - p[0], dz = n[1] - p[1], L = hyp(dx, dz) || 1; let f = 0;
    const mx = (p[0] + n[0]) / 2, mz = (p[1] + n[1]) / 2, ox = dz / L, oz = -dx / L; // Orientierung -> außen
    const pr = [0.15, 0.5, 0.85].map((s) => hitB(p[0] + dx * s + ox * 0.35, p[1] + dz * s + oz * 0.35, b)).filter((h) => h);
    if (pr.length >= 2) f = Math.min(...pr.map((h) => h.wall)) >= top - 0.4 ? 4 : 1;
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
  return o;
});

// ---------- Bodenflächen als überschneidungsfreie Partition ----------
const bUnion = union(list.flatMap((b) => b.poly)), solidGround = sub(bUnion, passPoly);
const near24 = [rect(8.9, -26.2, 14.2, -10.2)], nearRow = [rect(8.9, -39, 14.6, 7.2)];
const strip24 = [rect(-5.0, -90, -2.4, 54)];
push('apron', grow(bUnion, 0.7));
let road = inter(union(layers.road), BOX); road = clean(sub(road, solidGround), 0.5);
const curb = sub(inter(grow(road, 0.16, Clip.JoinType.jtRound), BOX), union([...road, ...solidGround]));
let used = union([...road, ...curb]);
const ground = { road: exp(road), curb: exp(curb) };
const greenU = union(greens);
const steps = [['water'], ['cycle'], ['pave'], ['flower'], ['bed'], ['gravel'], ['pitch'], ['side'], ['apron']];
for (const [k] of steps) {
  let p = inter(union(layers[k]), BOX); if (k === 'side') p = sub(p, [...greenU, ...strip24, ...nearRow]); if (k === 'apron') p = sub(p, near24);
  p = sub(p, union([...used, ...solidGround])); ground[k] = exp(p); used = union([...used, ...p]);
}
ground.grass = exp(sub(BOX, union([...used, ...solidGround])));

// ---------- Objekte ----------
const roadR = fromC(road), bR = all, waterR = fromC(union(layers.water)), hardR = fromC(union([...layers.cycle, ...layers.pave]));
const inside = (x, z, m = 2) => x > X0 + m && x < X1 - m && z > Z0 + m && z < Z1 - m;
const nearB = (x, z, d) => bR.some((q) => x > q.x0 - d && x < q.x1 + d && z > q.z0 - d && z < q.z1 + d && (inPoly(q.rings, x, z) || q.rings.some((r) => lineDist(x, z, [...r, r[0]]) < d)));
const trees = []; // x,z,typ,größe
const addTree = (x, z, k, s, d = 3) => { if (inside(x, z) && !trees.some((t) => hyp(t[0] - x, t[1] - z) < d)) trees.push([x, z, k, s]); };
for (const n of nodes.values()) if (n.tags.natural === 'tree' && !nearB(n.x, n.z, 0.8)) addTree(n.x, n.z, hash(n.id) < 0.55 ? 0 : hash(n.id) < 0.8 ? 1 : 2, 0.75 + hash(n.id + 'a') * 0.45, 1.5);
for (const w of ways.values()) if (w.tags.natural === 'tree_row') for (const [x, z] of along(pts(w), 8.5)) if (!inPoly(roadR, x, z)) addTree(x, z, 0, 0.9 + rnd() * 0.3);
// Prešernova ulica: große alte Bäume am Gehsteigrand (nicht in OSM, laut Vorgabe)
for (let y = -50; y < 184; y += 9.2) for (const [ox, dy] of [[5.35, 0], [-3.9, 4.5]]) { const yy = y + dy + (rnd() - 0.5), x = (y > 7 ? -0.1 - (y - 7) * 0.0215 : 1.7 - (y + 61) * 0.0265) + ox; if (Math.abs(yy - 93.8) < 9 || (ox > 0 && (Math.abs(yy - 29.2) < 2.6 || Math.abs(yy - 18) < 3)) || serviceRoads.some((s) => lineDist(x, -yy, s) < 2.4) || nearB(x, -yy, 1.4)) continue; addTree(x, -yy, 0, 1.02 + rnd() * 0.25); }
const seedBase = trees.length;
for (let i = 0; i < 5200 && trees.length < seedBase + 330; i++) {
  const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0);
  if (inPoly(roadR, x, z) || inPoly(hardR, x, z) || inPoly(waterR, x, z) || nearB(x, z, 3.2) || mainRoads.some((m) => lineDist(x, z, m.p) < m.half + 6.5) || serviceRoads.some((m) => lineDist(x, z, m) < 3)) continue;
  addTree(x, z, [0, 1, 1, 2, 2][Math.floor(rnd() * 5)], 0.55 + rnd() * 0.4, 7);
}
const cars = [];
const crossN = [...nodes.values()].filter((n) => n.tags.highway === 'crossing');
const addCar = (x, z, a) => { if (inside(x, z, 4) && !nearB(x, z, 1.1) && !cars.some((c) => hyp(c[0] - x, c[1] - z) < (Math.abs(Math.sin(c[2] - a)) < 0.3 ? 2.3 : 3.4) || (Math.abs(Math.sin(c[2] - a)) < 0.3 && hyp(c[0] - x, c[1] - z) < 5.0 && Math.abs((x - c[0]) * Math.cos(a) - (z - c[1]) * Math.sin(a)) < 1.7))) cars.push([x, z, a]); };
for (const s of slots) if (rnd() < s.fill && !mainRoads.some((m) => m.p !== s.line && lineDist(s.x, s.z, m.p) < m.half + 3.6) && !crossN.some((n) => hyp(n.x - s.x, n.z - s.z) < 5) && !serviceRoads.some((m) => lineDist(s.x, s.z, m) < 4) && !(Math.abs(s.x - 3.4) < 2 && Math.abs(s.z + 18) < 3.2)) addCar(s.x, s.z, s.a);
for (const poly of fromC(carPark)) { // Parkplätze: Reihen quer zur längsten Kante
  let b = [1, 0, 0, poly[0]]; for (let i = 0; i < poly.length; i++) { const q = poly[(i + 1) % poly.length], L = hyp(q[0] - poly[i][0], q[1] - poly[i][1]); if (L > b[2]) b = [(q[0] - poly[i][0]) / L, (q[1] - poly[i][1]) / L, L, poly[i]]; }
  for (let u = -120; u < 120; u += 2.7) for (let v = -90; v < 90; v += 5.6) { if (((Math.round(v / 5.6) % 3) + 3) % 3 === 0) continue; const x = b[3][0] + b[0] * u - b[1] * (v + 2.8), z = b[3][1] + b[1] * u + b[0] * (v + 2.8); if (rnd() < 0.55 && inPoly([poly], x, z) && lineDist(x, z, [...poly, poly[0]]) > 2.3 && !trees.some((t) => hyp(t[0] - x, t[1] - z) < 2.4)) addCar(x, z, Math.atan2(-b[1], b[0])); }
}
const props = []; // typ,x,z,winkel
const roadDir = (x, z) => { let d = 1e9, r = [1, 0, 0, 0]; for (const m of mainRoads) for (let i = 1; i < m.p.length; i++) { const q = segDist(x, z, m.p[i - 1], m.p[i]); if (q < d) { d = q; const a = m.p[i - 1], b = m.p[i], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, t = (x - a[0]) * dx + (z - a[1]) * dz; r = [dx, dz, a[0] + dx * t, a[1] + dz * t, m.half, d]; } } return r; };
const toRoad = (x, z) => { const r = roadDir(x, z); return Math.atan2(r[2] - x, r[3] - z); };
const free = (x, z, d = 1.2) => inside(x, z) && !nearB(x, z, 0.35) && !trees.some((t) => hyp(t[0] - x, t[1] - z) < d) && !props.some((p) => hyp(p[1] - x, p[2] - z) < 0.7);
const NK = { bench: 'bench', waste_basket: 'bin', post_box: 'post', recycling: 'recycle', bicycle_parking: 'bikes', vending_machine: 'meter', drinking_water: 'fountain' };
for (const n of nodes.values()) { const t = n.tags, x = n.x, z = n.z; let k = NK[t.amenity] || (t.highway === 'street_lamp' && 'lamp') || (t.barrier === 'bollard' && 'bollard') || (t.emergency === 'fire_hydrant' && 'hydrant') || (t.highway === 'bus_stop' && 'sign'); if (k && free(x, z, 0.6) && !(inPoly(roadR, x, z) && k !== 'bollard')) props.push([k, x, z, t.direction && !isNaN(+t.direction) ? Math.PI - (+t.direction * Math.PI) / 180 : toRoad(x, z)]); }
for (const m of mainRoads) { let s = 1; for (const [x, z, dx, dz] of along(m.p, 26, 12)) { s = -s; for (const o of [m.half + 0.7, m.half + 2.9, m.half + 5.5]) { const px = x - dz * o * s, pz = z + dx * o * s; if (!inPoly(roadR, px, pz) && !hardR.length === false && !inPoly(roadR, px + 0.3, pz) && free(px, pz, 1.6) && !props.some((p) => p[0] === 'lamp' && hyp(p[1] - px, p[2] - pz) < 17)) { props.push(['lamp', px, pz, Math.atan2(x - px, z - pz)]); break; } } } }
props.push(['hydrant', -4.1, -13.2, Math.PI / 2], ['bench', -4.2, -23.2, -Math.PI / 2], ['bin', -4.3, -25.2, 0], ['sign', 5.2, -5.4, Math.PI]);
const walls = []; // Linien: typ, höhe cm, punkte
for (const w of ways.values()) if (['fence', 'wall', 'hedge'].includes(w.tags.barrier)) walls.push([w.tags.barrier, cm(+w.tags.height || (w.tags.barrier === 'wall' ? 0.9 : 1.2)), ...pts(w).flatMap((p) => [cm(p[0]), cm(p[1])])]);
walls.push(['hedge', 110, 960, 900 * -1, 975, -420], ['hedge', 110, 980, -240, 1000, 620]); // Hecke vor Nr. 22
for (const w of ways.values()) if (w.tags.building === 'house' && hash(w.id) < 0.7) { // Hecken/Zäune um Einfamilienhäuser
  const g = tree(grow([orient(pts(w))], 3.6))[0]; if (!g) continue; const r = g.outer.map((p) => [p.X / S, p.Y / S]), k = hash(w.id) < 0.4 ? 'hedge' : 'fence'; r.push(r[0]);
  for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], L = hyp(b[0] - a[0], b[1] - a[1]); let run = []; const n = Math.max(1, Math.round(L / 1.5)); for (let j = 0; j <= n; j++) { const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[1] + ((b[1] - a[1]) * j) / n, ok = inside(x, z) && !nearB(x, z, 0.4) && !inPoly(roadR, x, z) && !inPoly(hardR, x, z) && !mainRoads.some((m) => lineDist(x, z, m.p) < m.half + 3.2) && !(j / n > 0.4 && j / n < 0.6); if (ok) run.push([x, z]); if ((!ok || j === n) && run.length) { if (run.length > 1) walls.push([k, k === 'hedge' ? 105 : 115, ...[run[0], run.at(-1)].flatMap((p) => [cm(p[0]), cm(p[1])])]); run = []; } } }
}
const zebra = []; // x,z,dx,dz,halbeBreite
for (const n of crossN) { const r = roadDir(n.x, n.z); if (r[5] < 1.2 && inside(n.x, n.z) && n.tags.crossing !== 'unmarked') zebra.push([cm(n.x), cm(n.z), +r[0].toFixed(3), +r[1].toFixed(3), cm(r[4])]); }
const mk = marks.map((m) => [m.k, ...m.l.filter((p) => inside(p[0], p[1], -20)).flatMap((p) => [cm(p[0]), cm(p[1])])]).filter((m) => m.length > 4);
const streets = mainRoads.filter((m) => m.name).map((m) => [m.name, ...m.p.flatMap((p) => [Math.round(p[0]), Math.round(p[1])])]);
const out = { box: [X0, Z0, X1, Z1], house: HOUSE, ground, buildings: outB, trees: trees.map((t) => [cm(t[0]), cm(t[1]), t[2], cm(t[3])]), cars: cars.map((c) => [cm(c[0]), cm(c[1]), +c[2].toFixed(2)]), props: props.map((p) => [p[0], cm(p[1]), cm(p[2]), +p[3].toFixed(2)]), walls, zebra, marks: mk, streets };
fs.writeFileSync('src/data/map.json', JSON.stringify(out));
console.log('KB', Math.round(fs.statSync('src/data/map.json').size / 1024), 'Gebäude', outB.length, 'Skelett', nSk, 'flach', nFlat, 'Bäume', trees.length, 'Autos', cars.length, 'Objekte', props.length, 'Mauern', walls.length, 'Zebra', zebra.length, Object.fromEntries(Object.entries(ground).map(([k, v]) => [k, v.length])));
