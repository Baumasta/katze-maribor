import { hyp } from '../util';
import * as THREE from 'three';
import base from '../data/base.json';
import { relief } from './relief';
/** Straßenschilder mit den Namen aus den Kartendaten an den Hausecken (Lage aus dem Kartenbau, Aussehen geschätzt).
 *  Ein einziges Netz mit einer kleinen Schrifttafel (16 Zeilen): darin stehen immer nur die nächsten Schilder. */
const S = (base as any).signs as number[][], NAMES = (base as any).names as string[], W = 0.56, H = 0.14, ROWS = 16, FAR = 55;
export class StreetSigns {
  mesh: THREE.Mesh; private cv = document.createElement('canvas'); private tex: THREE.CanvasTexture; private rows: number[] = []; private at = [1e9, 0]; private pos = new Float32Array(ROWS * 3 * 12); private uv = new Float32Array(ROWS * 3 * 8); private nor = new Float32Array(ROWS * 3 * 12); max = ROWS * 3;
  constructor() {
    this.cv.width = 1024; this.cv.height = 512; const t = (this.tex = new THREE.CanvasTexture(this.cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const g = new THREE.BufferGeometry(), ix: number[] = []; for (let i = 0; i < this.max; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
  }
  /** neu füllen, wenn die Katze 6 m weiter ist */
  update(x: number, z: number) {
    if (hyp(x - this.at[0], z - this.at[1]) < 6) return; this.at = [x, z]; const near = S.map((s) => ({ s, d: hyp(s[1] / 100 - x, s[2] / 100 - z) })).filter((q) => q.d < FAR).sort((a, b) => a.d - b.d).slice(0, this.max), want = [...new Set(near.map((q) => q.s[0]))].slice(0, ROWS);
    if (want.some((w) => !this.rows.includes(w))) { this.rows = want; const c = this.cv.getContext('2d')!; c.fillStyle = '#eceae2'; c.fillRect(0, 0, 1024, 512); want.forEach((w, i) => { const X = (i % 2) * 512, Y = (i >> 1) * 64; c.fillStyle = '#f3f2ec'; c.fillRect(X, Y, 512, 64); c.strokeStyle = '#27486f'; c.lineWidth = 3; c.strokeRect(X + 5, Y + 5, 502, 54); c.fillStyle = '#1f3a5c'; c.font = 'bold 34px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = NAMES[w], k = Math.min(1, 470 / c.measureText(t).width); c.save(); c.translate(X + 256, Y + 34); c.scale(k, 1); c.fillText(t, 0, 0); c.restore(); }); this.tex.needsUpdate = true; }
    let n = 0; for (const { s } of near) { const r = this.rows.indexOf(s[0]); if (r < 0) continue; const X = s[1] / 100, Z = s[2] / 100, a = s[3], sx = Math.sin(a), cz = Math.cos(a), y = relief.h(X + sx, Z + cz) + 2.55, u = (r % 2) / 2, v = 1 - (r >> 1) / 8; for (const [i, a0, b0] of [[0, -1, -1], [1, 1, -1], [2, 1, 1], [3, -1, 1]]) { const o = (n * 4 + i) * 3; this.pos[o] = X + sx * 0.05 + cz * W * a0; this.pos[o + 1] = y + H * b0; this.pos[o + 2] = Z + cz * 0.05 - sx * W * a0; this.nor[o] = sx; this.nor[o + 1] = 0; this.nor[o + 2] = cz; const q = (n * 4 + i) * 2; this.uv[q] = u + ((a0 + 1) / 2) * 0.5; this.uv[q + 1] = v - 0.125 + ((b0 + 1) / 2) * 0.125; } n++; }
    const g = this.mesh.geometry; for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true; g.setDrawRange(0, n * 6); this.mesh.visible = n > 0;
  }
  /** nach Verlust des Grafikkontexts */ reset() { this.rows = []; this.at = [1e9, 0]; }
}
