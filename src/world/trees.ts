import * as THREE from 'three';
import { Geo, L, rgb, V3, WHITE } from './geo';
import { Field, Kit } from './field';
import { Collision, CURB } from '../collision';
import { hash2, rng } from '../util';
export const wind = { value: 0 };

export function leafTexture(kind: number) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!, r = rng(5 + kind);
  const pal = [['#7f9c4c', '#93ae5c', '#a9c072', '#66833c'], ['#99b562', '#afc877', '#86a354', '#c0d28a'], ['#f3c6d2', '#fbe3e8', '#e9a9bd', '#fff3f3']][kind];
  c.fillStyle = pal[0]; c.globalAlpha = 1;
  for (let i = 0; i < 95; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * S * 0.41, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, s = (kind === 1 ? 8 : kind === 2 ? 10 : 13) * (0.7 + r() * 0.6); c.fillStyle = kind === 2 && r() < 0.16 ? '#8aa650' : pal[Math.floor(r() * 4)]; c.save(); c.translate(x, y); c.rotate(r() * 6.28); c.beginPath(); if (kind === 2) for (let k = 0; k < 5; k++) c.ellipse(Math.cos(k * 1.257) * s * 0.55, Math.sin(k * 1.257) * s * 0.55, s * 0.5, s * 0.4, k * 1.257, 0, 7); else { c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.85, s * 1.2, 0); c.quadraticCurveTo(0, s * 0.85, -s, 0); } c.fill(); c.strokeStyle = 'rgba(40,60,15,.25)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); if (kind < 2) c.stroke(); c.restore(); }
  // Randfarbe unter transparente Pixel legen (keine dunklen Säume)
  const im = c.getImageData(0, 0, S, S), d = im.data, b = new THREE.Color(pal[0]).convertLinearToSRGB(); void b; const pc = parseInt(pal[0].slice(1), 16); for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 40) { d[i] = pc >> 16; d[i + 1] = (pc >> 8) & 255; d[i + 2] = pc & 255; d[i + 3] = 0; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function leafMat(map: THREE.Texture) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, emissive: '#5a6a38', emissiveIntensity: 0.22 });
  const sway = (s: any) => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    float sw = instanceMatrix[3].x*.7+instanceMatrix[3].z; float a = max(position.y-2.,0.); transformed.x += sin(uT*1.1+sw+position.y*.5)*.012*a + sin(uT*3.3+position.x*3.+position.z*2.)*.018; transformed.z += cos(uT*.9+sw)*.01*a;
    #endif`); };
  m.onBeforeCompile = (s) => { sway(s); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'vec2 mx=dFdx(vMapUv*256.),my=dFdy(vMapUv*256.); diffuseColor.a*=1.+.38*max(0.,.5*log2(max(dot(mx,mx),dot(my,my))));\n#include <alphatest_fragment>').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const d = new THREE.MeshDepthMaterial({ map, alphaTest: 0.42 }); d.onBeforeCompile = sway;
  return { m, d };
}
/** Laubkarten um Astenden; Normalen zeigen vom Kronenzentrum weg, das ergibt weiches Licht */
export function crown(tips: V3[], cen: V3, per: number, size: number, r: () => number) {
  const p: number[] = [], n: number[] = [], u: number[] = [], c: number[] = [], ix: number[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(); let rad = 0; for (const t of tips) rad = Math.max(rad, Math.hypot(t[0] - cen[0], t[1] - cen[1], t[2] - cen[2]));
  for (const t of tips) for (let k = 0; k < per; k++) {
    const o = [t[0] + (r() - 0.5) * size * 1.1, t[1] + (r() - 0.5) * size * 0.9, t[2] + (r() - 0.5) * size * 1.1], s = size * (0.75 + r() * 0.5) * 0.5; q.setFromEuler(e.set((r() - 0.5) * 2.4, r() * 6.28, (r() - 0.5) * 1.2)); const i0 = p.length / 3;
    const nx = o[0] - cen[0], ny = o[1] - cen[1] + rad * 0.25, nz = o[2] - cen[2], l = Math.hypot(nx, ny, nz) || 1, depth = Math.min(1, Math.hypot(nx, o[1] - cen[1], nz) / rad), sh = 0.42 + 0.58 * depth * depth, g = sh * (0.9 + r() * 0.2) * (0.82 + 0.18 * Math.min(1, Math.max(0, (o[1] - cen[1]) / rad + 0.6)));
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * s, y * s, 0).applyQuaternion(q); p.push(o[0] + v.x, o[1] + v.y, o[2] + v.z); n.push(nx / l, ny / l, nz / l); u.push((x + 1) / 2, (y + 1) / 2); c.push(g, g, g); }
    ix.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
export function treeKit(mat: THREE.Material): Kit {
  const fields: Field[][] = [[], [], []], tops: V3[][] = [[], [], []], spec = [ { h: 3.4, r0: 0.34, len: 3.0, lv: 3, cards: 3, size: 1.75, bark: '#c9bba8' }, { h: 2.4, r0: 0.13, len: 2.0, lv: 2, cards: 5, size: 1.25, bark: '#f3efe6' }, { h: 1.7, r0: 0.16, len: 1.55, lv: 2, cards: 5, size: 1.1, bark: '#b08d78' } ];
  spec.forEach((s, k) => {
    for (let variant = 0; variant < (k === 0 ? 2 : 1); variant++) {
      const r = rng(31 + k * 7 + variant * 13), g = new Geo(), gl = new Geo(), bark = rgb(s.bark), tips: V3[] = [];
      const top: V3 = [(r() - 0.5) * 0.3, s.h, (r() - 0.5) * 0.3]; tops[k].push(top);
      g.tube([0, -0.1, 0], [0, 0.35, 0], s.r0 * 1.55, s.r0 * 1.1, 10, L.bark, bark); g.tube([0, 0.27, 0], top, s.r0 * 1.13, s.r0 * 0.8, 10, L.bark, bark); gl.tube([0, -0.1, 0], top, s.r0 * 1.2, s.r0 * 0.8, 5, L.bark, bark);
      const grow = (a: V3, dir: THREE.Vector3, len: number, rad: number, lv: number) => {
        const b: V3 = [a[0] + dir.x * len, a[1] + dir.y * len, a[2] + dir.z * len]; g.tube(a, b, rad, rad * 0.62, lv === s.lv ? 7 : 4, L.bark, bark); if (lv === s.lv) gl.tube(a, b, rad, rad * 0.6, 3, L.bark, bark); tips.push(b); if (lv < s.lv) tips.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.2, (a[2] + b[2]) / 2]); if (!lv) return;
        const n = lv === s.lv ? 3 : 3; for (let i = 0; i < n; i++) { const w = (i / n) * 6.28 + r() * 1.4, d = new THREE.Vector3(Math.cos(w), 0.25 + r() * 0.6, Math.sin(w)).normalize().lerp(dir, 0.42).normalize(); grow(b, d, len * (0.62 + r() * 0.2), rad * 0.6, lv - 1); }
      };
      const nb = k === 0 ? 4 : 4; for (let i = 0; i < nb; i++) { const w = (i / nb) * 6.28 + r() * 0.7; grow(top, new THREE.Vector3(Math.cos(w) * (k === 1 ? 0.45 : 0.8), 1, Math.sin(w) * (k === 1 ? 0.45 : 0.8)).normalize(), s.len, s.r0 * 0.6, s.lv - 1); } grow(top, new THREE.Vector3(0.05, 1, 0).normalize(), s.len * 1.15, s.r0 * 0.65, s.lv - 1);
      let mx = -1e9, mn = 1e9; for (const t of tips) { mx = Math.max(mx, t[1]); mn = Math.min(mn, t[1]); } const cen: V3 = [0, (mx + mn) / 2, 0];
      const lm = leafMat(leafTexture(k)), hi = crown(tips, cen, s.cards, s.size, r), few = tips.filter((_, i) => i % 3 === 0), lo = crown(few, cen, 2, s.size * 2.1, r), far = crown(tips.filter((_, i) => i % 7 === 0), cen, 1, s.size * 3.3, r), gf = new Geo(); gf.tube([0, -0.1, 0], [0, s.h * 1.5, 0], s.r0 * 1.2, s.r0 * 0.6, 3, L.bark, bark);
      fields[k].push(new Field([{ geo: g.build(), mat, max: 48 }, { geo: hi, mat: lm.m, max: 48, depth: lm.d }, { geo: gl.build(), mat, max: 110, cast: false }, { geo: lo, mat: lm.m, max: 110, cast: false }, { geo: gf.build(), mat, max: 340, cast: false }, { geo: far, mat: lm.m, max: 340, cast: false }], 7.5, 5));
    }
  });
  void WHITE; const up = new THREE.Vector3(0, 1, 0);
  return { fields: fields.flat(), place(map, col: Collision, key) { fields.forEach((fs, k) => fs.forEach((f, v) => f.add(key, (map.trees as number[][]).filter((t) => t[2] === k && (fs.length < 2 || (hash2(t[0], t[1]) > 0.5 ? 1 : 0) === v)).map((t) => { const s = spec[k], sc = t[3] / 100, x = t[0] / 100, z = t[1] / 100, h = hash2(t[1], t[0]); const w = h * 60, c = Math.cos(w), q = Math.sin(w), T = tops[k][v], g = sc / ((s.h - 0.35) * sc); col.cyl(x, z, s.r0 * sc * 1.2, 0, s.h * sc, { x, z, r0: s.r0 * sc, h: s.h * sc, lx: (T[0] * c + T[2] * q) * g, lz: (T[2] * c - T[0] * q) * g }); return { m: new THREE.Matrix4().compose(new THREE.Vector3(x, CURB, z), new THREE.Quaternion().setFromAxisAngle(up, h * 60), new THREE.Vector3(sc, sc * (0.92 + ((h * 97) % 1) * 0.16), sc)) }; })))); } };
}
