import * as THREE from 'three';
import { clamp, smooth, hyp } from '../util';
// Katzenmodell: Körper als weiche Vereinigung von Kegelstümpfen (SDF), vernetzt per Surface Nets, Haut über Knochenabstand gewichtet.
// Ruhelage in Metern: +z vorne, +y oben, +x links. Schulterhöhe ca. 25 cm.
type P = [number, number, number];
export const REST = {
  rump: [0, 0.2, -0.165] as P, pel: [0, 0.202, -0.1] as P, lum: [0, 0.192, -0.02] as P, tho: [0, 0.186, 0.055] as P, che: [0, 0.196, 0.13] as P,
  neck: [0, 0.214, 0.135] as P, head: [0, 0.264, 0.2] as P, nose: [0, 0.264, 0.285] as P,
  hip: [0.036, 0.192, -0.122] as P, knee: [0.05, 0.12, -0.078] as P, hock: [0.046, 0.066, -0.162] as P, hball: [0.045, 0.013, -0.14] as P, htoe: [0.045, 0.011, -0.112] as P,
  scap: [0.03, 0.222, 0.082] as P, sho: [0.043, 0.166, 0.126] as P, elb: [0.047, 0.112, 0.082] as P, wri: [0.044, 0.036, 0.112] as P, fball: [0.043, 0.013, 0.124] as P, ftoe: [0.043, 0.011, 0.15] as P,
};
export const TAIL_N = 8, TAIL_L = 0.034, TAIL0: P = [0, 0.214, -0.178];
export const BONES = ['pel', 'sp1', 'sp2', 'che', 'nek', 'hed', ...Array.from({ length: TAIL_N }, (_, i) => 't' + i), ...['L', 'R'].flatMap((s) => ['fem', 'tib', 'met', 'hto', 'sca', 'hum', 'rad', 'mca', 'fto'].map((b) => b + s))];
export const boneIndex = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<string, number>;
const mir = (p: P, s: number): P => [p[0] * s, p[1], p[2]];
/** Ruhe-Strecken der Knochen (von, bis) */
export function restSegments(): [P, P][] {
  const R = REST, out: [P, P][] = [[R.rump, R.pel], [R.pel, R.lum], [R.lum, R.tho], [R.tho, R.che], [R.neck, R.head], [R.head, R.nose]];
  for (let i = 0; i < TAIL_N; i++) out.push([[0, TAIL0[1], TAIL0[2] - i * TAIL_L], [0, TAIL0[1], TAIL0[2] - (i + 1) * TAIL_L]]);
  for (const s of [1, -1]) { const m = (p: P) => mir(p, s); out.push([m(R.hip), m(R.knee)], [m(R.knee), m(R.hock)], [m(R.hock), m(R.hball)], [m(R.hball), m(R.htoe)], [m(R.scap), m(R.sho)], [m(R.sho), m(R.elb)], [m(R.elb), m(R.wri)], [m(R.wri), m(R.fball)], [m(R.fball), m(R.ftoe)]); }
  return out;
}
interface Cone { a: P; b: P; ra: number; rb: number; k: number; bone: number; sx?: number }
function cones(): Cone[] {
  const R = REST, B = boneIndex, o: Cone[] = [], add = (bone: string, a: P, b: P, ra: number, rb: number, k = 0.02) => o.push({ a, b, ra, rb, k, bone: B[bone] });
  // Rumpf: tiefe Brust, Schulterpartie, weicher Bauch, runde Kruppe
  add('pel', [0, 0.199, -0.163], [0, 0.199, -0.1], 0.043, 0.054, 0.024); add('sp1', [0, 0.196, -0.095], [0, 0.187, -0.02], 0.052, 0.0535); add('sp2', [0, 0.187, -0.02], [0, 0.183, 0.055], 0.0535, 0.058); add('che', [0, 0.183, 0.055], [0, 0.189, 0.122], 0.059, 0.053); add('che', [0, 0.156, 0.07], [0, 0.17, 0.142], 0.039, 0.038);
  add('sp1', [0, 0.166, -0.085], [0, 0.158, -0.02], 0.031, 0.038, 0.03); add('sp2', [0, 0.158, -0.02], [0, 0.157, 0.05], 0.038, 0.038, 0.03);
  // Hals und Kopf: runder Schädel, Backen, Brauen, Schnauzenkissen, Kinn
  add('nek', [0, 0.206, 0.122], [0, 0.262, 0.196], 0.05, 0.038, 0.028);
  add('hed', [0, 0.2815, 0.208], [0, 0.2795, 0.2235], 0.0385, 0.0368, 0.014);
  for (const s of [1, -1]) { add('hed', [0.0215 * s, 0.2645, 0.216], [0.0165 * s, 0.2625, 0.2375], 0.0215, 0.0168, 0.013); add('hed', [0.0145 * s, 0.2985, 0.2265], [0.0215 * s, 0.293, 0.222], 0.0152, 0.0148, 0.012); add('hed', [0.0088 * s, 0.2615, 0.2555], [0.0074 * s, 0.2615, 0.2665], 0.0134, 0.0118, 0.006); }
  add('hed', [0, 0.287, 0.2375], [0, 0.2722, 0.267], 0.0142, 0.0078, 0.012); add('hed', [0, 0.2525, 0.242], [0, 0.251, 0.2615], 0.0138, 0.0082, 0.008);
  for (let i = 0; i < TAIL_N; i++) { const r = (k: number) => 0.0152 - 0.0042 * (k / TAIL_N); add('t' + i, [0, TAIL0[1], TAIL0[2] - i * TAIL_L], [0, TAIL0[1], TAIL0[2] - (i + 1) * TAIL_L], i ? r(i) : 0.0215, r(i + 1), i ? 0.006 : 0.03); }
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', m = (p: P) => mir(p, s);
    add('fem' + n, m([0.031, 0.189, -0.124]), m([0.046, 0.13, -0.088]), 0.0475, 0.029, 0.024); add('tib' + n, m(R.knee), m([0.047, 0.09, -0.125]), 0.0255, 0.0172, 0.014); add('tib' + n, m([0.047, 0.09, -0.125]), m(R.hock), 0.0172, 0.0112, 0.008);
    add('met' + n, m(R.hock), m(R.hball), 0.0118, 0.012, 0.006); add('hto' + n, m(R.hball), m(R.htoe), 0.0125, 0.0092, 0.006);
    add('sca' + n, m([0.03, 0.225, 0.078]), m([0.042, 0.176, 0.118]), 0.0285, 0.0325, 0.022); add('hum' + n, m(R.sho), m(R.elb), 0.0295, 0.0212, 0.018); add('rad' + n, m(R.elb), m(R.wri), 0.0196, 0.0126, 0.008); add('mca' + n, m(R.wri), m(R.fball), 0.0126, 0.0126, 0.005); add('fto' + n, m(R.fball), m(R.ftoe), 0.0135, 0.0092, 0.006);
    // vier Zehen, die mittleren weiter vorne; darunter die Ballen
    for (const [b, q, w] of [['fto', R.ftoe, 1], ['hto', R.htoe, 0.94]] as [string, P, number][]) for (const t of [-1.5, -0.5, 0.5, 1.5]) { const o = Math.abs(t) > 1; add(b + n, m([q[0] + t * 0.0068 * w, q[1] - 0.0005, q[2] - (o ? 0.011 : 0.007)]), m([q[0] + t * 0.0074 * w, q[1] - 0.0026, q[2] + (o ? -0.0015 : 0.0048)]), 0.0062, 0.0062, 0.0016); }
  }
  return o;
}
function coneDist(c: Cone, x: number, y: number, z: number) {
  const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], dz = c.b[2] - c.a[2], px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)), a = px - dx * t, b = py - dy * t, e = pz - dz * t;
  return Math.sqrt(a * a + b * b + e * e) - (c.ra + (c.rb - c.ra) * t);
}
/** Augenmitte (rechts gespiegelt) und Halbachsen der Höhle */
export const EYE: P = [0.0186, 0.2822, 0.2535], SOCK: P = [0.0103, 0.0086, 0.0100];
/** Gitterlinien: an Kopf und Pfoten enger als am Rumpf */
const axis = (a: number, b: number, step: (v: number) => number) => { const o = [a]; while (o[o.length - 1] < b) o.push(o[o.length - 1] + step(o[o.length - 1])); return o; };
export function buildCatGeometry(h = 0.0052) {
  const C = cones(), X = axis(-0.094, 0.092, () => h * 0.8), Y = axis(-0.004, 0.338, (y) => h * (y < 0.03 ? 0.6 : y > 0.242 ? 0.68 : 1)), Z = axis(-0.475, 0.298, (z) => h * (z > 0.2 ? 0.7 : z > 0.1 && z < 0.165 ? 0.75 : z > -0.15 && z < -0.095 ? 0.75 : z < -0.2 ? 1.15 : 1)), nx = X.length, ny = Y.length, nz = Z.length;
  const field = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), sd = new Float32Array(C.length);
  // smin nur über nahe Kegel; Reihenfolge = Verschmelzungsradius der Zone
  /** Hüllkugeln: weit entfernte Kegel ohne Rechnung überspringen */ const BALL = C.map((c) => [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2, hyp(c.a[0] - c.b[0], c.a[1] - c.b[1], c.a[2] - c.b[2]) / 2 + Math.max(c.ra, c.rb) + 1e-6]);
  const dist = (x: number, y: number, z: number) => { let d = 1; for (let i = 0; i < C.length; i++) { const c = C[i], B = BALL[i], g = d + c.k + B[3], u = x - B[0], v = y - B[1], w = z - B[2]; if (g <= 0 || u * u + v * v + w * w > g * g) continue; const e = coneDist(c, x, y, z); if (e > d + c.k) continue; const q = Math.max(c.k - Math.abs(d - e), 0) / c.k; d = Math.min(d, e) - q * q * c.k * 0.25; } if (z > 0.232 && y > 0.265) { const u = (Math.abs(x) - EYE[0]) / SOCK[0], v = (y - EYE[1] - u * 0.0022) / SOCK[1], w = (z - EYE[2]) / SOCK[2], e = (1 - Math.sqrt(u * u + v * v + w * w)) * 0.0092, q = Math.max(0.0032 - Math.abs(d - e), 0) / 0.0032; d = Math.max(d, e) + q * q * 0.0008; } return d; };
  const G = 4; for (let K = 0; K < nz; K += G) for (let J = 0; J < ny; J += G) for (let I = 0; I < nx; I += G) { // grob vorprüfen
    const a = X[I], b = Y[J], c = Z[K], A = X[Math.min(I + G, nx) - 1], B = Y[Math.min(J + G, ny) - 1], D = Z[Math.min(K + G, nz) - 1], d = dist((a + A) / 2, (b + B) / 2, (c + D) / 2); if (Math.abs(d) > hyp(A - a, B - b, D - c) * 0.62 + 0.003) { if (d < 0) for (let k = K; k < Math.min(K + G, nz); k++) for (let j = J; j < Math.min(J + G, ny); j++) for (let i = I; i < Math.min(I + G, nx); i++) field[at(i, j, k)] = -1; continue; }
    for (let k = K; k < Math.min(K + G, nz); k++) for (let j = J; j < Math.min(J + G, ny); j++) for (let i = I; i < Math.min(I + G, nx); i++) field[at(i, j, k)] = dist(X[i], Y[j], Z[k]);
  }
  // Surface Nets
  const idx = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], tri: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v: number[] = []; for (let q = 0; q < 8; q++) { const f = field[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v.push(f); if (f < 0) m++; } if (!m || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const b = a | e; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (e === 1 ? t : 0); sy += ((a >> 1) & 1) + (e === 2 ? t : 0); sz += (a >> 2) + (e === 4 ? t : 0); n++; }
    idx[at(i, j, k)] = pos.length / 3; pos.push(X[i] + (X[i + 1] - X[i]) * (sx / n), Y[j] + (Y[j + 1] - Y[j]) * (sy / n), Z[k] + (Z[k + 1] - Z[k]) * (sz / n));
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const f = field[at(i, j, k)] < 0; const Q = (a: number, b: number, c: number, d: number, fl: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? tri.push(a, b, c, a, c, d) : tri.push(a, c, b, a, d, c); };
    if (f !== field[at(i + 1, j, k)] < 0) Q(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)], f);
    if (f !== field[at(i, j + 1, k)] < 0) Q(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[at(i, j, k)], idx[at(i, j, k - 1)], f);
    if (f !== field[at(i, j, k + 1)] < 0) Q(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)], f); }
  const nV = pos.length / 3, nor = new Float32Array(nV * 3), si = new Uint8Array(nV * 4), sw = new Float32Array(nV * 4), fur = new Float32Array(nV);
  const isL = (b: number) => BONES[b].endsWith('L'), isR = (b: number) => BONES[b].endsWith('R') && BONES[b].length > 3;
  for (let v = 0; v < nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], e = 0.0012; let gx = dist(x + e, y, z) - dist(x - e, y, z), gy = dist(x, y + e, z) - dist(x, y - e, z), gz = dist(x, y, z + e) - dist(x, y, z - e); const l = hyp(gx, gy, gz) || 1; nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l;
    const w = new Float32Array(BONES.length); let dm = 1e9; C.forEach((c, i) => { sd[i] = coneDist(c, x, y, z); if ((x > 0.004 && isR(c.bone)) || (x < -0.004 && isL(c.bone))) sd[i] += 0.05; dm = Math.min(dm, sd[i]); });
    const soft = y < 0.12 ? 0.0042 : z < -0.17 ? 0.013 : 0.013; C.forEach((c, i) => { w[c.bone] = Math.max(w[c.bone], Math.exp(-(sd[i] - dm) / soft)); });
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), s = top.reduce((a, b) => a + w[b], 0); top.forEach((b, i) => { si[v * 4 + i] = b; sw[v * 4 + i] = w[b] / s; });
    // Felllänge: kurz an Gesicht und Pfoten, lang an Backen, Bauch, Hals, Hosen, Schwanz
    let f = 1; const ax = Math.abs(x), ey = hyp((ax - EYE[0]) / 0.0145, (y - EYE[1]) / 0.0125); if (z > 0.18 && y > 0.22) f = Math.min(z > 0.262 ? 0.1 : lerpF(1.25, 0.2, smooth(0.205, 0.262, z)) * (ax > 0.024 && y < 0.28 ? 1.35 : 1), 0.06 + 1.2 * smooth(0.75, 1.9, z > 0.228 ? ey : 9)); else if (z < -0.19) f = 1.35; else if (y < 0.1) f = 0.2 + 0.7 * smooth(0.035, 0.1, y); else if (z > 0.115) f = 1.5; else if (nor[v * 3 + 1] < -0.3) f = 1.35; else if (z < -0.12 && y < 0.17) f = 1.3; { const k = Math.abs((y - 0.2335) * 0.61 + (z - 0.157) * 0.79); if (z > 0.1 && z < 0.21 && y > 0.17) f *= 0.45 + 0.55 * smooth(0.004, 0.018, k); } if (y < 0.03) f = 0.08; fur[v] = f;
  }
  return { pos: new Float32Array(pos), nor, si, sw, fur, tri: new Uint32Array(tri), dist };
}
const lerpF = (a: number, b: number, t: number) => a + (b - a) * t;
const v3 = () => ({ value: new THREE.Vector3() }), noise = { value: null as THREE.Texture | null }, hair = { value: null as THREE.Texture | null };
/** Werte je Katze: Augensicht, Nässe, Fellfarben (Grund, Streifen, hell, Schnauze), Muster */
export const newUniforms = () => ({ uFP: { value: 0 }, /** Kinn offen */ uJaw: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, /** Wasserspiegel (Weltmaß): darunter verschwindet der Körper im trüben Wasser */ uLev: { value: -999 }, uNoise: noise, uHair: hair, uCb: v3(), uCd: v3(), uCl: v3(), uCm: v3(), uPat: v3() });
export const catUniforms = newUniforms();
/** Fell: Tigerzeichnung aus Ruhekoordinaten + wenige Fellschalen */
export function catMaterial(U = catUniforms) {
  if (!noise.value) { noise.value = noiseTex(); hair.value = hairTex(); }
  const m = new THREE.MeshLambertMaterial(); m.defines = { NOSNOW: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shell; attribute float furL; varying vec3 vR; varying vec3 vRn; varying float vSh; uniform float uWet; uniform float uJaw;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normal*shell*furL*.0098*(1.-.72*uWet*(1.-.8*smoothstep(.24,.275,position.y)*step(.17,position.z))) + vec3(0.,-.0032,-.0062)*shell*shell*furL; { float jw=uJaw*smoothstep(.2592,.2548,position.y)*smoothstep(.222,.252,position.z)*smoothstep(.018,.010,abs(position.x)); transformed.y-=.0115*jw; transformed.z-=.0035*jw; } vR = position; vRn = normal; vSh = shell;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vR; varying vec3 vRn; varying float vSh; uniform sampler2D uNoise; uniform sampler2D uHair; uniform float uFP; uniform float uWet; uniform vec3 uCb; uniform vec3 uCd; uniform vec3 uCl; uniform vec3 uCm; uniform vec3 uPat; uniform float uSnow; uniform float uLev; uniform float uJaw;
      float band(float v,float w){ float f=abs(fract(v)-.5)*2.; return smoothstep(w,w+.32,f); }`)
      .replace('#include <color_fragment>', `
      if(uFP>.5 && (vR.z<.03 || vR.y>.118)) discard;
      vec3 an=abs(vRn); bool top=an.y>an.x&&an.y>an.z, sid=an.x>an.z; float ax=abs(vR.x), y=vR.y, z=vR.z, sx=sign(vR.x), lg=step(y,.115)*step(-.19,z);
      vec2 uvN = top ? vR.xz : sid ? vR.zy : vR.xy; float n0=texture2D(uNoise,uvN*2.1).b-.5;
      vec2 hs = top ? vec2(10.,3.9) : sid ? mix(vec2(3.9,10.),vec2(9.,4.),lg) : vec2(9.,4.6); vec2 hu=uvN*hs+n0*.05; vec4 h1=texture2D(uHair,hu), h2=texture2D(uHair,hu*.31+.37); float strand=h1.r*.62+h2.r*.55; if(uWet>.05){ float cl=texture2D(uNoise,uvN*(top?vec2(15.,5.):sid?mix(vec2(5.,15.),vec2(13.,5.),lg):vec2(13.,6.))).g; strand=mix(strand,strand*.55+.62*smoothstep(.38,.66,cl),uWet*.85); } // nasse Haare kleben zu Strähnen zusammen
      if(vSh>0. && strand < vSh*.98) discard;
      float str=texture2D(uNoise,uvN*6.5).r; vec3 wn=texture2D(uNoise,vR.zy*2.6+vec2(.31+sx*.17,.1)).rgb, wm2=texture2D(uNoise,vR.zy*5.3+vec2(.7,.2+sx*.31)).rgb; float n1=wn.g-.5, n3=wm2.g-.5, n2=texture2D(uNoise,uvN*8.).b-.5;
      vec3 base=uCb, dark=uCd, light=uCl, cream=uCm; float hd0=step(.183,z)*step(.226,y);
      base=mix(base, base*vec3(.80,.82,.88), smoothstep(.19,.245,y)*step(z,.17)); base=mix(base,base*vec3(1.13,1.02,.86),smoothstep(.2,.13,y)); vec3 c=base; float st=0.;
      if(hd0>.5){ // Kopf: M auf der Stirn, Lidstrich, zwei Backenstreifen, helle Schnauze
        float fore=smoothstep(.286,.297,y)*smoothstep(.262,.240,z), fx=ax*(1.+(y-.30)*9.); st=max(st, fore*(1.-smoothstep(.17,.42,abs(fract(fx*95.+.12+n3*.35)-.5)*1.))*smoothstep(.034,.022,ax));
        float cy=y-.2745+ (ax-.02)*.35; float ln=smoothstep(.0028,.0010,abs(cy+(ax-.024)*.10-.0006+n3*.0015))+smoothstep(.0030,.0012,abs(cy+.0125+n3*.002)); st=max(st, ln*smoothstep(.023,.027,ax)*smoothstep(.255,.244,z)*smoothstep(.198,.212,z)*.95); st=max(st,smoothstep(.55,.8,wn.g+wm2.g*.4)*smoothstep(.215,.2,z)*.6);
        float eye=length((vec2(ax,y)-vec2(.0186,.2822+(ax-.0186)*.2))*vec2(.92,1.12)); float fr=step(.236,z); c=mix(c,cream,smoothstep(.0185,.0135,eye)*.75*fr*smoothstep(.0,.006,abs(y-.2822)+.002)); st*=mix(1.,smoothstep(.0145,.0175,eye),fr);
        float mz=smoothstep(.252,.262,z)*smoothstep(.274,.266,y); c=mix(c,cream,mz*.95); c=mix(c,cream,smoothstep(.258,.250,y)*smoothstep(.215,.235,z)*.9);
        c=mix(c,base*vec3(1.22,.92,.80),smoothstep(.0075,.003,ax)*smoothstep(.246,.258,z)*step(.270,y)*.8);
        if(uPat.x>.5) c=mix(c,vec3(.045,.034,.026),smoothstep(.0108,.0098,eye)*fr*.95); else c=mix(c,vec3(.03,.024,.022),smoothstep(.0112,.0099,eye)*fr*.85);
        for(int k=0;k<3;k++){ float q=length(vec2(ax-.0085-float(k)*.0021,(y-.2612-float(k-1)*.0026))); c=mix(c,c*.45,smoothstep(.0009,.0004,q)*step(.255,z)); }
        float mo=min(smoothstep(.0009,.0003,ax)*step(.2595,y)*step(y,.2672), 1.); mo=max(mo, smoothstep(.0010,.0004,abs(y-(.2592-.35*ax+22.*ax*ax)))*smoothstep(.0135,.0115,ax)); c=mix(c,vec3(.05,.025,.022),mo*step(.255,z)*.9);
      } else if(z<-.19){ float p=z*24.+n1*1.1; float f=abs(fract(p)-.5)*2.; st=(1.-smoothstep(.36,.62,f+n3*.5))*(.75+.4*smoothstep(-.2,.6,vRn.y)); c=mix(c,light,smoothstep(.2,.9,-vRn.y)*.35); st=max(st,smoothstep(-.405,-.422,z+n3*.01)*step(.5,uPat.x+uPat.z)); }
      else { // Makrelenzeichnung: verzweigte, unterbrochene Streifen, nach unten in halbe Beinringe
        float leg=1.-smoothstep(.095,.150,y+n1*.03), under=smoothstep(.12,.7,-vRn.y)*smoothstep(.10,.13,y), inner=smoothstep(.1,.7,-vRn.x*sx)*smoothstep(.175,.15,y), chest=smoothstep(.095,.14,z+n1*.02)*smoothstep(.25,.75,vRn.z-vRn.y*.35)*smoothstep(.05,.03,ax)*smoothstep(.245,.215,y);
        float ph=z*27.+n1*1.75+(y-.18)*6.*sign(z+.02)+n3*.55, f=abs(fract(ph)-.5)*2., w=.44+.42*(wm2.b-.5)+.25*(wn.b-.5); float sb=1.-smoothstep(w-.15,w+.14,f); sb*=smoothstep(.26,.44,texture2D(uNoise,vR.zy*vec2(3.3,7.)+vec2(.2+sx*.23,.6)).g+.16*smoothstep(.17,.23,y));
        float ph2=z*54.+n1*3.4+n3*1.1; sb=max(sb,(1.-smoothstep(.16,.42,abs(fract(ph2)-.5)*2.))*smoothstep(.5,.62,wm2.b*.5+wn.g*.5)*.55);
        float fl=abs(fract(y*33.+z*9.*sx+n1*2.+n3)-.5)*2.; float sl=(1.-smoothstep(.22,.55,fl+n3*.6))*smoothstep(.028,.05,y)*.85*smoothstep(-.35,.35,vRn.x*sx+vRn.z*.4);
        st=mix(sb*.95,sl,leg); if(z>.10) st=mix(st*.55,sl,leg); st*=1.-max(max(under,inner),chest);
        st=max(st,smoothstep(.012,.0045,ax+n3*.012)*smoothstep(.215,.232,y)*(.65+.5*wm2.b));
        c=mix(c,light,max(under,inner)*.88); c=mix(c,mix(light,cream,.6),chest*.9); c=mix(c,mix(light,cream,.7),smoothstep(.040,.016,y+n1*.012)*.9);
        if(y<.024){ float tz=max(smoothstep(.140,.146,z),smoothstep(-.124,-.118,z)*step(z,-.09)), tx=(ax-(z>0.?.043:.045))/.0072; c*=1.-.62*tz*smoothstep(.13,.05,abs(tx-clamp(floor(tx+.5),-1.,1.)))*smoothstep(-.5,.0,vRn.y); }
      }
      st=clamp(st,0.,1.); c*=1.+(h2.g-.5)*.30+(h1.g-.5)*.34; c=mix(c,mix(dark,base,.10+.16*h1.g),st*.93*uPat.x);
      if(uPat.y>.5){ float hd=step(.183,z)*step(.226,y), w=0.;
        if(uPat.z>.5){ float p1=texture2D(uNoise,vec2(z*1.55+.13,y*1.3+vR.x*2.3+.42)).g, p2=texture2D(uNoise,vec2(z*1.35+.61,y*1.5-vR.x*2.6+.17)).g; float o=smoothstep(.50,.525,p1), k=smoothstep(.53,.555,p2); if(hd>.5){ o=smoothstep(.002,.006,vR.x)*smoothstep(.274,.284,y); k=smoothstep(-.004,-.009,vR.x)*smoothstep(.279,.289,y); } if(z<-.19){ o=step(.5,fract(z*7.+n1)); k=1.-o; } c=mix(c,vec3(.60,.24,.065),o); c=mix(c,vec3(.03,.026,.026),k); }
        w=max(w,smoothstep(.058,.046,y+n1*.03)); w=max(w,smoothstep(.25,.6,-vRn.y)*smoothstep(.10,.13,y)*step(-.17,z)*(1.-hd)); w=max(w,smoothstep(.095,.125,z+n1*.03)*smoothstep(.05,.034,ax)*smoothstep(.245,.225,y)*smoothstep(.1,.4,vRn.z-vRn.y*.3)*(1.-hd));
        if(hd>.5){ w=max(w,smoothstep(.243,.253,z)*smoothstep(.277,.268,y)); w=max(w,smoothstep(.256,.249,y)); w=max(w,smoothstep(.0015,-.0015,ax-(.302-y)*.33)*step(.262,y)*step(.225,z)); }
        c=mix(c,uCm,w); }
      if(uPat.y<-.5){ float hd=step(.183,z)*step(.226,y), w=smoothstep(.115,.045,y+n1*.03)*(1.-hd)*step(-.24,z); w=max(w,smoothstep(-.175,-.215,z+n1*.02)); if(hd>.5) w=max(w,smoothstep(.030,.012,length(vec2(ax,(y-.272)*.9))+n1*.008)*smoothstep(.225,.243,z)); c=mix(c,uCd*(.8+.5*h1.g),w*.95); }
      if(uPat.z<-.5&&uPat.z>-1.5&&hd0<.5){ vec2 g0=vec2(z*31.,y*31.+sx*3.7)+n1*.35, i0=floor(g0); float m1=9.; for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 o=i0+vec2(float(a),float(b)); vec2 r=fract(sin(vec2(dot(o,vec2(127.1,311.7)),dot(o,vec2(269.5,183.3))))*43758.5); m1=min(m1,length(g0-o-.2-.6*r)); } float ring=smoothstep(.40,.34,m1+n3*.16)*smoothstep(.13,.21,m1+n3*.2); float low=smoothstep(.12,.07,y); ring=mix(ring,smoothstep(.3,.24,m1),max(low,step(z,-.19))); ring*=1.-smoothstep(.3,.8,-vRn.y)*.7; c=mix(c,base*vec3(.72,.56,.42),smoothstep(.22,.14,m1)*(1.-low)*.6); c=mix(c,dark,ring*.93); }
      if(uPat.z<-1.5){ vec2 g0=vec2(z*30.,(y+sx*.9)*30.), i0=floor(g0); vec2 r=fract(sin(vec2(dot(i0,vec2(127.1,311.7)),dot(i0,vec2(269.5,183.3))))*43758.5); float q=length(g0-i0-.25-.5*r); c+=mix(vec3(1.,.86,.5),vec3(.85,.92,1.),step(.5,r.y))*smoothstep(.17,.05,q)*step(.52,r.x)*(hd0>.5?0.:1.)*1.3; c=mix(c,uCl,smoothstep(.3,.75,wn.g+n3*.3)*.5); }
      if(y<.0045&&vRn.y<-.7) c=mix(uPat.x>.5||uPat.y>.5?vec3(.27,.165,.15):vec3(.13,.10,.10),c,smoothstep(-.8,-.7,vRn.y));
      c*=.82+.20*str+.22*n2; float rt=vSh>0.?vSh:clamp(1.-strand*.0-(vR.y<.03||z>.25&&hd0>.5?.12:.62),0.,1.); c*=mix(.52,1.27,rt)*(.88+.24*strand); c=mix(c,c*vec3(1.10,1.03,.92),h1.g*.5); float wm=uWet*(1.-.75*smoothstep(.245,.275,vR.y)*step(.17,vR.z)); c*=1.-wm*(.42+.30*smoothstep(.35,.7,texture2D(uNoise,uvN*vec2(3.2,11.)).g)); if(uSnow>.01){ float up=dot(normalize(vNormal),viewMatrix[1].xyz), q=smoothstep(.0,.35,up*1.1-.32+n1*.55+n2*.45-(1.-uSnow)*.95)*step(.10,y); c=mix(c,vec3(.90,.93,.98)*(.82+.18*strand),q*(.7+.3*rt)); } if(uJaw>.01&&vR.z>.245){ /* offenes Maul: die gedehnte Haut zwischen Lippe und Kinn ist dunkel, unten die Zunge */ float v=(vR.y-.2546)/.0044, e=abs(vR.x)/(.0098*sqrt(max(.02,1.-pow(abs(v-.55)*1.75,2.)))), in0=smoothstep(1.08,.92,e)*smoothstep(-.02,.06,v)*smoothstep(1.04,.96,v)*smoothstep(.02,.16,uJaw); vec3 mi=mix(vec3(.16,.035,.04),vec3(.62,.24,.25),smoothstep(.5,.3,v)*smoothstep(.75,.55,e)); c=mix(c,mi,in0); } diffuseColor.rgb=c;`)
      .replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.); outgoingLight += uWet*vec3(.75,.85,1.)*(.05*rim+.12*pow(max(normalize(vNormal).y*.8+dot(normalize(vNormal),normalize(vViewPosition))*.35,0.),9.)*(.35+1.3*vSh)); outgoingLight += diffuseColor.rgb*rim*.55; { vec3 vn=normalize(vNormal), t=normalize(cross(vn,vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x))+1e-4), hv=normalize(normalize((viewMatrix*vec4(.0,1.,.0,0.)).xyz)+normalize(vViewPosition)); float th=dot(t,hv); outgoingLight += diffuseColor.rgb*pow(max(1.-th*th,0.),24.)*.16*max(vn.y,0.)*uE[3].y; }\n{ float dp=uLev-eP().y; if(dp>0.&&uLev>-900.) outgoingLight=mix(outgoingLight,vec3(.046,.048,.034)*uE[3].y,smoothstep(0.,.12,dp)*.97); }\n#include <opaque_fragment>');
  };
  return m;
}
/** Haarkarte: R = Höhe der einzelnen, spitz zulaufenden Haare, G = ihr Farbton */
function hairTex() {
  const S = 512, N = 104, d = new Uint8Array(S * S * 4), rnd = (x: number, y: number, s: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.7) * 43758.5453; return v - Math.floor(v); }, c = S / N, H: number[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H.push(i + 0.1 + rnd(i, j, 1) * 0.8, j + 0.1 + rnd(i, j, 2) * 0.8, 0.45 + 0.55 * rnd(i, j, 3), rnd(i, j, 4));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x + 0.5) / c, v = (y + 0.5) / c, a = Math.floor(u), b = Math.floor(v); let m = 0, t = 0.5; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = (((b + q + N) % N) * N + ((a + p + N) % N)) * 4, dx = u - (H[k] + (a + p < 0 ? -N : a + p >= N ? N : 0)), dy = v - (H[k + 1] + (b + q < 0 ? -N : b + q >= N ? N : 0)), h = H[k + 2] * (1 - hyp(dx, dy) / 0.95); if (h > m) { m = h; t = H[k + 3]; } } const o = (y * S + x) * 4; d[o] = Math.min(255, m * 285); d[o + 1] = t * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4), rnd = (x: number, y: number, s: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4, sm = (n: number, s: number) => { const fx = (x / S) * n, fy = (y / S) * n, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), g = (i: number, j: number) => rnd((ix + i) % n, (iy + j) % n, s); return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; }; d[o] = rnd(x >> 1, y >> 1, 1) * 255; d[o + 1] = (sm(8, 2) * 0.6 + sm(16, 3) * 0.4) * 255; d[o + 2] = sm(64, 4) * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
