import * as THREE from 'three';
import { uE } from '../world/env';
import { damp } from '../util';
/** Weicher Kontaktschatten der Katze: fünf Flecken (vier Pfoten, Rumpf) auf der Ebene unter ihr. Ohne ihn scheint sie bei Wolken, Regen und im Hausschatten zu schweben. */
const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uE }, vertexShader: 'attribute vec3 f; uniform vec4 uE[15]; varying vec3 o; void main(){ o=vec3(f.xy,f.z*(1.-.45*uE[0].z)*(1.-.25*uE[0].x)); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 o; void main(){ float d=max(0.,1.-dot(o.xy,o.xy)); gl_FragColor=vec4(.02,.02,.035,o.z*d*d); }' });
const Q = [-1, -1, -1, 1, 1, 1, 1, -1];
export class FootShade {
  mesh: THREE.Mesh; private p = new Float32Array(60); private f = new Float32Array(60); private body = 0; private pos: THREE.BufferAttribute; private fa: THREE.BufferAttribute;
  constructor() { const g = new THREE.BufferGeometry(), ix: number[] = []; for (let k = 0; k < 5; k++) { for (let c = 0; c < 4; c++) { this.f[(k * 4 + c) * 3] = Q[c * 2]; this.f[(k * 4 + c) * 3 + 1] = Q[c * 2 + 1]; } const o = k * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } g.setAttribute('position', (this.pos = new THREE.BufferAttribute(this.p, 3))); g.setAttribute('f', (this.fa = new THREE.BufferAttribute(this.f, 3))); g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false; }
  /** Pfoten in der Reihenfolge hinten links, vorne links, hinten rechts, vorne rechts; sup = Standhöhe */
  update(on: boolean, legs: { pos: THREE.Vector3; swing: boolean }[], yaw: number, sup: (x: number, z: number) => number, dt: number) {
    const m = this.mesh, par = m.parent?.parent; m.visible = on; if (!on) { this.body = 0; return; } if (par) m.matrixWorld.copy(par.matrixWorld); const P = this.p, F = this.f, s = Math.sin(yaw), c = Math.cos(yaw), y: number[] = []; let hi = 9, cx = 0, cz = 0, cy = 0;
    for (const l of legs) { const g = l.swing ? sup(l.pos.x, l.pos.z) : l.pos.y; y.push(g); hi = Math.min(hi, l.pos.y - g); cx += l.pos.x / 4; cz += l.pos.z / 4; cy += g / 4; }
    // Ebene durch die Pfoten: Neigung längs und quer
    const along = (k: number) => (legs[k].pos.x - cx) * s + (legs[k].pos.z - cz) * c, len = (along(1) + along(3) - along(0) - along(2)) / 2, nl = Math.abs(len) > 0.06 ? (y[1] + y[3] - y[0] - y[2]) / 2 / len : 0, eL = sup(cx + c * 0.1, cz - s * 0.1), eR = sup(cx - c * 0.1, cz + s * 0.1), nq = (eL - eR) / 0.2, off = Math.max(Math.abs((eL + eR) / 2 - cy), Math.abs(nl) > 1.1 || Math.abs(nq) > 1.1 ? 1 : 0, Math.abs(y[1] - y[3] - y[0] + y[2]) * 0.5);
    this.body = damp(this.body, 0.5 * Math.max(0, 1 - off / 0.045) * Math.max(0, 1 - hi / 0.3), 14, dt);
    const put = (k: number, x: number, h: number, z: number, w: number, l: number, a: number) => { for (let q = 0; q < 4; q++) { const u = Q[q * 2] * w, v = Q[q * 2 + 1] * l, o = (k * 4 + q) * 3; P[o] = x + c * u + s * v; P[o + 1] = h + 0.009 + nq * u + nl * v; P[o + 2] = z - s * u + c * v; F[o + 2] = a; } };
    for (let k = 0; k < 4; k++) { const L = legs[k], h = L.pos.y - y[k]; put(k, L.pos.x + s * 0.008, y[k], L.pos.z + c * 0.008, 0.036, 0.046, 0.62 * Math.max(0, 1 - h / 0.07)); }
    put(4, cx, cy, cz, 0.13, 0.26, this.body); this.pos.needsUpdate = this.fa.needsUpdate = true;
  }
}
