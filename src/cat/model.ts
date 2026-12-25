import * as THREE from 'three';
import { clamp, smooth } from '../util';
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
  // Rumpf: tiefe Brust, eingezogener Bauch, runde Kruppe
  add('pel', [0, 0.2, -0.158], [0, 0.198, -0.095], 0.04, 0.05); add('sp1', [0, 0.196, -0.095], [0, 0.186, -0.02], 0.049, 0.052); add('sp2', [0, 0.186, -0.02], [0, 0.181, 0.055], 0.052, 0.056); add('che', [0, 0.181, 0.055], [0, 0.186, 0.118], 0.057, 0.05); add('che', [0, 0.158, 0.075], [0, 0.17, 0.135], 0.036, 0.034);
  // Hals und Kopf
  add('nek', [0, 0.208, 0.125], [0, 0.262, 0.195], 0.045, 0.034, 0.024);
  add('hed', [0, 0.281, 0.212], [0, 0.279, 0.226], 0.0385, 0.037, 0.014); for (const s of [1, -1]) { add('hed', [0.019 * s, 0.265, 0.228], [0.012 * s, 0.264, 0.243], 0.0225, 0.0165, 0.012); add('hed', [0.0075 * s, 0.262, 0.262], [0.0065 * s, 0.262, 0.266], 0.0118, 0.0112, 0.008); }
  add('hed', [0, 0.281, 0.24], [0, 0.271, 0.27], 0.0165, 0.0085, 0.012); add('hed', [0, 0.253, 0.24], [0, 0.2525, 0.262], 0.0135, 0.0085, 0.01);
  for (let i = 0; i < TAIL_N; i++) { const r = (k: number) => 0.0135 - 0.0045 * (k / TAIL_N); add('t' + i, [0, TAIL0[1], TAIL0[2] - i * TAIL_L], [0, TAIL0[1], TAIL0[2] - (i + 1) * TAIL_L], i ? r(i) : 0.0175, r(i + 1), i ? 0.004 : 0.016); }
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', m = (p: P) => mir(p, s);
    add('fem' + n, m([0.031, 0.19, -0.122]), m([0.045, 0.128, -0.086]), 0.043, 0.0265, 0.022); add('tib' + n, m(R.knee), m([0.047, 0.09, -0.125]), 0.0235, 0.0155, 0.014); add('tib' + n, m([0.047, 0.09, -0.125]), m(R.hock), 0.0155, 0.0095, 0.008);
    add('met' + n, m(R.hock), m(R.hball), 0.0102, 0.0108, 0.006); add('hto' + n, m(R.hball), m(R.htoe), 0.0122, 0.0098, 0.006);
    add('sca' + n, m(R.scap), m([0.041, 0.176, 0.118]), 0.025, 0.029, 0.022); add('hum' + n, m(R.sho), m(R.elb), 0.027, 0.0185, 0.016); add('rad' + n, m(R.elb), m(R.wri), 0.0172, 0.0104, 0.008); add('mca' + n, m(R.wri), m(R.fball), 0.0108, 0.0112, 0.005); add('fto' + n, m(R.fball), m(R.ftoe), 0.0128, 0.0102, 0.006);
    for (const [b, q] of [['fto', R.ftoe], ['hto', R.htoe]] as [string, P][]) for (const t of [-0.0092, 0, 0.0092]) add(b + n, m([q[0] + t, q[1] - 0.0005, q[2] - 0.004]), m([q[0] + t * 1.12, q[1] - 0.002, q[2] + (t ? 0.002 : 0.006)]), 0.0072, 0.0066, 0.0035);
  }
  return o;
}
function coneDist(c: Cone, x: number, y: number, z: number) {
  const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], dz = c.b[2] - c.a[2], px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)), a = px - dx * t, b = py - dy * t, e = pz - dz * t;
  return Math.sqrt(a * a + b * b + e * e) - (c.ra + (c.rb - c.ra) * t);
}
export function buildCatGeometry(h = 0.0046) {
  const C = cones(), mn = [-0.085, -0.004, -0.47], mx = [0.085, 0.335, 0.295], N = mn.map((v, i) => Math.ceil((mx[i] - v) / h) + 1), [nx, ny, nz] = N;
  const field = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), sd = new Float32Array(C.length);
  // smin nur über nahe Kegel; Reihenfolge = Verschmelzungsradius der Zone
  const dist = (x: number, y: number, z: number) => { let d = 1; for (const c of C) { const e = coneDist(c, x, y, z); if (e > d + c.k) continue; const q = Math.max(c.k - Math.abs(d - e), 0) / c.k; d = Math.min(d, e) - q * q * c.k * 0.25; } return d; };
  const G = 4; for (let K = 0; K < nz; K += G) for (let J = 0; J < ny; J += G) for (let I = 0; I < nx; I += G) { // grob vorprüfen
    const d = dist(mn[0] + (I + G / 2) * h, mn[1] + (J + G / 2) * h, mn[2] + (K + G / 2) * h); if (Math.abs(d) > h * G * 1.2) { if (d < 0) for (let k = K; k < Math.min(K + G, nz); k++) for (let j = J; j < Math.min(J + G, ny); j++) for (let i = I; i < Math.min(I + G, nx); i++) field[at(i, j, k)] = -1; continue; }
    for (let k = K; k < Math.min(K + G, nz); k++) for (let j = J; j < Math.min(J + G, ny); j++) for (let i = I; i < Math.min(I + G, nx); i++) field[at(i, j, k)] = dist(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h);
  }
  // Surface Nets
  const idx = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], tri: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v: number[] = []; for (let q = 0; q < 8; q++) { const f = field[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v.push(f); if (f < 0) m++; } if (!m || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const b = a | e; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (e === 1 ? t : 0); sy += ((a >> 1) & 1) + (e === 2 ? t : 0); sz += (a >> 2) + (e === 4 ? t : 0); n++; }
    idx[at(i, j, k)] = pos.length / 3; pos.push(mn[0] + (i + sx / n) * h, mn[1] + (j + sy / n) * h, mn[2] + (k + sz / n) * h);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const f = field[at(i, j, k)] < 0; const Q = (a: number, b: number, c: number, d: number, fl: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? tri.push(a, b, c, a, c, d) : tri.push(a, c, b, a, d, c); };
    if (f !== field[at(i + 1, j, k)] < 0) Q(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)], f);
    if (f !== field[at(i, j + 1, k)] < 0) Q(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[at(i, j, k)], idx[at(i, j, k - 1)], f);
    if (f !== field[at(i, j, k + 1)] < 0) Q(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)], f); }
  const nV = pos.length / 3, nor = new Float32Array(nV * 3), si = new Uint8Array(nV * 4), sw = new Float32Array(nV * 4), fur = new Float32Array(nV);
  const isL = (b: number) => BONES[b].endsWith('L'), isR = (b: number) => BONES[b].endsWith('R') && BONES[b].length > 3;
  for (let v = 0; v < nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], e = 0.0012; let gx = dist(x + e, y, z) - dist(x - e, y, z), gy = dist(x, y + e, z) - dist(x, y - e, z), gz = dist(x, y, z + e) - dist(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l;
    const w = new Float32Array(BONES.length); let dm = 1e9; C.forEach((c, i) => { sd[i] = coneDist(c, x, y, z); if ((x > 0.004 && isR(c.bone)) || (x < -0.004 && isL(c.bone))) sd[i] += 0.05; dm = Math.min(dm, sd[i]); });
    const soft = y < 0.12 ? 0.0042 : z < -0.19 ? 0.007 : 0.012; C.forEach((c, i) => { w[c.bone] = Math.max(w[c.bone], Math.exp(-(sd[i] - dm) / soft)); });
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), s = top.reduce((a, b) => a + w[b], 0); top.forEach((b, i) => { si[v * 4 + i] = b; sw[v * 4 + i] = w[b] / s; });
    // Felllänge: kurz an Gesicht und Pfoten, lang an Bauch, Hals, Hosen, Schwanz
    let f = 1; if (z > 0.18 && y > 0.22) f = z > 0.243 ? 0.16 : 0.55; else if (z < -0.19) f = 1.15; else if (y < 0.1) f = 0.25 + 0.5 * smooth(0.03, 0.1, y); else if (z > 0.13) f = 1.2; if (y < 0.022) f = 0.12; fur[v] = f;
  }
  return { pos: new Float32Array(pos), nor, si, sw, fur, tri: new Uint32Array(tri), dist };
}
const v3 = () => ({ value: new THREE.Vector3() }), noise = { value: null as THREE.Texture | null };
/** Werte je Katze: Augensicht, Nässe, Fellfarben (Grund, Streifen, hell, Schnauze), Muster */
export const newUniforms = () => ({ uFP: { value: 0 }, uWet: { value: 0 }, uNoise: noise, uCb: v3(), uCd: v3(), uCl: v3(), uCm: v3(), uPat: v3() });
export const catUniforms = newUniforms();
/** Fell: Tigerzeichnung aus Ruhekoordinaten + wenige Fellschalen */
export function catMaterial(U = catUniforms) {
  if (!noise.value) noise.value = noiseTex();
  const m = new THREE.MeshLambertMaterial(); m.defines = { NOSNOW: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shell; attribute float furL; varying vec3 vR; varying vec3 vRn; varying float vSh; uniform float uWet;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normal*shell*furL*.0085*(1.-.72*uWet*(1.-.8*smoothstep(.24,.275,position.y)*step(.17,position.z))) + vec3(0.,-.0022,-.0045)*shell*shell*furL; vR = position; vRn = normal; vSh = shell;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vR; varying vec3 vRn; varying float vSh; uniform sampler2D uNoise; uniform float uFP; uniform float uWet; uniform vec3 uCb; uniform vec3 uCd; uniform vec3 uCl; uniform vec3 uCm; uniform vec3 uPat;
      float band(float v,float w){ float f=abs(fract(v)-.5)*2.; return smoothstep(w,w+.32,f); }`)
      .replace('#include <color_fragment>', `
      if(uFP>.5 && (vR.z<.03 || vR.y>.118)) discard;
      vec3 an=abs(vRn); vec2 uvN = an.y>an.x&&an.y>an.z ? vR.xz : an.x>an.z ? vR.zy : vR.xy;
      vec4 nz = texture2D(uNoise, uvN*vec2(7.5,9.)); float n0=texture2D(uNoise,uvN*2.1).b-.5; float str = texture2D(uNoise, uvN*6.5).r;
      vec2 hs=an.y>an.x&&an.y>an.z?vec2(15.,7.5):an.x>an.z?vec2(7.5,15.):vec2(12.,11.); float strand=texture2D(uNoise,uvN*hs+n0*.02).r; if(vSh>0.){ if(strand < vSh*.90) discard; }
      float n1 = texture2D(uNoise, vR.zy*1.7+vec2(.3,.1)).g-.5, n2 = nz.b-.5, ax=abs(vR.x), y=vR.y, z=vR.z;
      vec3 base=uCb, dark=uCd, light=uCl, cream=uCm;
      base=mix(base, base*vec3(.825,.857,.93), smoothstep(.20,.245,y)*step(z,.17)); vec3 c=base; float st=0.;
      if(z>.183 && y>.226){ // Kopf
        float fore=smoothstep(.278,.292,y); st=max(st, fore*(1.-band(ax*62.+n1*.5+.18,.42))*smoothstep(.262,.235,z));
        float ch=smoothstep(.012,.024,ax)*smoothstep(.292,.275,y); st=max(st, ch*(1.-band((y-.62*z)*44.+n1*.9,.35))*smoothstep(.252,.236,z)*.8);
        float mz=smoothstep(.244,.258,z)*smoothstep(.276,.264,y); c=mix(c,cream,mz); c=mix(c,cream,smoothstep(.257,.250,y)*smoothstep(.225,.24,z));
        float eye=length((vec2(ax,y)-vec2(.0185,.2835))*vec2(1.,1.15)); c=mix(c,cream,(smoothstep(.0165,.0125,eye))*.45*step(.232,z)); st*=smoothstep(.0125,.017,eye);
        c=mix(c,base*vec3(1.12,.95,.93),smoothstep(.0065,.003,ax)*smoothstep(.243,.255,z)*step(.270,y));
      } else if(z<-.19){ st=(1.-band(z*27.+n1*.35,.30)); c=mix(c,dark,smoothstep(-.405,-.425,z)*step(.5,uPat.x+uPat.z)); }
      else { // Rumpf mit Makrelenstreifen, nach unten in Beinringe übergehend
        float leg=1.-smoothstep(.095,.150,y+n1*.02), under=smoothstep(.15,.75,-vRn.y)*smoothstep(.10,.13,y), inner=smoothstep(.1,.7,-vRn.x*sign(vR.x))*smoothstep(.175,.15,y);
        float sb=(1.-band(z*31.+n1*1.7+(y-.18)*3.*sign(z+.02),.50))*.82, sl=(1.-band(y*36.+z*6.+n1*.8,.55))*smoothstep(.018,.04,y)*.72;
        st=mix(sb,sl,leg)*(1.-max(under,inner)); if(z>.10) st=mix(st*.55,sl,leg);
        st=max(st, smoothstep(.013,.005,ax+n1*.008)*smoothstep(.215,.235,y)*.9);
        c=mix(c,light,max(under,inner)*.85); c=mix(c,light,smoothstep(.045,.012,y)*.75);
      }
      st*=.72+.75*texture2D(uNoise,vR.zy*3.1+vR.x*2.).g*.6;
      c=mix(c,dark,clamp(st,0.,1.)*.88*uPat.x);
      if(uPat.y>.5){ float hd=step(.183,z)*step(.226,y), w=0.;
        if(uPat.z>.5){ float p1=texture2D(uNoise,vec2(z*1.55+.13,y*1.3+vR.x*2.3+.42)).g, p2=texture2D(uNoise,vec2(z*1.35+.61,y*1.5-vR.x*2.6+.17)).g; float o=smoothstep(.50,.525,p1), k=smoothstep(.53,.555,p2); if(hd>.5){ o=smoothstep(.002,.006,vR.x)*smoothstep(.274,.284,y); k=smoothstep(-.004,-.009,vR.x)*smoothstep(.279,.289,y); } if(z<-.19){ o=step(.5,fract(z*7.+n1)); k=1.-o; } c=mix(c,vec3(.60,.24,.065),o); c=mix(c,vec3(.03,.026,.026),k); }
        w=max(w,smoothstep(.058,.046,y+n1*.03)); w=max(w,smoothstep(.25,.6,-vRn.y)*smoothstep(.10,.13,y)*step(-.17,z)*(1.-hd)); w=max(w,smoothstep(.095,.125,z+n1*.03)*smoothstep(.05,.034,ax)*smoothstep(.245,.225,y)*smoothstep(.1,.4,vRn.z-vRn.y*.3)*(1.-hd));
        if(hd>.5){ w=max(w,smoothstep(.243,.253,z)*smoothstep(.277,.268,y)); w=max(w,smoothstep(.256,.249,y)); w=max(w,smoothstep(.0015,-.0015,ax-(.302-y)*.33)*step(.262,y)*step(.225,z)); }
        c=mix(c,uCm,w); }
      c*=.74+.30*str+.26*strand+.22*n2; c=mix(c,c*vec3(1.10,1.03,.92),strand*.5); c*=mix(.62,1.12,vSh>0.?vSh:.25); float wm=uWet*(1.-.75*smoothstep(.245,.275,vR.y)*step(.17,vR.z)); c*=1.-wm*(.42+.30*smoothstep(.35,.7,texture2D(uNoise,uvN*vec2(3.2,11.)).g)); diffuseColor.rgb=c;`)
      .replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.); outgoingLight += uWet*vec3(.75,.85,1.)*(.05*rim+.16*pow(max(normalize(vNormal).y*.8+dot(normalize(vNormal),normalize(vViewPosition))*.35,0.),14.)); outgoingLight += diffuseColor.rgb*rim*.55; { vec3 vn=normalize(vNormal), t=normalize(cross(vn,vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x))+1e-4), hv=normalize(normalize((viewMatrix*vec4(.0,1.,.0,0.)).xyz)+normalize(vViewPosition)); float th=dot(t,hv); outgoingLight += diffuseColor.rgb*pow(max(1.-th*th,0.),24.)*.16*max(vn.y,0.)*uE[3].y; }\n#include <opaque_fragment>');
  };
  return m;
}
function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4), rnd = (x: number, y: number, s: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4, sm = (n: number, s: number) => { const fx = (x / S) * n, fy = (y / S) * n, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), g = (i: number, j: number) => rnd((ix + i) % n, (iy + j) % n, s); return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; }; d[o] = rnd(x >> 1, y >> 1, 1) * 255; d[o + 1] = (sm(8, 2) * 0.6 + sm(16, 3) * 0.4) * 255; d[o + 2] = sm(64, 4) * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
