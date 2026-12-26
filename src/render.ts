import * as THREE from 'three';
import { WLO } from './world/water';
import { HAZE, SUN } from './world/sky';
import { City } from './world/city';
import { Pace } from './pace';
import { SHADE } from './world/field';
/** Niedrig, Mittel, Hoch, Sehr hoch */
export type Quality = 0 | 1 | 2 | 3;
import { look, nearFirst } from './order';
const DPR = [0.95, 1.28, 1.62, 1.8];
/** Renderer, Licht, Schatten und automatische Qualitätsanpassung */
export class View {
  pace = new Pace(); r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 0.03, 2600); sun = new THREE.DirectionalLight('#ffedd0', 3.0); q: Quality = 2; auto = true; hemi = new THREE.HemisphereLight('#ebeae6', '#b8ab92', 2.35);
  /** Schatten nur in jedem zweiten Bild neu zeichnen (spart rund ein Siebtel der Rechenzeit); still = gar nicht, für Tests */ still = false; private odd = 0; private sp = new THREE.Vector3(1e9, 0, 0);
  private get top() { return Math.min(DPR[this.q], devicePixelRatio); }
  private dpr = 1; private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4();
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.debug.checkShaderErrors = location.search.includes('debug'); this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 0.98; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false; this.r.setOpaqueSort(nearFirst); this.scene.onBeforeRender = (_r, _s, cam) => look(cam); this.r.shadowMap.needsUpdate = true;
    this.scene.fog = new THREE.FogExp2(HAZE.getHex(), 0.0021);
    this.scene.add(this.hemi, this.sun, this.sun.target); this.sun.castShadow = true;
    const s = this.sun.shadow; s.camera.near = 1; s.camera.far = 150; s.bias = -0.0004; s.normalBias = 0.025; s.radius = 2; this.setQuality(2); addEventListener('resize', () => this.resize()); /* Safari meldet beim Drehen zuerst alte Maße */ addEventListener('orientationchange', () => { for (const t of [120, 500, 1100]) setTimeout(() => this.resize(), t); }); visualViewport?.addEventListener('resize', () => this.resize()); this.resize();
  }
  setQuality(q: Quality) {
    this.q = q; WLO.value = q ? 0 : 1; const c = this.sun.shadow, m = [1024, 1536, 2048, 2816][q], e = [16, 22, 28, 29][q]; c.radius = [2, 2.4, 3, 3.6][q]; c.mapSize.set(m, m); c.map?.dispose(); (c as any).map = null; this.sp.x = 1e9; c.camera.left = c.camera.bottom = -e; c.camera.right = c.camera.top = e; c.camera.updateProjectionMatrix(); this.dpr = this.top; this.pace.set(q); this.resize();
  }
  /** Hinter dem Menü alle Shader übersetzen und jedes Modell einmal auf die Grafikkarte bringen, sonst ruckelt das erste Auftauchen */
  ready = false; async prepare() { try { await this.r.compileAsync(this.scene, this.cam); } catch { /* geht auch ohne */ } }
  async warm() {
    try { await this.r.compileAsync(this.scene, this.cam); } catch { /* geht auch ohne */ } const back: (() => void)[] = [];
    this.scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || (m.visible && m.count) || m.parent?.type === 'Scene') return; const v = m.visible, c = m.count, a = m.instanceMatrix.array as Float32Array, old = a.slice(0, 16); a.fill(0, 0, 16); m.visible = true; m.count = 1; m.instanceMatrix.needsUpdate = true; back.push(() => { m.visible = v; m.count = c; a.set(old); m.instanceMatrix.needsUpdate = true; }); });
    SHADE.all = true; this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam); SHADE.all = false; for (const f of back) f(); this.ready = true;
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, this.dpr)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  onAuto?: (q: Quality) => void;
  /** Bildzeit melden (Sekunden); Regeln in pace.ts */
  adapt(dt: number) { const p = this.pace; p.auto = this.auto; if (!p.add(dt * 1000)) return; if (p.q !== this.q) { this.setQuality(p.q as Quality); this.onAuto?.(this.q); } else { this.dpr = this.top * p.k; this.resize(); } }
  render(city: City, fx: number, fz: number, fy = 0, inside = false) {
    const c = this.cam; c.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    if (!inside) for (const f of city.fields) f.update(this.frustum, c.position, [0.5, 0.75, 1, 1.15][this.q]);
    city.grass.density = [0.45, 0.75, 1, 1][this.q]; city.grass.near = this.q > 2 ? 3.7 : 3.3;
    // Schattenkamera auf Texel einrasten, damit Kanten nicht flimmern
    const e = this.sun.shadow.camera.right, tx = (2 * e) / this.sun.shadow.mapSize.x, R = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), U = new THREE.Vector3().crossVectors(SUN, R), v = new THREE.Vector3(fx, fy, fz), a = Math.round(v.dot(R) / tx) * tx, b = Math.round(v.dot(U) / tx) * tx, d = v.dot(SUN);
    if (!this.still && (++this.odd & 1 || this.sp.distanceToSquared(v) > 0.4)) { this.r.shadowMap.needsUpdate = true; this.sp.copy(v); }
    v.set(0, 0, 0).addScaledVector(R, a).addScaledVector(U, b).addScaledVector(SUN, d); this.sun.target.position.copy(v); this.sun.position.copy(v).addScaledVector(SUN, 80); this.sun.target.updateMatrixWorld();
    city.sky.position.copy(c.position); city.hills.position.set(c.position.x * 0.8, 0, c.position.z * 0.8); this.r.render(this.scene, c);
  }
}
