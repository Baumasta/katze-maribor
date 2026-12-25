import * as THREE from 'three';
import { boneIndex as B, BONES, buildCatGeometry, catMaterial, catUniforms, newUniforms, REST, restSegments, TAIL_N, TAIL_L } from './model';
import { clamp, damp, fract, lerp, smooth, wrapPi } from '../util';
import { noPose, Pose } from './acts';
import { COAT, COLLAR, EYES, Look } from './look';
import { Limb, limbAt, limbNear, OnLimb } from '../world/limbs';
import { Collision, Trunk, trunkR } from '../collision';
const V = THREE.Vector3, v3 = (a: number[]) => new V(a[0], a[1], a[2]), X = new V(1, 0, 0), Y = new V(0, 1, 0), ZA = new V(0, 0, 1);
const len = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const R = REST, LF = { u: len(R.sho, R.elb), l: len(R.elb, R.wri), m: len(R.wri, R.fball) }, LH = { u: len(R.hip, R.knee), l: len(R.knee, R.hock), m: len(R.hock, R.hball) };
const m4 = new THREE.Matrix4(), t1 = new V(), t2 = new V(), t3 = new V();
/** Orientierung mit z entlang der Strecke, x möglichst seitlich */
function frame(q: THREE.Quaternion, a: THREE.Vector3, b: THREE.Vector3, side = X) { t3.subVectors(b, a).normalize(); t2.crossVectors(t3, side).normalize(); t1.crossVectors(t2, t3); return q.setFromRotationMatrix(m4.makeBasis(t1, t2, t3)); }

interface Leg { front: boolean; s: number; off: number; pos: THREE.Vector3; from: THREE.Vector3; swing: boolean; t: number; name: string; lift: number }
export interface RigIn { x: number; y: number; z: number; yaw: number; v: number; vy: number; yawRate: number; mode: 'ground' | 'crouch' | 'air' | 'land'; modeT: number; sneak: number; sit: number; lookYaw: number; lookPitch: number; swim: number; shake: number;
  /** am Stamm: (x,z) sind Bogenmaß und Höhe auf der abgerollten Rinde, back = rückwärts */
  pose?: Pose | null; climb?: { t: Trunk; a: number; h: number; back: boolean }; /** steht auf diesem Ast */ limb?: Limb; /** harte Landung 0..1 */ hard?: number }
/** Lage am Stamm: Ursprung auf der Rinde, vorne = oben, Rücken zeigt nach außen */
export function trunkFrame(t: Trunk, a: number, h: number, p: THREE.Vector3, q: THREE.Quaternion) { const R = trunkR(t, h), up = Math.max(0, h - 0.35), s = Math.sin(a), c = Math.cos(a); p.set(t.x + t.lx * up + s * R, (t.y ?? 0) + h + 0.12, t.z + t.lz * up + c * R); return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-c, 0, s), new THREE.Vector3(s, 0, c), new THREE.Vector3(0, 1, 0))); }

