import * as THREE from 'three';
import { WLO } from './world/water';
import { HAZE, SUN } from './world/sky';
import { City } from './world/city';
import { SHADE } from './world/field';
/** Niedrig, Mittel, Hoch, Sehr hoch */
export type Quality = 0 | 1 | 2 | 3;
const DPR = [0.95, 1.3, 1.64, 2.15];
/** Renderer, Licht, Schatten und automatische Qualitätsanpassung */
export class View {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 0.03, 2600); sun = new THREE.DirectionalLight('#ffedd0', 3.0); q: Quality = 2; auto = true; hemi = new THREE.HemisphereLight('#ebeae6', '#b8ab92', 2.35);
  /** Schatten nur in jedem zweiten Bild neu zeichnen (spart rund ein Siebtel der Rechenzeit); still = gar nicht, für Tests */ still = false; private odd = 0; private sp = new THREE.Vector3(1e9, 0, 0);
  private dpr = 1; private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4();
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.debug.checkShaderErrors = location.search.includes('debug'); this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 0.98; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = true;
    this.scene.fog = new THREE.FogExp2(HAZE.getHex(), 0.0021);
    this.scene.add(this.hemi, this.sun, this.sun.target); this.sun.castShadow = true;
    const s = this.sun.shadow; s.camera.near = 1; s.camera.far = 150; s.bias = -0.0004; s.normalBias = 0.025; s.radius = 2; this.setQuality(2); addEventListener('resize', () => this.resize()); this.resize();
  }
  setQuality(q: Quality) {
    this.q = q; WLO.value = q ? 0 : 1; const c = this.sun.shadow, m = [1024, 1536, 2048, 3072][q], e = [16, 22, 28, 32][q]; c.radius = [2, 2.4, 3, 3.6][q]; c.mapSize.set(m, m); c.map?.dispose(); (c as any).map = null; this.sp.x = 1e9; c.camera.left = c.camera.bottom = -e; c.camera.right = c.camera.top = e; c.camera.updateProjectionMatrix(); this.dpr = Math.min(DPR[q], 2); /* Sehr hoch beginnt etwas unter dem Höchstwert und steigt nur bei Luft */ this.slow = this.fast = this.dud = 0; this.ms.length = 0; this.skip = 2; this.resize();
  }
  /** Hinter dem Menü alle Shader übersetzen und jedes Modell einmal auf die Grafikkarte bringen, sonst ruckelt das erste Auftauchen */
  ready = false; async warm() {
    try { await this.r.compileAsync(this.scene, this.cam); } catch { /* geht auch ohne */ } const back: (() => void)[] = [];
    this.scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || (m.visible && m.count) || m.parent?.type === 'Scene') return; const v = m.visible, c = m.count, a = m.instanceMatrix.array as Float32Array, old = a.slice(0, 16); a.fill(0, 0, 16); m.visible = true; m.count = 1; m.instanceMatrix.needsUpdate = true; back.push(() => { m.visible = v; m.count = c; a.set(old); m.instanceMatrix.needsUpdate = true; }); });
    SHADE.all = true; this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam); SHADE.all = false; for (const f of back) f(); this.ready = true;
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, this.dpr)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  private ms: number[] = []; private slow = 0; private fast = 0; private skip = 0; private hold = 0; private dud = 0; private was = 0; private tried = false; onAuto?: (q: Quality) => void;
  private level(q: Quality) { this.setQuality(q); this.onAuto?.(q); }
  private scale(d: number) { this.dpr = d; this.skip = 1; this.resize(); }
  /** Bildzeit (Median aus 45 Bildern, einzelne Ruckler zählen nicht) auf 60 Bilder je Sekunde regeln: Auflösung nur bei Bedarf senken, mit Luft wieder heben; Stufe nur bei „Automatisch“ */
  adapt(dt: number) {
    if (dt > 0.25) { this.ms.length = 0; return; } this.ms.push(dt * 1000); if (this.ms.length < 45) return; const f = this.ms.sort((a, b) => a - b)[22], top = Math.min(DPR[this.q], devicePixelRatio), low = top * [0.7, 0.8, 0.8, 0.66][this.q]; this.ms.length = 0; if (this.skip > 0) { this.skip--; return; }
    if (f > 17.6) { this.fast = 0; if (++this.slow < 2) return; this.slow = 0; if (this.tried) this.hold = Math.min(this.hold * 2 + 12, 160); this.tried = false;
      if (this.dud >= 3) return; // Anzeige ist gedeckelt (z. B. Stromsparen): weniger Punkte helfen nicht
      if (this.was && f > this.was * 0.95) { if (++this.dud >= 3 && f < 36) { this.scale(top); return; } } else this.dud = 0; this.was = f;
      if (this.dpr > low + 0.02) this.scale(Math.max(low, this.dpr * Math.max(0.86, Math.min(0.95, Math.sqrt(16 / f))))); else if (this.auto && this.q > 0) { this.was = 0; this.level((this.q - 1) as Quality); } }
    else { this.slow = 0; this.was = 0; if (++this.fast < (f < 13 ? 3 : 10 + this.hold)) return; this.fast = 0; if (this.dpr < top - 0.02) { this.tried = true; this.scale(Math.min(top, this.dpr * 1.07)); } else if (this.auto && this.q < 2) { this.hold += 40; this.level((this.q + 1) as Quality); } }
  }
  render(city: City, fx: number, fz: number, fy = 0, inside = false) {
    const c = this.cam; c.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    if (!inside) for (const f of city.fields) f.update(this.frustum, c.position, [0.5, 0.75, 1, 1.25][this.q]);
    city.grass.density = [0.45, 0.75, 1, 1][this.q]; city.grass.near = this.q > 2 ? 4.4 : 3.3;
    // Schattenkamera auf Texel einrasten, damit Kanten nicht flimmern
    const e = this.sun.shadow.camera.right, tx = (2 * e) / this.sun.shadow.mapSize.x, R = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), U = new THREE.Vector3().crossVectors(SUN, R), v = new THREE.Vector3(fx, fy, fz), a = Math.round(v.dot(R) / tx) * tx, b = Math.round(v.dot(U) / tx) * tx, d = v.dot(SUN);
    if (!this.still && (++this.odd & 1 || this.sp.distanceToSquared(v) > 0.4)) { this.r.shadowMap.needsUpdate = true; this.sp.copy(v); }
    v.set(0, 0, 0).addScaledVector(R, a).addScaledVector(U, b).addScaledVector(SUN, d); this.sun.target.position.copy(v); this.sun.position.copy(v).addScaledVector(SUN, 80); this.sun.target.updateMatrixWorld();
    city.sky.position.copy(c.position); city.hills.position.set(c.position.x * 0.8, 0, c.position.z * 0.8); this.r.render(this.scene, c);
  }
}
