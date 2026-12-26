import * as THREE from 'three';
import { RGB, V3 } from '../world/geo';
import { GHOST, nearShade } from '../world/field';
/** Bewegliche Figuren als Instanzen: Gelenke drehen im Vertexshader, die CPU liefert je Figur nur Lage und 4 Bewegungswerte.
 *  Gelenk 1 (Hüfte, Schulter, Flügelansatz) und Gelenk 2 (Knie, Ellbogen) drehen um die x-Achse, Flügel um die z-Achse. */
const HEAD = `attribute vec4 an; attribute vec4 j1; attribute vec4 j2; attribute vec4 cA; attribute vec3 cB; attribute vec3 cC; attribute vec3 cD; attribute float slot; uniform float uCold;
/* slot = Farbplatz + 8 x Zubehör; Zubehör 1-3 nur bei Kälte, 9 nur sonst; cA.w = Bitmaske der Figur */
float SL(){ return mod(slot,8.); } bool has(){ float p=floor(slot/8.+.01); return p<.5 || (mod(floor(cA.w*exp2(-p)+.001),2.)>.5 && (p>3.5||uCold>.5) && ((p!=9.&&p!=12.)||uCold<.5)); }
vec3 rx(vec3 p,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c)+o; }
vec3 rz(vec3 p,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)+o; }`;
/** 1 = kalt: Mützen, Schals, Mäntel (setzt life.ts) */
export const COLD = { value: 0 };
const CLOTH = `float hh=0.; { vec3 p=vLp; float a=atan(p.x,p.z); if(vSl>.5&&vSl<2.5){ float w=eN(vec2(a*2.2+p.y*3.,p.y*13.))-.5, j=exp(-pow((p.y-1.12)/.08,2.))+exp(-pow((p.y-.5)/.07,2.))+exp(-pow((p.y-.95)/.06,2.))+exp(-pow((p.y-.13)/.05,2.)); hh=.009*w+.0045*j*sin(p.y*95.+eN(p.xy*9.)*7.+p.x*22.); vec3 q=p*620.; float fd=max(fwidth(q.x),max(fwidth(q.y),fwidth(q.z))); diffuseColor.rgb*=1.+.10*(sin(q.x+q.z)*sin(q.y))*smoothstep(1.3,.3,fd); diffuseColor.rgb*=.88+.24*eN(vec2(a*3.,p.y*7.)); } else if(vSl>2.5&&vSl<3.5){ float s=eN(vec2(a*46.,p.y*9.)); hh=.004*s; diffuseColor.rgb*=.68+.62*s; } else if(vSl>3.5&&p.y>1.55&&p.z>.0){ diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,.80,.76),.55*smoothstep(.028,.0,length(vec2(abs(p.x)-.042,p.y-1.618)))); vec2 e=vec2(abs(p.x)-.031,p.y-1.668); diffuseColor.rgb*=(1.-.26*smoothstep(.024,.006,length(e*vec2(.75,1.2))))*(1.-.22*smoothstep(.014,.0,abs(p.y-1.614))*smoothstep(.02,.0,abs(p.x)))*(1.-.18*smoothstep(1.685,1.715,p.y))*(1.-.30*smoothstep(1.575,1.55,p.y)); } }`;
const FOLD = `if(hh!=0.){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gr=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(dt)*normal-gr*smoothstep(12.,5.,vViewPosition.z)); }`;
/** fine = Kleidungsfalten, Webstruktur und Haarsträhnen (nur Figuren in der Nähe) */
export function swarmMaterial(move: string, fine = false) {
  const patch = (s: any, col: boolean) => { s.uniforms.uCold = COLD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', `#include <begin_vertex>\n vec3 P=transformed; ${move} if(!has()) P=vec3(0.,1.,0.); transformed=P; ${fine && col ? 'vLp=position; vSl=SL();' : ''}`);
    if (fine && col) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying float vSl;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying float vSl;').replace('#include <color_fragment>', '#include <color_fragment>\n' + CLOTH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FOLD); }
    if (col) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n { float q=SL(); vColor.rgb*= q<.5?vec3(1.):q<1.5?mix(vec3(dot(cA.rgb,vec3(.3,.55,.15))),cA.rgb,.72)*.92:q<2.5?mix(vec3(dot(cB,vec3(.3,.55,.15))),cB,.8):q<3.5?cC:q<4.5?cD:mix(vec3(dot(cA.rgb,vec3(.33))),cA.brg,.6)*.62+.05; }'); };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.defines = { NOSNOW: '' }; m.onBeforeCompile = (s) => patch(s, true); const d = new THREE.MeshDepthMaterial(); d.onBeforeCompile = (s) => patch(s, false); m.customProgramCacheKey = () => (fine ? 'f' : '') + move; d.customProgramCacheKey = () => 'd' + move; return { m, d };
}
/** Netzbauer mit Farbplatz (0 fest, 1..4 je Figur) und Gelenken */
export class Body {
  p: number[] = []; n: number[] = []; c: number[] = []; s: number[] = []; a: number[] = []; b: number[] = []; i: number[] = []; slot = 0; col: RGB = [1, 1, 1]; j1 = [0, 0, 0, 0]; j2 = [0, 0, 0, 0];
  /** j: Gelenke [y, z, Stärke, Phase] */
  set(slot: number, col: RGB = [1, 1, 1], j1 = [0, 0, 0, 0], j2 = [0, 0, 0, 0]) { this.slot = slot; this.col = col; this.j1 = j1; this.j2 = j2; return this; }
  v(p: V3, n: V3) { this.p.push(...p); this.n.push(...n); this.c.push(...this.col); this.s.push(this.slot); this.a.push(...this.j1); this.b.push(...this.j2); return this.p.length / 3 - 1; }
  tri(a: V3, b: V3, c: V3) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, m: V3 = [n[0] / l, n[1] / l, n[2] / l]; this.i.push(this.v(a, m), this.v(b, m), this.v(c, m)); return this; }
  quad(a: V3, b: V3, c: V3, d: V3) { return this.tri(a, b, c).tri(a, c, d); }
  /** Schlauch durch elliptische Ringe [x,y,z,rx,ry]; Achse frei, Ringe liegen quer zur mittleren Richtung */
  loft(R: number[][], seg = 8, cap = true) {
    const A = new THREE.Vector3(...(R[0].slice(0, 3) as V3)), Z = new THREE.Vector3(...(R.at(-1)!.slice(0, 3) as V3)).sub(A).normalize(), X = new THREE.Vector3(1, 0, 0); if (Math.abs(Z.x) > 0.8) X.set(0, 0, 1); const Y = new THREE.Vector3().crossVectors(Z, X).normalize(); X.crossVectors(Y, Z).normalize(); const k = this.p.length / 3;
    R.forEach((r, q) => { const a = R[Math.max(0, q - 1)], b = R[Math.min(R.length - 1, q + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, sl = ((a[3] + a[4]) - (b[3] + b[4])) / 2 / dl; for (let i = 0; i < seg; i++) { const w = (i / seg) * 6.2832, c = Math.cos(w), s = Math.sin(w), N = new THREE.Vector3().addScaledVector(X, c / Math.max(r[3], 1e-4)).addScaledVector(Y, s / Math.max(r[4], 1e-4)).normalize().addScaledVector(Z, sl).normalize(); this.v([r[0] + X.x * c * r[3] + Y.x * s * r[4], r[1] + X.y * c * r[3] + Y.y * s * r[4], r[2] + X.z * c * r[3] + Y.z * s * r[4]], [N.x, N.y, N.z]); } });
    for (let q = 0; q + 1 < R.length; q++) for (let i = 0; i < seg; i++) { const a = k + q * seg + i, b = k + q * seg + ((i + 1) % seg); this.i.push(a, b, b + seg, a, b + seg, a + seg); }
    if (cap) for (const [q, s] of [[0, -1], [R.length - 1, 1]]) { const r = R[q], m = this.v([r[0], r[1], r[2]], [Z.x * s, Z.y * s, Z.z * s]); for (let i = 0; i < seg; i++) this.i.push(m, k + q * seg + (s > 0 ? i : (i + 1) % seg), k + q * seg + (s > 0 ? (i + 1) % seg : i)); } return this;
  }
  /** gewölbte Fläche a-c (vorne oben/unten) nach e-d (hinten oben/unten), etwa ein angelegter Flügel; f = Farbe je Stelle */
  patch(a: V3, c: V3, d: V3, e: V3, nu: number, nv: number, bulge: V3, f: (u: number, v: number) => RGB) {
    const k = this.p.length / 3, P = (u: number, v: number): V3 => [0, 1, 2].map((q) => { const t = a[q] + (e[q] - a[q]) * u, w = c[q] + (d[q] - c[q]) * u; return t + (w - t) * v + bulge[q] * Math.sin(v * Math.PI) * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI); }) as V3, old = this.col; let turn = 0;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = P(u, v), x = P(u + 0.02, v), y = P(u, v + 0.02), A = [x[0] - p[0], x[1] - p[1], x[2] - p[2]], B = [y[0] - p[0], y[1] - p[1], y[2] - p[2]]; let n: V3 = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...n) || 1, s = n[0] * bulge[0] + n[1] * bulge[1] + n[2] * bulge[2] < 0 ? -1 : 1; turn += s; n = [(n[0] / l) * s, (n[1] / l) * s, (n[2] / l) * s]; this.col = f(u, v); this.v(p, n); } this.col = old;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = k + i * (nv + 1) + j; turn < 0 ? this.i.push(q, q + 1, q + nv + 2, q, q + nv + 2, q + nv + 1) : this.i.push(q, q + nv + 2, q + 1, q, q + nv + 1, q + nv + 2); } return this;
  }
  /** Ellipsoid */
  ball(c: V3, r: V3, seg = 8, rows = 5) { const k = this.p.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) { const t = (j / rows) * Math.PI, w = (i / seg) * 6.2832, x = Math.sin(t) * Math.cos(w), y = Math.cos(t), z = Math.sin(t) * Math.sin(w), l = Math.hypot(x / r[0], y / r[1], z / r[2]); this.v([c[0] + x * r[0], c[1] + y * r[1], c[2] + z * r[2]], [x / r[0] / l, y / r[1] / l, z / r[2] / l]); } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = k + j * seg + i, b = k + j * seg + ((i + 1) % seg); this.i.push(a, b, b + seg, a, b + seg, a + seg); } return this; }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) { const P = (i: number): V3 => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]; for (const [a, b, c, d] of [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]]) this.quad(P(a), P(b), P(c), P(d)); return this; }
  build() { const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('slot', this.s, 1); f('j1', this.a, 4); f('j2', this.b, 4); g.setIndex(this.i); return g; }
}
const QM = new THREE.Matrix4(), QP = new THREE.Vector3(), QS = new THREE.Vector3();
/** Schwarm gleicher Figuren mit fester Höchstzahl: ein Zeichenaufruf */
export class Swarm {
  mesh: THREE.InstancedMesh; private ghost?: THREE.InstancedMesh; private an: THREE.InstancedBufferAttribute; private cols: THREE.InstancedBufferAttribute[] = []; n = 0; private M: Float32Array;
  constructor(geo: THREE.BufferGeometry, mat: { m: THREE.Material; d: THREE.Material }, public max: number, cast = true, /** einfaches Netz, das statt des feinen den Schatten wirft */ shade?: THREE.BufferGeometry) {
    const g = geo.clone(); g.setAttribute('an', (this.an = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage) as any)); ['cA', 'cB', 'cC', 'cD'].forEach((c, i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * (i ? 3 : 4)).fill(1), i ? 3 : 4); g.setAttribute(c, a); this.cols.push(a); });
    this.mesh = new THREE.InstancedMesh(g, mat.m, max); this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.mesh.customDepthMaterial = mat.d; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.visible = false; this.M = this.mesh.instanceMatrix.array as Float32Array;
    nearShade(this.mesh, () => this.near);
    if (shade) { const s = shade.clone(); s.setAttribute('an', this.an); const o = (this.ghost = new THREE.InstancedMesh(s, GHOST, 1)); o.instanceMatrix = this.mesh.instanceMatrix; o.customDepthMaterial = mat.d; o.castShadow = true; o.frustumCulled = false; o.count = 0; this.mesh.castShadow = false; this.mesh.add(o); nearShade(o, () => this.near); }
  }
  begin() { this.n = this.near = 0; }
  /** Mitte und Weite, in der Figuren Schatten werfen (setzt life.ts) */ static eye = { x: 0, z: 0, r: 36 }; private near = 0; private last = 0;
  /** Figur eintragen; pitch = Nase hoch */
  put(x: number, y: number, z: number, yaw: number, s: number, a0: number, a1 = 0, a2 = 0, a3 = 0, cols?: Float32Array, pitch = 0, roll = 0) {
    let i = this.n; if (i >= this.max) return; this.n++; if (Math.hypot(x - Swarm.eye.x, z - Swarm.eye.z) < Swarm.eye.r) { const f = this.near++; if (f < i) { for (const [a, k] of [[this.mesh.instanceMatrix, 16], [this.an, 4], ...this.cols.map((c) => [c, c.itemSize])] as [THREE.InstancedBufferAttribute, number][]) (a.array as Float32Array).copyWithin(i * k, f * k, f * k + k); i = f; } } this.last = i; const o = i * 16, M = this.M, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll); // Spalten: rechts, oben, vorne
    const fx = sy * cp, fy = sp, fz = cy * cp, ux = -sy * sp, uy = cp, uz = -cy * sp, rx = cy, rz = -sy; M[o] = (rx * cr + ux * sr) * s; M[o + 1] = uy * sr * s; M[o + 2] = (rz * cr + uz * sr) * s; M[o + 3] = 0; M[o + 4] = (ux * cr - rx * sr) * s; M[o + 5] = uy * cr * s; M[o + 6] = (uz * cr - rz * sr) * s; M[o + 7] = 0; M[o + 8] = fx * s; M[o + 9] = fy * s; M[o + 10] = fz * s; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    const A = this.an.array as Float32Array; A[i * 4] = a0; A[i * 4 + 1] = a1; A[i * 4 + 2] = a2; A[i * 4 + 3] = a3; if (cols) for (let k = 0; k < 4; k++) { const c = this.cols[k], w = c.itemSize, B = c.array as Float32Array; for (let q = 0; q < 3; q++) B[i * w + q] = cols[k * 3 + q]; if (!k) B[i * 4 + 3] = cols[12] ?? 128; }
  }
  /** mit freier Drehung */
  putQ(x: number, y: number, z: number, q: THREE.Quaternion, s: number, cols: Float32Array) { const n = this.n; this.put(x, y, z, 0, s, 0, 0, 0, 0, cols); const i = this.last; if (this.n > n) QM.compose(QP.set(x, y, z), q, QS.setScalar(s)).toArray(this.M, i * 16); }
  end() { const m = this.mesh, n = this.n; m.count = n; m.visible = n > 0; if (this.ghost) this.ghost.count = n; if (!n) return; for (const [a, k] of [[m.instanceMatrix, 16], [this.an, 4], ...this.cols.map((c) => [c, c.itemSize])] as [THREE.InstancedBufferAttribute, number][]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } }
}
