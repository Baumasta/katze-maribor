import * as THREE from 'three';
import { relief } from './relief';
import { rgb, RGB } from './geo';
import { hash2 } from '../util';
/** Fernsicht: grobes Gelände für die ganze Karte und Gebäude als Klötze dort, wo noch keine Kachel geladen ist */
export class Far {
  group = new THREE.Group(); private u = { value: new THREE.Vector3(0, 0, 0) };
  constructor(base: any) {
    const { x0, z0, w, h, c } = relief.R, H = relief.H, K = base.kinds as string, C: Record<string, RGB> = { g: rgb('#66803f'), f: rgb('#46632f'), s: rgb('#948e80'), v: rgb('#73803f'), w: rgb('#8f8a6a') }, S = 2, N = 50, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    // im geladenen Umkreis liegt das grobe Gelände sicher unter dem feinen (tiefster Wert ringsum), sonst drückt es an Hängen durch Straßen
    mat.onBeforeCompile = (s) => { s.uniforms.uHide = this.u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float low; uniform vec3 uHide;').replace('#include <begin_vertex>', '#include <begin_vertex>\n if(distance(position.xz,uHide.xy)<uHide.z+40.) transformed.y=min(low,position.y)-6.*step(distance(position.xz,uHide.xy),uHide.z-24.);'); };
    const low = (i: number, j: number) => { let m = 1e9; for (let b = -S; b <= S; b++) for (let a = -S; a <= S; a++) m = Math.min(m, H[Math.max(0, Math.min(h - 1, j * S + b)) * w + Math.max(0, Math.min(w - 1, i * S + a))]); return m - 1.1; };
    const nx = Math.floor((w - 1) / S), nz = Math.floor((h - 1) / S), at = (i: number, j: number) => { const k = Math.min(h - 1, j * S) * w + Math.min(w - 1, i * S); return { y: H[k], k: K[j * (nx + 1) + i] ?? 'g' }; };
    for (let I = 0; I < nx; I += N) for (let J = 0; J < nz; J += N) { const lo: number[] = [], p: number[] = [], q: number[] = [], ix: number[] = [], n1 = Math.min(N, nx - I), n2 = Math.min(N, nz - J);
      for (let j = 0; j <= n2; j++) for (let i = 0; i <= n1; i++) { const e = at(I + i, J + j), r = 0.9 + 0.2 * hash2(I + i, J + j), k = C[e.k]; lo.push(low(I + i, J + j)); p.push(x0 + (I + i) * S * c, e.y - (e.k === 'w' ? 4 : 1.1), z0 + (J + j) * S * c); q.push(k[0] * r, k[1] * r, k[2] * r); }
      for (let j = 0; j < n2; j++) for (let i = 0; i < n1; i++) { const a = j * (n1 + 1) + i; ix.push(a, a + n1 + 1, a + 1, a + 1, a + n1 + 1, a + n1 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('low', new THREE.Float32BufferAttribute(lo, 1)); g.setIndex(ix); g.computeVertexNormals(); this.add(g, mat); }
    // Ebene rund um die Karte
    const [X0, Z0, X1, Z1] = [x0, z0, x0 + (w - 1) * c, z0 + (h - 1) * c], E = 1500, sk = new THREE.BufferGeometry(), v: number[] = [], vc: number[] = [], add = (a: number, b: number, d: number, e: number) => { const f = C.f; for (const [x, z] of [[a, b], [a, e], [d, b], [d, b], [a, e], [d, e]]) { v.push(x, -5, z); vc.push(f[0], f[1], f[2]); } }; add(X0 - E, Z1 - 1, X1 + E, Z1 + E); add(X0 - E, Z0 - E, X1 + E, Z0 + 1); add(X0 - E, Z0, X0 + 1, Z1); add(X1 - 1, Z0, X1 + E, Z1);
    sk.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sk.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3)); sk.setAttribute('low', new THREE.Float32BufferAttribute(v.filter((_, i) => i % 3 === 1), 1)); sk.computeVertexNormals(); this.add(sk, mat);
    // Gebäude
    const bm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); bm.onBeforeCompile = (s) => { s.uniforms.uHide = this.u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ctr; uniform vec3 uHide;').replace('#include <begin_vertex>', '#include <begin_vertex>\n if(distance(ctr,uHide.xy)<uHide.z) transformed=vec3(ctr.x,-60.,ctr.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `if(uE[0].x>.02){ vec3 fp=eP(), fn=normalize(normal)*mat3(viewMatrix); if(abs(fn.y)<.2){ vec2 q=vec2(dot(fp.xz,vec2(-fn.z,fn.x))/3.1, fp.y/3.2), c=floor(q), f=abs(fract(q)-.5); float id=fract(sin(dot(c,vec2(12.99,78.23)))*437.58); outgoingLight+=vec3(1.,.66,.33)*mix(step(id,.33)*smoothstep(.36,.26,f.x)*smoothstep(.38,.3,f.y),.09,smoothstep(.35,1.,fwidth(fp.y)))*uE[0].x*1.5; } }\n#include <opaque_fragment>`); };
    const W = ['#b5a27e', '#bfb398', '#b09880', '#acaa94', '#b8b2a4'].map(rgb), RF = ['#7a4334', '#6e3a2b', '#83503f', '#664034'].map(rgb), F = rgb('#a9a69f'), cells = new Map<string, { p: number[]; c: number[]; t: number[] }>();
    for (const b of base.far as number[][]) { const n = (b.length - 2) / 2, P: [number, number][] = []; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { P.push([b[2 + i * 2] / 10, b[3 + i * 2] / 10]); cx += P[i][0] / n; cz += P[i][1] / n; } const y = relief.h(cx, cz), h = b[0] / 10 - 0.3, r = hash2(cx, cz), wc = W[Math.floor(r * 5)], rc = b[1] ? F : RF[Math.floor(r * 17) % 4], key = Math.floor(cx / 480) + ',' + Math.floor(cz / 480); let g = cells.get(key); if (!g) cells.set(key, (g = { p: [], c: [], t: [] }));
      const tri = (a: number[], d: number[], e: number[], k: RGB, f = 1) => { g!.p.push(...a, ...d, ...e); for (let i = 0; i < 3; i++) { g!.c.push(k[0] * f, k[1] * f, k[2] * f); g!.t.push(cx, cz); } }, up = b[1] ? 0 : Math.min(4, 1.5 + Math.sqrt(n) * 0.9), q = b[1] ? 1 : 0.45;
      for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], a0 = [A[0], y - 3, A[1]], b0 = [B[0], y - 3, B[1]], a1 = [A[0], y + h, A[1]], b1 = [B[0], y + h, B[1]], a2 = [cx + (A[0] - cx) * q, y + h + up, cz + (A[1] - cz) * q], b2 = [cx + (B[0] - cx) * q, y + h + up, cz + (B[1] - cz) * q]; tri(b0, a0, a1, wc); tri(b0, a1, b1, wc); if (up) { tri(b1, a1, a2, rc); tri(b1, a2, b2, rc); } tri(b2, a2, [cx, y + h + up, cz], rc); } }
    for (const g of cells.values()) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); o.setAttribute('ctr', new THREE.Float32BufferAttribute(g.t, 2)); o.computeVertexNormals(); this.add(o, bm); }
  }
  private add(g: THREE.BufferGeometry, m: THREE.Material) { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; this.group.add(o); }
  /** Klötze im Umkreis r verbergen (dort stehen die echten Häuser) */
  hide(x: number, z: number, r: number) { this.u.value.set(x, z, r); }
}
