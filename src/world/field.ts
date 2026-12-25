import * as THREE from 'three';
const sph = new THREE.Sphere();
export interface Lod { geo: THREE.BufferGeometry; mat: THREE.Material; max: number; tint?: boolean; cast?: boolean; depth?: THREE.Material }
/** Instanzen-Feld: wählt pro Bild sichtbare Exemplare und Detailstufe aus */
export class Field {
  mats: Float32Array; cols: Float32Array | null; n: number; pos: Float32Array; meshes: THREE.InstancedMesh[] = []; cells: { from: number; to: number; x: number; z: number; r: number }[] = []; far = 0;
  constructor(public lods: Lod[], items: { m: THREE.Matrix4; c?: THREE.Color }[], public radius: number, public cy = 1, public castR = 34) {
    // nach 32-m-Kacheln sortieren: ganze Kacheln entfallen, ohne jedes Exemplar zu prüfen
    const C = 32, key = (m: THREE.Matrix4) => (Math.floor(m.elements[12] / C) + 512) * 1024 + Math.floor(m.elements[14] / C) + 512; items = [...items].sort((a, b) => key(a.m) - key(b.m));
    for (let i = 0; i < items.length;) { const k = key(items[i].m), c = { from: i, to: i, x: 0, z: 0, r: 0 }; while (c.to < items.length && key(items[c.to].m) === k) c.to++; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = i; j < c.to; j++) { const e = items[j].m.elements; x0 = Math.min(x0, e[12]); x1 = Math.max(x1, e[12]); z0 = Math.min(z0, e[14]); z1 = Math.max(z1, e[14]); } c.x = (x0 + x1) / 2; c.z = (z0 + z1) / 2; c.r = Math.hypot(x1 - x0, z1 - z0) / 2; this.cells.push(c); i = c.to; }
    this.far = Math.max(...lods.map((l) => l.max)); this.n = items.length; this.mats = new Float32Array(this.n * 16); this.pos = new Float32Array(this.n * 3); this.cols = items[0]?.c ? new Float32Array(this.n * 3) : null;
    items.forEach((it, i) => { it.m.toArray(this.mats, i * 16); this.pos.set([it.m.elements[12], it.m.elements[13] + cy, it.m.elements[14]], i * 3); if (this.cols && it.c) it.c.toArray(this.cols, i * 3); });
    for (const l of lods) { const o = new THREE.InstancedMesh(l.geo, l.mat, Math.max(1, this.n)); o.frustumCulled = false; o.castShadow = l.cast ?? true; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (l.tint && this.cols) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3); if (l.depth) o.customDepthMaterial = l.depth; o.matrixAutoUpdate = false; this.meshes.push(o); }
  }
  update(fr: THREE.Frustum, cam: THREE.Vector3, scale: number) {
    const cnt = this.meshes.map(() => 0);
    for (const c of this.cells) {
      const dc = Math.hypot(c.x - cam.x, c.z - cam.z); if (dc - c.r > this.far * scale) continue; if (dc - c.r > this.castR) { sph.center.set(c.x, this.pos[c.from * 3 + 1], c.z); sph.radius = c.r + this.radius * 1.5; if (!fr.intersectsSphere(sph)) continue; }
      for (let i = c.from; i < c.to; i++) {
      const x = this.pos[i * 3], y = this.pos[i * 3 + 1], z = this.pos[i * 3 + 2], d = Math.hypot(x - cam.x, z - cam.z);
      if (d > this.castR) { sph.center.set(x, y, z); sph.radius = this.radius; if (!fr.intersectsSphere(sph)) continue; }
      let lo = 0; let level = -1; for (let k = 0; k < this.lods.length; k++) { const l = this.lods[k]; if (d >= lo * scale && d < l.max * scale) { level = l.max; break; } if (k + 1 < this.lods.length && this.lods[k + 1].max !== l.max) lo = l.max; }
      if (level < 0) continue;
      for (let k = 0; k < this.lods.length; k++) if (this.lods[k].max === level) { const o = this.meshes[k], c = cnt[k]++; const a = o.instanceMatrix.array as Float32Array; for (let q = 0; q < 16; q++) a[c * 16 + q] = this.mats[i * 16 + q]; if (o.instanceColor && this.cols) { const b = o.instanceColor.array as Float32Array; b[c * 3] = this.cols[i * 3]; b[c * 3 + 1] = this.cols[i * 3 + 1]; b[c * 3 + 2] = this.cols[i * 3 + 2]; } }
    } }
    this.meshes.forEach((o, k) => { o.count = cnt[k]; o.visible = cnt[k] > 0; o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, cnt[k] * 16); o.instanceMatrix.needsUpdate = true; if (o.instanceColor) { o.instanceColor.clearUpdateRanges(); o.instanceColor.addUpdateRange(0, cnt[k] * 3); o.instanceColor.needsUpdate = true; } });
  }
}
