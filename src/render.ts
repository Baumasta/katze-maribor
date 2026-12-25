import * as THREE from 'three';
import { HAZE, SUN } from './world/sky';
import { City } from './world/city';
export type Quality = 0 | 1 | 2;
/** Renderer, Licht, Schatten und automatische Qualitätsanpassung */
export class View {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 0.03, 1200); sun = new THREE.DirectionalLight('#ffedd0', 3.0); q: Quality = 2; auto = true;
  private dpr = 1; private acc = 0; private n = 0; private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4(); private good = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 0.98; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = true;
    this.scene.fog = new THREE.FogExp2(HAZE.getHex(), 0.0034);
    this.scene.add(new THREE.HemisphereLight('#ebeae6', '#b8ab92', 2.35), this.sun, this.sun.target); this.sun.castShadow = true;
    const s = this.sun.shadow; s.camera.near = 1; s.camera.far = 150; s.bias = -0.0004; s.normalBias = 0.025; s.radius = 2; this.setQuality(2); addEventListener('resize', () => this.resize()); this.resize();
  }
  setQuality(q: Quality) {
    this.q = q; const c = this.sun.shadow, m = [1024, 1536, 2048][q], e = [16, 22, 28][q]; c.mapSize.set(m, m); c.map?.dispose(); (c as any).map = null; c.camera.left = c.camera.bottom = -e; c.camera.right = c.camera.top = e; c.camera.updateProjectionMatrix(); this.dpr = [1, 1.35, 1.75][q]; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, this.dpr)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /** dt messen; bei zu niedriger Bildrate stufenweise zurücknehmen */
  adapt(dt: number) { if (!this.auto || dt > 0.25) return; this.acc += dt; if (++this.n < 90) return; const f = this.n / this.acc; this.n = this.acc = 0; if (f < 45) { this.good = 0; if (this.dpr > 0.95) { this.dpr = Math.max(0.9, this.dpr - 0.2); this.resize(); } else if (this.q > 0) { const d = this.dpr; this.setQuality((this.q - 1) as Quality); this.dpr = d; this.resize(); } } else if (f > 57 && ++this.good > 8 && this.dpr < 1.75 && this.q === 2) { this.good = 0; this.dpr += 0.1; this.resize(); } }
  render(city: City, fx: number, fz: number) {
    const c = this.cam; c.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const f of city.fields) f.update(this.frustum, c.position, this.q === 0 ? 0.6 : this.q === 1 ? 0.8 : 1);
    // Schattenkamera auf Texel einrasten, damit Kanten nicht flimmern
    const e = this.sun.shadow.camera.right, tx = (2 * e) / this.sun.shadow.mapSize.x, R = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), U = new THREE.Vector3().crossVectors(SUN, R), v = new THREE.Vector3(fx, 0, fz), a = Math.round(v.dot(R) / tx) * tx, b = Math.round(v.dot(U) / tx) * tx, d = v.dot(SUN);
    v.set(0, 0, 0).addScaledVector(R, a).addScaledVector(U, b).addScaledVector(SUN, d); this.sun.target.position.copy(v); this.sun.position.copy(v).addScaledVector(SUN, 80); this.sun.target.updateMatrixWorld();
    city.sky.position.copy(c.position); city.hills.position.set(c.position.x * 0.8, 0, c.position.z * 0.8); this.r.render(this.scene, c);
  }
}
