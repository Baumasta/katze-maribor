import { hyp } from '../util';
import * as THREE from 'three';
import { relief } from './relief';
import { uE } from './env';
/** Sichtweite in m je Grafikstufe */
export const FADE = { value: 40 };
/** Kontaktschatten: weiche dunkle Säume am Fuß von Häusern und Bäumen und unter den Traufen. Ein durchsichtiges Netz je Kachel, kein Licht, keine Textur. */
export class Shade {
  p: number[] = []; a: number[] = []; i: number[] = [];
  private v(x: number, y: number, z: number, a: number) { this.p.push(x, y, z); this.a.push(Math.round(a * 255)); return this.a.length - 1; }
  /** Viereck mit Deckkraft a an der Kante 0-1 und 0 an der Kante 2-3 */
  quad(q: number[][], a: number) { const k = this.v(q[0][0], q[0][1], q[0][2], a); this.v(q[1][0], q[1][1], q[1][2], a); this.v(q[2][0], q[2][1], q[2][2], 0); this.v(q[3][0], q[3][1], q[3][2], 0); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  /** Saum entlang einer Hauskante auf dem Boden (B -> A, nach außen n) und unter der Traufe */
  wall(bx: number, bz: number, ax: number, az: number, nx: number, nz: number, foot: boolean, top: number, y: number) {
    const L = hyp(ax - bx, az - bz), dx = (ax - bx) / L, dz = (az - bz) / L;
    if (foot) for (const [w, a] of [[0.34, 0.5], [1.3, 0.55]]) { const T = relief.cuts(bx, bz, ax, az), h = (s: number, d: number) => { const x = bx + dx * s + nx * d, z = bz + dz * s + nz * d; return [x, relief.h(x, z) + 0.129, z]; }; for (let k = 1; k < T.length; k++) this.quad([h(T[k - 1] * L, 0.04), h(T[k] * L, 0.04), h(T[k] * L, w), h(T[k - 1] * L, w)], a); }
    if (top > 2) { const h = (s: number, d: number) => [bx + dx * s + nx * 0.02, y + d, bz + dz * s + nz * 0.02]; this.quad([h(L, top), h(0, top), h(0, top - 0.95), h(L, top - 0.95)], 0.62); }
  }
  /** runder Fleck um einen Stamm */
  spot(x: number, z: number, r: number, a: number) { const c = this.v(x, relief.h(x, z) + 0.131, z, a); for (let k = 0; k < 9; k++) { const w = -k * 0.698, X = x + Math.sin(w) * r, Z = z + Math.cos(w) * r; this.v(X, relief.h(X, Z) + 0.131, Z, 0); } for (let k = 1; k < 10; k++) this.i.push(c, c + (k % 9) + 1, c + k); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(Uint8Array.from(this.a), 1, true)); g.setIndex(this.i); g.computeBoundingSphere(); const o = new THREE.Mesh(g, mat); o.matrixAutoUpdate = false; o.renderOrder = -1; return o; }
}
const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uE, uF: FADE }, vertexShader: 'attribute float a; uniform vec4 uE[13]; uniform float uF; varying float o; void main(){ vec4 q=viewMatrix*vec4(position,1.); o=a*smoothstep(uF,uF*.55,length(q.xyz))*(1.-.5*uE[0].z); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float o; void main(){ gl_FragColor=vec4(.02,.02,.035,o*(.55+.6*o)); }' });