const FLAT = noPose(), PIV = 0.15;
export class CatRig {
  group = new THREE.Group(); bones: THREE.Bone[] = []; mesh: THREE.SkinnedMesh; head = new THREE.Group(); ears: THREE.Object3D[] = []; lids: THREE.Mesh[] = [];
  phase = 0; legs: Leg[]; eye = new V(); debug = '';
  private base = new THREE.BufferGeometry(); private shells = 7; private skin = 0; private fur = 0;
  private S = { bob: 0, pitch: 0, flex: 0, gR: 0, gF: 0, bend: 0, wg: 0, wt: 0, crouch: 0, sit: 0, air: 0, headY: 0, headP: 0, swim: 0, clm: 0, lookY: 0, lookP: 0, blink: 0, ear: 0, stretch: 0, duty: 0.6, stride: 0.3 };
  private tail = Array.from({ length: TAIL_N }, () => ({ p: 0, y: 0 })); private time = 0; private earT = [0, 0]; private pr = 0; private prA = 0; /** Ohren zucken zu einem Geräusch in Richtung a */ prick(a: number) { this.pr = 0.9; this.prA = a; this.earT[a > 0 ? 0 : 1] = 0.16; } private blinkT = 2; private first = true; private stepNeed = false;
 caster: THREE.SkinnedMesh; private u = catUniforms; private npc = false; private collar!: THREE.Mesh; private mats!: { ear: THREE.MeshLambertMaterial[]; lid: THREE.MeshLambertMaterial; nose: THREE.MeshLambertMaterial; tuft: THREE.MeshLambertMaterial; eye: HTMLCanvasElement };
  /** geo = gemeinsames, gröberes Netz für die anderen Katzen; ihr Gesicht wird zu zwei Netzen zusammengefasst */
  constructor(private col: Collision, geo?: ReturnType<typeof buildCatGeometry>) {
    if (geo) { this.npc = true; this.u = newUniforms(); } const g = geo ?? buildCatGeometry(); let o = (g as any).shared as THREE.BufferGeometry | undefined; if (!o) { const c = geo ?? buildCatGeometry(0.0078), n = g.pos.length / 3, q = c.pos.length / 3, S = this.shells, k = n + q * S; /* Haut im feinen Netz, die Fellschalen darüber im groben: gleiches Bild, ein Drittel der Dreiecke */ const P = new Float32Array(3 * k), N = new Float32Array(3 * k), si = new Uint8Array(4 * k), sw = new Float32Array(4 * k), sh = new Float32Array(k), fl = new Float32Array(k), ix = new Uint32Array(g.tri.length + c.tri.length * S); (g as any).coarse = c;
    for (let s = 0; s <= S; s++) { const m = s ? c : g, o = s ? n + q * (s - 1) : 0, t = s ? g.tri.length + c.tri.length * (s - 1) : 0; P.set(m.pos, 3 * o); N.set(m.nor, 3 * o); si.set(m.si, 4 * o); sw.set(m.sw, 4 * o); fl.set(m.fur, o); sh.fill(s / S, o, o + m.pos.length / 3); for (let i = 0; i < m.tri.length; i++) ix[t + i] = m.tri[i] + o; }
    const G = o = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.setAttribute('shell', new THREE.BufferAttribute(sh, 1)); G.setAttribute('furL', new THREE.BufferAttribute(fl, 1)); G.setIndex(new THREE.BufferAttribute(ix, 1)); (g as any).shared = G; }
    const G = this.base; for (const k in o.attributes) G.setAttribute(k, o.attributes[k]); G.setIndex(o.index); const co = (g as any).coarse as typeof g; this.skin = g.tri.length; this.fur = co.tri.length;
    this.mesh = new THREE.SkinnedMesh(G, catMaterial(this.u)); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    const seg = restSegments(); BONES.forEach((_, i) => { const b = new THREE.Bone(), p = v3(seg[i][0]); b.position.copy(p); frame(b.quaternion, p, v3(seg[i][1])); b.updateMatrix(); this.bones.push(b); this.mesh.add(b); });
    this.group.add(this.mesh); this.group.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones)); this.bones[B.hed].scale.setScalar(1.13);
    // eigener, einfacher Schattenwerfer ohne Fellschalen
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(co.pos, 3)); sg.setAttribute('skinIndex', new THREE.BufferAttribute(co.si, 4)); sg.setAttribute('skinWeight', new THREE.BufferAttribute(co.sw, 4)); sg.setIndex(new THREE.BufferAttribute(co.tri, 1));
    const sm = this.caster = new THREE.SkinnedMesh(sg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sm.castShadow = true; sm.frustumCulled = false; this.group.add(sm); sm.bind(this.mesh.skeleton, this.mesh.bindMatrix); this.buildFace(g.dist); this.buildCollar(); this.setLook({ name: '', coat: 'tabby', eyes: 'green', collar: 'none' });
    const L = (front: boolean, s: number, off: number, name: string): Leg => ({ front, s, off, pos: new V(), from: new V(), swing: false, t: 0, name, lift: 0 });
    this.legs = [L(false, 1, 0, 'L'), L(true, 1, 0.25, 'L'), L(false, -1, 0.5, 'R'), L(true, -1, 0.75, 'R')];
  }
  /** Fellschalen zuschalten (Leistung) */
  setShells(n: number) { this.base.setDrawRange(0, this.skin + this.fur * Math.min(n, this.shells)); }
  private buildCollar() { // Halsband mit Schnalle und Marke, sitzt am Halsknochen
    const n = this.bones[B.nek], c = new V(0, 0.234, 0.1585), a = new V(0, 0.054, 0.07).normalize(), g = new THREE.TorusGeometry(0.0455, 0.0042, 8, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y); p.setXYZ(i, x * (1 + (r - 0.0455) * -8), y * (1 + (r - 0.0455) * -8), p.getZ(i) * 1.5); } g.computeVertexNormals();
    this.collar = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.0018, 16).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e2bb52' })), h = new THREE.Group(); tag.position.set(0, -0.0535, 0.003); this.collar.add(tag); h.add(this.collar); this.collar.position.copy(c); this.collar.quaternion.setFromUnitVectors(new V(0, 0, 1), a); h.applyMatrix4(new THREE.Matrix4().copy(n.matrix).invert()); n.add(h);
  }
  /** Fell, Augen und Halsband setzen */
  setLook(l: Look) {
    const c = COAT[l.coat], M = this.mats, u = this.u; u.uCb.value.set(...c.b); u.uCd.value.set(...c.d); u.uCl.value.set(...c.l); u.uCm.value.set(...c.m); u.uPat.value.set(...c.pat); M.ear.forEach((m, i) => m.color.set(c.ear[i])); M.lid.color.set(c.lid); M.nose.color.set(c.nose); M.tuft.color.set(l.coat === 'black' || l.coat === 'tuxedo' ? '#5a5356' : '#e6dccb'); this.collar.visible = l.collar !== 'none'; this.collar.userData.on = this.collar.visible; (this.collar.material as THREE.MeshLambertMaterial).color.set(l.collar === 'none' ? '#000' : COLLAR[l.collar]);
    const k = M.eye.getContext('2d')!, e = EYES[l.eyes], gr = k.createRadialGradient(128, 128, 12, 128, 128, 124); gr.addColorStop(0, e[0]); gr.addColorStop(0.55, e[1]); gr.addColorStop(0.84, e[2]); gr.addColorStop(1, '#14130c'); k.fillStyle = gr; k.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 150; i++) { const a = i * 2.39996, r0 = 26 + ((i * 37) % 30), r1 = 74 + ((i * 53) % 34); k.strokeStyle = i % 3 ? 'rgba(255,255,210,.13)' : 'rgba(20,30,0,.16)'; k.lineWidth = 1.6; k.beginPath(); k.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); k.lineTo(128 + Math.cos(a + 0.05) * r1, 128 + Math.sin(a + 0.05) * r1); k.stroke(); } // Irisfasern
    k.fillStyle = 'rgba(8,8,4,.35)'; k.beginPath(); k.ellipse(128, 128, 34, 88, 0, 0, 7); k.fill(); k.fillStyle = '#050504'; k.beginPath(); k.ellipse(128, 128, 26, 80, 0, 0, 7); k.fill(); const sh = k.createLinearGradient(0, 20, 0, 120); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = sh; k.fillRect(0, 0, 256, 120); const gl = k.createRadialGradient(158, 84, 2, 158, 84, 26); gl.addColorStop(0, 'rgba(255,255,255,1)'); gl.addColorStop(0.55, 'rgba(255,255,255,.95)'); gl.addColorStop(1, 'rgba(230,240,255,0)'); k.fillStyle = gl; k.beginPath(); k.arc(158, 84, 26, 0, 7); k.fill(); k.fillStyle = 'rgba(235,245,255,.4)'; k.beginPath(); k.ellipse(100, 176, 20, 9, 0.6, 0, 7); k.fill(); this.eyes.map!.needsUpdate = true; if (this.npc) this.bake();
  }
  private baked: THREE.Mesh | null = null; private parts: { m: THREE.Mesh; M: THREE.Matrix4; eye: boolean }[] = [];
  /** Gesicht der anderen Katzen: alle Teile mit ihrer Farbe in ein Netz, Augen in ein zweites */
  private bake() {
    if (!this.baked) { this.head.updateMatrixWorld(true); const H = new THREE.Matrix4().copy(this.head.matrixWorld).invert(); this.head.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== this.maw) this.parts.push({ m, M: new THREE.Matrix4().multiplyMatrices(H, m.matrixWorld), eye: m.material === this.eyes }); }); }
    const join = (eye: boolean) => { const p: number[] = [], n: number[] = [], c: number[] = [], uv: number[] = [], v = new V(); for (const q of this.parts) { if (q.eye !== eye) continue; const g = q.m.geometry.index ? q.m.geometry.toNonIndexed() : q.m.geometry; if (!g.attributes.normal) g.computeVertexNormals(); const M = q.M, N = new THREE.Matrix3().getNormalMatrix(M), k = (q.m.material as THREE.MeshLambertMaterial).color; for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i).applyMatrix4(M); p.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal as THREE.BufferAttribute, i).applyMatrix3(N).normalize(); n.push(v.x, v.y, v.z); c.push(k.r, k.g, k.b); if (eye) uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (eye) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); else g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
    if (this.baked) { this.baked.geometry.dispose(); this.baked.geometry = join(false); return; } const f = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); f.defines = { NOSNOW: '' }; const a = new THREE.Mesh(join(false), f), b = new THREE.Mesh(join(true), this.eyes); for (const o of [...this.head.children]) if (o !== this.maw) this.head.remove(o); this.head.add(a, b); this.baked = a;
  }
  private buildFace(dist: (x: number, y: number, z: number) => number) {
    const h = this.bones[B.hed], inv = new THREE.Matrix4().copy(h.matrix).invert(); this.head.applyMatrix4(inv); h.add(this.head); const add = (o: THREE.Object3D) => { o.traverse((c) => { c.castShadow = false; }); this.head.add(o); return o; };
    const surf = (x: number, y: number) => { let z = 0.3; for (let i = 0; i < 90; i++) { const d = dist(x, y, z); if (d < 0.0004) break; z -= Math.max(d * 0.8, 0.0004); } return z; };
    // Augen mit Schlitzpupille
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const et = new THREE.CanvasTexture(cv); et.colorSpace = THREE.SRGBColorSpace; const em = new THREE.MeshStandardMaterial({ map: et, roughness: 0.06, emissive: '#c8e070', emissiveMap: et, emissiveIntensity: 0 }), rim = new THREE.MeshLambertMaterial({ color: '#17110c' }), pink = new THREE.MeshLambertMaterial({ color: '#b0716a' }), fur = new THREE.MeshLambertMaterial({ color: '#8d7355', side: THREE.DoubleSide });
    this.mats = { ear: [], lid: fur, nose: pink, tuft: new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), eye: cv }; for (const m of [rim, pink, fur, this.mats.tuft]) m.defines = { NOSNOW: '' }; em.defines = { ...em.defines, GLOWS: '' }; this.eyes = em;
    for (const s of [1, -1]) {
      const ex = 0.0185, ey = 0.2835, ez = surf(ex, ey), eyeG = new THREE.Group(); eyeG.position.set(ex * s, ey, ez - 0.0052); eyeG.rotation.set(-0.08, 0.42 * s, -0.12 * s);
      const sp = new THREE.SphereGeometry(0.0092, 20, 14), uv = sp.attributes.uv, p = sp.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.0182, 0.5 + p.getY(i) / 0.0182);
      const b = new THREE.Mesh(sp, em), r = new THREE.Mesh(new THREE.TorusGeometry(0.0082, 0.0013, 8, 24), rim); r.position.z = 0.0042; r.scale.set(1.02, 0.86, 1); const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 16, 10, 0, 6.2832, 0, 1.5), fur); lid.rotation.x = -0.9; this.lids.push(lid); eyeG.add(b, r, lid); add(eyeG);
      // Ohr: gewölbte Muschel, außen Fell, innen rosa
      const ear = new THREE.Group(); ear.position.set(0.0235 * s, 0.304, 0.212); ear.rotation.set(-0.1, 0.38 * s, -0.3 * s);
      const shape = (inn: number) => { const g = new THREE.BufferGeometry(), pp: number[] = [], ii: number[] = [], nu = 10, nv = 8, H = 0.041 * inn, W = 0.0185 * inn; for (let j = 0; j <= nv; j++) { const t = j / nv, w = W * Math.pow(1 - t, 0.72); for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1; pp.push(u * w, t * H - 0.004, (1 - u * u) * -0.013 * (1 - t * 0.8) + (inn < 1 ? 0.0016 : 0) - t * 0.003); } } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, q = a + nu + 1; ii.push(a, a + 1, q + 1, a, q + 1, q); } g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setIndex(ii); g.computeVertexNormals(); return g; };
      const outM = new THREE.Mesh(shape(1), new THREE.MeshLambertMaterial({ color: '#6b5640', side: THREE.DoubleSide })), inM = new THREE.Mesh(shape(0.86), new THREE.MeshLambertMaterial({ color: '#c99a8a', side: THREE.DoubleSide })); this.mats.ear.push(outM.material); outM.material.defines = inM.material.defines = { NOSNOW: '' }; outM.castShadow = !this.npc; ear.add(outM, inM);
      const tuft: number[] = []; for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1; tuft.push(u * 0.012, 0, 0.001, u * 0.012 + 0.0018, 0, 0.001, u * 0.004, 0.02 - Math.abs(u) * 0.006, -0.001); } const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3)); tg.computeVertexNormals(); ear.add(new THREE.Mesh(tg, this.mats.tuft)); this.ears.push(ear); add(ear);
      // Schnurrhaare
      const wp: number[] = []; for (let i = 0; i < 8; i++) { const y0 = 0.2655 - (i % 4) * 0.003, x0 = 0.013 * s, z0 = 0.268 - (i >> 2) * 0.004, L = 0.055 + (i % 3) * 0.008, dy = 0.012 - (i % 4) * 0.0085; const a = [x0, y0, z0], m = [x0 + s * L * 0.6, y0 + dy * 0.75, z0 - 0.004], e = [x0 + s * L, y0 + dy * 0.6 - 0.006, z0 - 0.016], w = 0.00032; wp.push(a[0], a[1] - w, a[2], a[0], a[1] + w, a[2], m[0], m[1], m[2], m[0], m[1] + w, m[2], m[0], m[1] - w, m[2], e[0], e[1], e[2]); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); add(new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: '#f4efe6', side: THREE.DoubleSide })));
    }
    const nz = surf(0, 0.2705), nose = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 14, 10), pink); nose.scale.set(1.15, 0.72, 0.62); nose.position.set(0, 0.2712, nz - 0.0008); add(nose);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.0009, 0.007, 0.002), rim); mouth.position.set(0, 0.264, surf(0, 0.264)); add(mouth); for (const s of [1, -1]) { const q = new THREE.Mesh(new THREE.TorusGeometry(0.0058, 0.0006, 6, 12, 2.3), rim); q.position.set(0.0058 * s, 0.2632, surf(0.005, 0.258) - 0.0002); q.rotation.z = Math.PI + 0.45; add(q); }
    const maw = this.maw = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 14, 10), new THREE.MeshLambertMaterial({ color: '#5a1f22' })); maw.position.set(0, 0.2572, surf(0, 0.2585) - 0.003); maw.visible = false; add(maw);
  }
  /** Pfote setzt auf */ onStep?: (x: number, y: number, z: number, yaw: number) => void; eyes!: THREE.MeshStandardMaterial;
  private maw!: THREE.Mesh; private mt = 9;
  /** Maul auf, Kopf heben */
  meow() { this.mt = 0; }
  setFirstPerson(on: boolean) { catUniforms.uFP.value = on ? 1 : 0; this.head.visible = !on; this.collar.visible = !on && !!this.collar.userData.on; }
  private lq = {} as OnLimb; private slim = 0;
  private home(l: Leg, sit: number, out: THREE.Vector3, o: { x: number; z: number; yaw: number }) { const k = this.S.clm, w = lerp(l.front ? 0.036 : 0.042, l.front ? 0.03 : 0.058, sit) + k * (l.front ? 0.036 : 0.028) - this.slim * (l.front ? 0.016 : 0.022), z = (l.front ? lerp(0.128, 0.098, sit) : lerp(-0.138, -0.04, sit)) + k * (l.front ? 0.055 : 0.03) + 0.02 * this.S.wg * (1 - k), x = w * l.s, s = Math.sin(o.yaw), c = Math.cos(o.yaw); return out.set(o.x + s * z + c * x, 0, o.z + c * z - s * x); }
  private ez = { q: new THREE.Quaternion(), p: new V(), t: 0, T: 0.3 }; private claws: THREE.Mesh[] = [];
  /** weicher Übergang zwischen Boden- und Stammlage: ab jetziger Lage, Pfoten bleiben am Körper */
  ease(from: RigIn, to: RigIn, T: number) { this.ez.q.copy(this.group.quaternion); this.ez.p.copy(this.group.position); this.ez.t = this.ez.T = T; const c = Math.cos(from.yaw), s = Math.sin(from.yaw), C = Math.cos(to.yaw), S = Math.sin(to.yaw); for (const l of this.legs) for (const p of [l.pos, l.from]) { const dx = p.x - from.x, dz = p.z - from.z, x = dx * c - dz * s, z = dx * s + dz * c; p.set(to.x + S * z + C * x, p.y - from.y + to.y, to.z + C * z - S * x); } }
  private claw() { const g = new THREE.BufferGeometry(), p: number[] = []; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.0062, z = 0.018 - Math.abs(i - 1.5) * 0.0025, w = 0.0011; for (const [a, b] of [[[x - w, 0.001, z], [x + w, 0.001, z]], [[x + w, 0.001, z], [x, 0.005, z]], [[x, 0.005, z], [x - w, 0.001, z]]]) p.push(...a, ...b, x, -0.0085, z + 0.009); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
  reset(i: RigIn) { this.ez.t = 0; this.first = true; this.update(i, 0.016); }

  update(i: RigIn, dt: number) {
    const S = this.S, C = this.col, cl = i.climb, O = i.pose ?? FLAT; S.clm = damp(S.clm, cl ? 1 : 0, 12, dt); if (cl && !this.claws.length) { const g = this.claw(), m = new THREE.MeshLambertMaterial({ color: '#efe4d2', side: THREE.DoubleSide }); for (const n of ['ftoL', 'ftoR', 'htoL', 'htoR']) { const c = new THREE.Mesh(g, m); this.bones[B[n]].add(c); this.claws.push(c); } } for (const c of this.claws) c.visible = S.clm > 0.3; this.time += dt; const T = this.time, air = i.mode === 'air' ? 1 : 0; dt = Math.min(dt, 0.05);
    const v = Math.abs(i.v); S.wt = damp(S.wt, smooth(1.05, 1.5, v), 9, dt); S.wg = damp(S.wg, smooth(2.9, 3.7, v), 7, dt); S.crouch = damp(S.crouch, i.mode === 'crouch' ? 1 : i.mode === 'land' ? (0.75 + 0.55 * (i.hard ?? 0)) * (1 - i.modeT) : 0, i.mode === 'crouch' ? 26 : 16, dt); S.sit = damp(S.sit, i.sit, 4.2, dt); S.swim = i.swim; const wet = S.swim > 0.5; S.air = damp(S.air, air, air ? 22 : 18, dt);
    // Schrittlänge folgt dem Tempo, Bodenkontakt so, dass die Beine ihn erreichen
    const stride = 0.27 + 0.25 * v, duty = clamp(lerp(0.265, 0.262, S.wg) / stride, 0.12, 0.66); S.stride = stride; S.duty = duty; const Tc = v > 0.02 ? stride / v : 0.9;
    const offs = [0, lerp(lerp(0.25, 0.5, S.wt), 0.47, S.wg), lerp(0.5, 0.1, S.wg), lerp(lerp(0.75, 1, S.wt), 0.59, S.wg)];
    const h = new V(), me = { x: i.x, z: i.z, yaw: i.yaw }; let far = 0; for (const l of this.legs) { this.home(l, i.sit, h, me); far = Math.max(far, Math.hypot(h.x - l.pos.x, h.z - l.pos.z)); }
    if (far > 0.045) this.stepNeed = true; else if (far < 0.012) this.stepNeed = false;
    const moving = v > 0.06; if (!air) this.phase = fract(this.phase + (wet ? dt * (1.15 + v * 0.75) : moving ? dt / Tc : this.stepNeed || this.legs.some((l) => l.swing) ? dt * 1.5 : 0));
    const fx = Math.sin(i.yaw), fz = Math.cos(i.yaw), toW = (x: number, y: number, z: number, o: THREE.Vector3) => o.set(i.x + fx * z + fz * x, i.y + y, i.z + fz * z - fx * x), sup = cl ? (x: number, z: number) => { const d = x - i.x, R = trunkR(cl.t, i.z); return trunkR(cl.t, z) - R - Math.min(0.09, (d * d) / (2 * R)); } : i.limb ? (x: number, z: number) => { const [u, d] = limbNear(i.limb!, x, z), q = limbAt(i.limb!, u, this.lq), e = Math.min(d, q.r * 0.85); return q.y - (q.r - Math.sqrt(q.r * q.r - e * e)); } : (x: number, z: number) => C.support(x, z, i.y + 0.16, 0.03);
    this.slim = damp(this.slim, i.limb ? 1 : 0, 10, dt);
    this.legs.forEach((l, k) => {
      l.off = offs[k]; const p = fract(this.phase - l.off + 1);
      if (this.first) { this.home(l, i.sit, l.pos, me); l.pos.y = sup(l.pos.x, l.pos.z); l.from.copy(l.pos); l.swing = false; }
      if (air) { // in der Luft: Beine relativ zum Körper
        const up = i.vy > 0 ? 1 : 0, r = smooth(2.2, -2.2, i.vy); let y: number, z: number; if (l.front) { y = lerp(0.105, 0.03, r); z = lerp(0.2, 0.225, r); } else { y = lerp(-0.06, 0.075, smooth(1.8, -0.4, i.vy)); z = lerp(-0.285, -0.12, smooth(1.8, -0.4, i.vy)); } void up; toW(l.s * 0.036, y, z, h); l.pos.lerp(h, i.modeT < 0.02 ? 0.25 : 1 - Math.exp(-dt * 24)); const g = sup(l.pos.x, l.pos.z); if (l.pos.y < g) l.pos.y = g; l.swing = true; l.t = 0.5; l.from.copy(l.pos); l.lift = damp(l.lift, 0.6, 12, dt); return;
      }
      if (wet) { // Paddeln: vorne gestreckt hinunter und zurück, angewinkelt wieder vor
        const a = fract(this.phase + (l.front ? 0 : 0.27) + (l.s > 0 ? 0 : 0.5)) * 6.283, c = Math.cos(a), s = Math.sin(a), k = 0.65 + 0.35 * smooth(0, 0.6, v); if (l.front) toW(l.s * 0.036, 0.062 - s * 0.05 * k, 0.165 + c * 0.062 * k, h); else toW(l.s * 0.04, 0.05 - s * 0.042 * k, -0.165 + c * 0.07 * k, h);
        l.pos.lerp(h, 1 - Math.exp(-dt * 22)); l.swing = true; l.t = 0.5; l.from.copy(l.pos); l.lift = damp(l.lift, s < 0 ? 0.75 : 0.15, 12, dt); return;
      }
      if (O.loose[k] > 0.02) { const q = O.paw[k]; toW(q[0], q[1], q[2], h); if (!l.swing) l.from.copy(l.pos); l.pos.lerpVectors(l.from, h, smooth(0, 0.9, O.loose[k])); l.swing = true; l.t = 0.98; l.lift = damp(l.lift, 0.5 * O.loose[k], 12, dt); return; }
      const stance = p < duty || (!moving && !this.stepNeed && !l.swing);
      if (stance) { if (l.swing) { l.swing = false; l.pos.y = sup(l.pos.x, l.pos.z); if (!cl) this.onStep?.(l.pos.x, l.pos.y, l.pos.z, i.yaw); } l.t = clamp(p / duty); l.lift = 0; }
      else {
        if (!l.swing) { l.swing = true; l.from.copy(l.pos); } const t = clamp((p - duty) / (1 - duty)); l.t = t;
        const rem = moving ? (1 - t) * (1 - duty) * Tc : 0, st = moving ? duty * Tc * 0.5 : 0, yaw = i.yaw + i.yawRate * (rem + st), ay = i.yaw + i.yawRate * rem * 0.5, d = v * (rem + st) * (cl?.back ? -1 : 1);
        this.home(l, i.sit, h, { x: i.x + Math.sin(ay) * d, z: i.z + Math.cos(ay) * d, yaw }); const e = t * t * (3 - 2 * t), gy = sup(h.x, h.z), H = lerp(lerp(lerp(0.026, 0.02, i.sneak), 0.042, S.wt), 0.062, S.wg) * (moving ? 1 : 0.6);
        l.pos.x = lerp(l.from.x, h.x, e); l.pos.z = lerp(l.from.z, h.z, e); l.lift = Math.sin(Math.PI * Math.pow(t, 0.85)); const step = Math.abs(gy - l.from.y) * 0.5; l.pos.y = Math.max(lerp(l.from.y, gy, smooth(0, 0.7, t)), sup(l.pos.x, l.pos.z)) + l.lift * (H + step);
      }
    }); this.first = false;

    // ---- Rumpf ----
    const ph = this.phase * Math.PI * 2, mv = smooth(0.05, 0.5, v), sit = Math.max(S.sit, O.sit), gR = clamp(sup(i.x - fx * 0.13, i.z - fz * 0.13) - i.y, -0.16, 0.16), gF = clamp(sup(i.x + fx * 0.13, i.z + fz * 0.13) - i.y, -0.16, 0.16); S.gR = damp(S.gR, air || wet || O.flip ? 0 : gR, 14, dt); S.gF = damp(S.gF, air || wet || O.flip ? 0 : gF, 14, dt); const sw = S.swim, sh = i.shake, SH = (o: number) => Math.sin(T * 50 - o) * sh;
    const flex = Math.cos(ph - 0.92 * 2 * Math.PI) * S.wg * (1 - S.air); // +1 gebeugt (Hinterbeine unter dem Bauch), -1 gestreckt
    const walkB = Math.cos(ph * 2 - 0.6) * 0.0035 * mv * (1 - S.wt), trotB = Math.cos(ph * 2 - 1.2) * -0.009 * S.wt * (1 - S.wg), galB = Math.cos(ph - 0.2) * 0.016 * S.wg, br = Math.sin(T * 2.1) * 0.0016 * (1 - mv);
    const low = S.crouch * 0.075 + i.sneak * 0.06 * (1 - S.crouch * 0.5) + S.clm * 0.078 + 0.004 * mv + 0.007 * S.wt + 0.012 * S.wg, up = i.vy > 0 ? 1 : 0; void up;
    let hipY = R.pel[1] - low + walkB + trotB + galB + S.gR, cheY = R.tho[1] - low * (1 + 0.1 * i.sneak) - walkB + trotB - galB * 0.6 + S.gF + br, hipZ = R.pel[2] + flex * 0.036 - S.crouch * 0.012, cheZ = R.tho[2] - flex * 0.02;
    const at = S.air * clamp(i.vy * 0.17, -0.55, 0.75), stretchA = S.air * smooth(1.2, 3, i.vy) * 0.03; hipY += -Math.sin(at) * 0.085; cheY += Math.sin(at) * 0.085; hipZ += (1 - Math.cos(at)) * 0.08 - stretchA; cheZ -= (1 - Math.cos(at)) * 0.08 - stretchA * 0.6; if (S.air > 0.01) { hipY -= 0.01 * S.air; cheY += 0.0; }
    hipY -= 0.022 * sw; cheY += 0.012 * sw; hipY = lerp(hipY, 0.083 + S.gR, sit); hipZ = lerp(hipZ, -0.088, sit); cheY = lerp(cheY, 0.186 + S.gF + br, sit); cheZ = lerp(cheZ, 0.012, sit);
    hipY -= O.lowH; cheY -= O.lowF; if (O.rear > 0.001) { const r = O.rear; hipY = lerp(hipY, 0.112 + S.gR, r); hipZ = lerp(hipZ, -0.075, r); cheY = lerp(cheY, 0.287 + S.gR, r); cheZ = lerp(cheZ, 0.002, r); }
    S.bend = damp(S.bend, clamp(i.yawRate * 0.13, -0.42, 0.42) * (1 - S.air), 7, dt); const sway = Math.sin(ph - 0.5) * 0.0055 * mv * (1 - S.wt);
    const pel = new V(sway - S.bend * 0.05 + O.wig * 0.016, hipY, hipZ), tho = new V(-sway * 0.6 + S.bend * 0.015, cheY, cheZ), arch = flex * 0.032 + sit * 0.022 + S.crouch * 0.012 - S.air * 0.012 * smooth(1, 3, i.vy) + S.air * 0.012 * smooth(0, -2, i.vy) + O.arch;
    // Mittelstück mit konstanter Länge andeuten: Wölbung nach oben
    const dir = new V().subVectors(tho, pel).normalize(), nUp = new V().crossVectors(dir, X).normalize(), lum = pel.clone().lerp(tho, 0.5).addScaledVector(nUp, arch - 0.002).addScaledVector(X, S.bend * 0.03);
    const pp = Math.atan2(dir.y, dir.z), pPitch = pp + (flex * 0.42 + sit * 0.5 + S.crouch * 0.1), cPitch = pp - flex * 0.22 + 0.13 + sit * 0.16 + i.sneak * 0.05, pY = S.bend * -0.7 + sway * 6 + O.wig * 0.2 + Math.PI, cY = S.bend * 0.9 - sway * 4;
    const along = (o: THREE.Vector3, pitch: number, yaw: number, L: number) => new V(o.x + Math.sin(yaw) * Math.cos(pitch) * L, o.y + Math.sin(pitch) * L, o.z + Math.cos(yaw) * Math.cos(pitch) * L);
    const rump = along(pel, -pPitch, pY, 0.065), che = along(tho, cPitch, cY, 0.0755);
    const roll = Math.sin(ph + 0.6) * 0.06 * mv * (1 - S.wg), rP = roll * (1 - sw) + Math.sin(ph) * 0.05 * sw + SH(1.5) * 0.42, rC = roll * (1 - sw) - Math.sin(ph) * 0.04 * sw - SH(0.7) * 0.42, sideP = new V(Math.cos(rP), Math.sin(rP), 0).applyAxisAngle(Y, pY - Math.PI), sideC = new V(Math.cos(rC), -Math.sin(rC), 0).applyAxisAngle(Y, cY);
    this.set(B.pel, rump, pel, sideP); this.set(B.sp1, pel, lum, sideP); this.set(B.sp2, lum, tho, sideC); this.set(B.che, tho, che, sideC);
    // ---- Hals und Kopf (Kopf bleibt ruhig, Blick eilt der Drehung voraus) ----
    S.lookY = damp(S.lookY, clamp(i.lookYaw, -1.1, 1.1), 6, dt); S.lookP = damp(S.lookP, clamp(i.lookPitch, -0.6, 0.6), 6, dt); const nk = this.local(B.che, R.neck, R.tho, R.che);
    this.mt += dt; const mw = this.mt < 0.85 ? smooth(0, 0.16, this.mt) * smooth(0.85, 0.5, this.mt) : 0; this.maw.visible = mw > 0.02; this.maw.scale.set(0.8 + mw * 0.15, 0.15 + mw * 0.95, 0.6 + mw * 0.2);
    const nP = lerp(lerp(lerp(0.52, 0.36, S.wt), 0.2, S.wg), 0.02, i.sneak * (1 - S.wg)) + sit * 0.45 - S.crouch * 0.1 + Math.sin(ph * 2 + 0.4) * 0.035 * mv * (1 - S.wt) - flex * 0.12 + S.air * 0.12 + sw * 0.42 - sh * 0.35 + S.clm * 0.06 + mw * 0.22 + O.hP * 0.55; S.headP = damp(S.headP, nP, 11, dt);
    const nY = cY * 0.4 + S.lookY * 0.45 + O.hY * 0.45, hb = along(nk, S.headP, nY, 0.072), hP = -0.05 + O.hP * 0.8 + S.lookP - (1 - S.wg) * 0.02 - S.crouch * -0.14 + S.air * clamp(-i.vy * -0.02, -0.2, 0.1), hY = S.lookY + O.hY + cY * 0.2, tip = along(hb, hP, hY, 0.085);
    this.set(B.nek, nk, hb, X.clone().applyAxisAngle(Y, nY)); const hr = SH(0) * 0.75 + O.hR; this.set(B.hed, hb, tip, new V(Math.cos(hr), Math.sin(hr), 0).applyAxisAngle(Y, hY)); this.eye.copy(along(hb, 0.55, hY, 0.045));
    // ---- Beine ----
    const w2l = (p: THREE.Vector3) => { const dx = p.x - i.x, dz = p.z - i.z; return new V(dx * fz - dz * fx, p.y - i.y + R.fball[1], dx * fx + dz * fz); };
    for (const l of this.legs) {
      const t = w2l(l.pos), n = l.name, len3 = l.front ? LF : LH, mr = (p: number[]) => [p[0] * l.s, p[1], p[2]]; let root: THREE.Vector3;
      if (l.front) { const sc = this.local(B.che, mr(R.scap), R.tho, R.che), s0 = this.local(B.che, mr(R.sho), R.tho, R.che), rel = clamp((t.z - s0.z) / 0.14, -1, 1); // Schulterblatt gleitet mit
        s0.z += rel * 0.034; s0.y += -Math.abs(rel) * 0.005 + (l.swing ? 0.006 * l.lift : 0.002); sc.y += l.swing ? -0.004 : 0.006 * mv; sc.z -= rel * 0.008; this.set(B['sca' + n], sc, s0); root = s0; } else root = this.local(B.pel, mr(R.hip), R.rump, R.pel);
      const rel = clamp((t.z - root.z) / 0.15, -1.2, 1.2); let th = l.front ? 0.42 + 0.42 * rel : 0.36 + 0.55 * rel; if (l.swing && !air) th += l.front ? -1.35 * l.lift : -0.55 * l.lift; if (air) th = l.front ? lerp(-0.7, 0.2, smooth(1, -2, i.vy)) : lerp(-0.75, 0.75, smooth(1.5, -1, i.vy)); if (!l.front) th = lerp(th, 1.5, sit); th = l.front ? clamp(th, -1.2, 0.8) : clamp(th, -0.8, 1.5);
      const ball = t.clone(), up2 = new V(0, Math.cos(th), -Math.sin(th)); // Mittelfuß vom Ballen nach oben
      let j3 = ball.clone().addScaledVector(up2, len3.m); const mx = (len3.u + len3.l) * 0.995; const dd = j3.distanceTo(root); if (dd > mx) { // Reichweite: Ferse/Handgelenk nachgeben, dann Pfote abheben
        const need = dd - mx, to = new V().subVectors(root, ball).normalize(); up2.lerp(to, clamp(need / 0.03)).normalize(); j3 = ball.clone().addScaledVector(up2, len3.m); const d3 = j3.distanceTo(root); if (d3 > mx) { const f = new V().subVectors(root, j3).normalize().multiplyScalar(d3 - mx); j3.add(f); ball.add(f); } }
      const D = clamp(j3.distanceTo(root), 0.03, mx), a = (len3.u * len3.u - len3.l * len3.l + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, len3.u * len3.u - a * a)), dr = new V().subVectors(j3, root).normalize(), pf = l.front ? 1 : -1, pole = new V(l.s * (l.front ? 0.12 : 0.22 + sit * 0.35), -dr.z * pf, dr.y * pf); /* Knie bleibt in der Längsebene, auch wenn das Bein fast waagrecht steht */ pole.addScaledVector(dr, -pole.dot(dr)).normalize(); const j2 = root.clone().addScaledVector(dr, a).addScaledVector(pole, hh);
      const names = l.front ? ['hum', 'rad', 'mca', 'fto'] : ['fem', 'tib', 'met', 'hto']; this.set(B[names[0] + n], root, j2); this.set(B[names[1] + n], j2, j3); this.set(B[names[2] + n], j3, ball); const tp = l.swing ? -0.95 * l.lift : th < 0 ? th * 0.1 : 0; this.set(B[names[3] + n], ball, new V(ball.x, ball.y + Math.sin(tp) * 0.026 - 0.002, ball.z + Math.cos(tp) * 0.026));
    }
    // ---- Schwanz: Kette mit Nachlauf ----
    const tb = this.local(B.pel, [0, 0.214, -0.178], R.rump, R.pel); let p = -pPitch * 0.6 + lerp(lerp(lerp(-0.62, 0.0, S.wt), 0.12, S.wg), -0.35, i.sneak) + S.air * 0.35 + O.tail, y = pY + SH(2.2) * 0.35 + S.bend * -1.2; const run = Math.max(S.wt * 0.8, S.wg); let o = tb;
    for (let k = 0; k < TAIL_N; k++) { const f = k / (TAIL_N - 1), q = this.tail[k]; let dp = lerp(0.24 * Math.sin(f * 2.6 - 0.35), 0.03, run) * (1 - i.sneak) + i.sneak * 0.09, dy = Math.sin(T * lerp(1.7, 5, S.wg) - k * 0.55 + ph * S.wg) * lerp(0.1, 0.045, S.wg) * (0.4 + f) - S.bend * 0.22; if (sit > 0.01) { dp = lerp(dp, k === 0 ? 0.25 : 0.0, sit); dy = lerp(dy, k > 0 ? 0.36 + 0.05 * Math.sin(T * 1.3) * f : 0.25, sit); }
      if (sw > 0.01) { if (k === 0) p = lerp(p, 0.02, sw); dp = lerp(dp, k < 3 ? 0 : 0.24, sw); dy = lerp(dy, Math.sin(ph - k * 0.7) * 0.13 * (0.4 + f), sw); }
      if (S.clm > 0.01) { if (k === 0) p = lerp(p, -0.12, S.clm); dp = lerp(dp, 0.05, S.clm); }
      q.p = damp(q.p, dp, 9 - 4 * f, dt); q.y = damp(q.y, dy, 9 - 4 * f, dt); p += q.p; y += q.y; if (sit > 0.3 && k < 2) p = lerp(p, k ? -0.12 : -0.75, sit); const e = along(o, p, y, TAIL_L); const floor = wet ? -9 : Math.min(S.gR, 0) + 0.014; if (e.y < floor) { e.y = floor; p = Math.max(p, -0.02); } this.set(B['t' + k], o, e); { const w = 1 + O.puff * 0.75; this.bones[B['t' + k]].scale.set(w, w, 1); } o = e; }
    // ---- Ohren, Blinzeln ----
    this.pr = Math.max(0, this.pr - dt); for (let k = 0; k < 2; k++) { if ((this.earT[k] -= dt) < 0) this.earT[k] = 1.2 + Math.random() * 4; const tw = this.earT[k] < 0.16 ? Math.sin((this.earT[k] / 0.16) * Math.PI) * 0.5 : 0, s = k ? -1 : 1, back = S.wg * 0.75 + S.crouch * 0.45 + S.air * 0.4; this.ears[k].rotation.set(-0.1 - back * 0.75, (0.38 + back * 0.5 + tw - S.lookY * 0.25 * s + this.prA * s * 0.45 * Math.min(1, this.pr * 3)) * s, (-0.3 - back * 0.45 - i.sneak * 0.12) * s); }
    if ((this.blinkT -= dt) < 0) this.blinkT = 2.5 + Math.random() * 4; const bl = this.blinkT < 0.18 ? Math.sin((this.blinkT / 0.18) * Math.PI) : 0, sq = Math.max(bl, O.shut); for (const l of this.lids) l.rotation.x = lerp(-0.95 + sit * 0.25, 0.65, sq);
    if (cl) trunkFrame(cl.t, cl.a, cl.h, this.group.position, this.group.quaternion); else { this.group.position.set(i.x, i.y, i.z); this.group.rotation.set(0, i.yaw, 0); if (O.roll || O.flip || O.spin || O.up) { const q = this.group.quaternion; q.multiply(this.rq.setFromAxisAngle(Y, O.spin)).multiply(this.rq.setFromAxisAngle(X, -O.flip)).multiply(this.rq.setFromAxisAngle(ZA, O.roll)); this.group.position.y += PIV + O.up; this.group.position.sub(t1.set(0, PIV, 0).applyQuaternion(q)); } }
    const ez = this.ez; if (ez.t > 0) { ez.t -= dt; const k = smooth(0, 1, 1 - Math.max(0, ez.t) / ez.T); this.group.quaternion.slerpQuaternions(ez.q, this.group.quaternion.clone(), k); this.group.position.lerpVectors(ez.p, this.group.position.clone(), k); } this.debug = `${this.phase.toFixed(2)} wt${S.wt.toFixed(1)} wg${S.wg.toFixed(1)}`; void wrapPi;
  }
  private set(k: number, a: THREE.Vector3, b: THREE.Vector3, side = X) { const o = this.bones[k]; o.position.copy(a); frame(o.quaternion, a, b, side); }
  private rq = new THREE.Quaternion();
  /** Punkt der Ruhelage mit einem Knochen (Strecke a-b) mitbewegen */
  private local(bone: number, p: number[], a: number[], b: number[]) { const o = this.bones[bone]; frame(this.rq, v3(a), v3(b)); return v3(p).sub(v3(a)).applyQuaternion(this.rq.invert()).applyQuaternion(o.quaternion).add(o.position); }
}
