import * as THREE from 'three';
import { Geo, L, rgb, V3, WHITE } from './geo';
import { Field, Kit } from './field';
import { Collision, CURB } from '../collision';
import { hash2, rng } from '../util';
import { BIG, SKEL } from './limbs';
export const wind = { value: 0 };

export function leafTexture(kind: number) {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!, r = rng(5 + kind);
  const pal = [['#7f9c4c', '#93ae5c', '#a9c072', '#66833c'], ['#99b562', '#afc877', '#86a354', '#c0d28a'], ['#f3c6d2', '#fbe3e8', '#e9a9bd', '#fff3f3'], ['#86a04a', '#a3b45c', '#c0b968', '#6c8a38'], ['#6f9048', '#86a659', '#a2bd6c', '#55763a']][kind];
  // Zweig mit Seitentrieben und einzelnen Blättern: lockerer Umriss statt runder Klumpen
  const TW = kind === 2 ? '#7a5a48' : '#5f5638', leaf = (x: number, y: number, a: number, s: number) => { c.save(); c.translate(x, y); c.rotate(a); const col = kind === 2 && r() < 0.14 ? '#8aa650' : pal[Math.floor(r() * 4)]; if (kind === 2) { for (let k = 0; k < 5; k++) { c.fillStyle = col; c.beginPath(); c.ellipse(Math.cos(k * 1.257) * s * 0.55, Math.sin(k * 1.257) * s * 0.55, s * 0.52, s * 0.4, k * 1.257, 0, 7); c.fill(); } c.fillStyle = '#d98a9e'; c.beginPath(); c.arc(0, 0, s * 0.2, 0, 7); c.fill(); }
    else if (kind === 3) { // Ahorn: fünf Lappen mit Zacken
        const pt: number[][] = []; for (const [w, l] of [[-2.2, 0.62], [-1.15, 1.0], [0, 1.3], [1.15, 1.0], [2.2, 0.62]]) { pt.push([w - 0.5, 0.42], [w - 0.24, l * 0.72], [w - 0.13, l * 0.7], [w, l], [w + 0.13, l * 0.7], [w + 0.24, l * 0.72]); } const path = (h: number) => { c.beginPath(); c.moveTo(-s * 0.5, 0); for (const [w, l] of pt) c.lineTo(Math.cos(w) * l * s, Math.sin(w) * l * s * h); c.closePath(); };
        c.fillStyle = col; path(1); c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(25,45,8,.2)'; c.fillRect(-s * 2, 0, s * 4, s * 2); c.fillStyle = 'rgba(255,255,190,.16)'; c.fillRect(-s * 2, -s * 2, s * 4, s * 1.7); c.restore(); c.strokeStyle = 'rgba(238,246,190,.5)'; c.lineWidth = s * 0.06; c.beginPath(); for (const [w, l] of [[-2.2, 0.5], [-1.15, 0.85], [0, 1.1], [1.15, 0.85], [2.2, 0.5]]) { c.moveTo(-s * 0.3, 0); c.lineTo(Math.cos(w) * l * s, Math.sin(w) * l * s); } c.stroke(); }
    else { const w = kind === 4 ? 0.42 : kind ? 0.5 : 0.62, g = c.createLinearGradient(0, -s * w, 0, s * w); g.addColorStop(0, col); g.addColorStop(0.49, col); g.addColorStop(0.51, 'rgba(0,0,0,0)'); c.fillStyle = col; c.beginPath(); c.moveTo(-s, 0); c.bezierCurveTo(-s * 0.6, -s * w * 1.25, s * 0.5, -s * w, s * 1.25, 0); c.bezierCurveTo(s * 0.5, s * w, -s * 0.6, s * w * 1.25, -s, 0); c.fill(); c.fillStyle = 'rgba(30,50,10,.17)'; c.beginPath(); c.moveTo(-s, 0); c.bezierCurveTo(-s * 0.6, s * w * 1.25, s * 0.5, s * w, s * 1.25, 0); c.fill(); c.strokeStyle = 'rgba(235,245,190,.4)'; c.lineWidth = s * 0.07; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s * 1.1, 0); for (let k = -2; k < 3; k++) { c.moveTo(k * s * 0.3, 0); c.lineTo((k + 0.9) * s * 0.3, -s * w * 0.62); c.moveTo(k * s * 0.3, 0); c.lineTo((k + 0.9) * s * 0.3, s * w * 0.62); } c.lineWidth = s * 0.035; c.stroke(); } c.restore(); };
  const M = S / 2, ls = S * [0.047, 0.031, 0.034, 0.055, 0.027][kind], bn = kind === 4 ? 13 : 9; for (let b = 0; b < bn; b++) { const a = (b / bn) * 6.283 + r() * 0.5, R = S * (0.33 + r() * 0.11); let x = M, y = M, w = a; const n = 7; for (let i = 0; i < n; i++) { const X = x + (Math.cos(w) * R) / n, Y = y + (Math.sin(w) * R) / n; c.strokeStyle = TW; c.lineWidth = S * 0.007 * (1 - i / n) + 1; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); x = X; y = Y; w += (r() - 0.5) * 0.35; for (const s of [-1, 1]) for (let q = 0; q < (kind % 3 === 0 ? 1 : 2); q++) { const v = w + s * (0.7 + r() * 0.6), e = ls * (0.75 + r() * 0.55) * (1 - 0.25 * (i / n)); leaf(x + Math.cos(v) * e * (1.25 + q * 1.5), y + Math.sin(v) * e * (1.25 + q * 1.5), v, e); } } leaf(x + Math.cos(w) * ls, y + Math.sin(w) * ls, w, ls); }
  // Randfarbe unter transparente Pixel legen (keine dunklen Säume)
  const im = c.getImageData(0, 0, S, S), d = im.data, b = new THREE.Color(pal[0]).convertLinearToSRGB(); void b; const pc = parseInt(pal[0].slice(1), 16); for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 40) { d[i] = pc >> 16; d[i + 1] = (pc >> 8) & 255; d[i + 2] = pc & 255; d[i + 3] = 0; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Laub zwischen Kamera und Katze gerastert ausblenden: uE[12] = Katze, Stärke */
const SEE = `{ vec3 wp=eP(), cp=uE[12].xyz-cameraPosition; float t=clamp(dot(wp-cameraPosition,cp)/max(dot(cp,cp),.01),0.,1.), q=distance(wp,cameraPosition+cp*t), hide=max(1.-smoothstep(.35,.95,q)*1.,1.-smoothstep(.5,1.5,distance(wp,cameraPosition)))*uE[12].w; ivec2 b=ivec2(gl_FragCoord.xy)&3; float d=float((b.x*5+b.y*7+((b.x^b.y)&1)*8)&15)/16.+.03; if(hide*.97>d) discard; }`;
/** Jahreszeiten im Laub: KIND 2 = blüht nur im Frühling, 4 = Hecke (bleibt fast grün); Herbstton je Baum, je Büschel leicht verschieden */
const YEAR = `
{ float L=dot(diffuseColor.rgb,vec3(.3,.6,.1)); vec4 yr=uE[14];
 #if KIND == 2
  diffuseColor.rgb=mix(vec3(.50,.66,.20)*L*(.8+.4*eN(vMapUv*23.)),diffuseColor.rgb,yr.x); L=dot(diffuseColor.rgb,vec3(.3,.6,.1));
 #else
  diffuseColor.rgb*=1.+yr.x*vec3(.06,.10,-.12);
 #endif
 if(yr.y>.01){ float q=fract(vTone*5.37), n=eN(vMapUv*11.+vTone*40.); vec3 g=vec3(1.75,1.02,.16), o=vec3(2.05,.70,.13), d=vec3(1.75,.38,.14), b=vec3(1.05,1.1,.34), c=q<.42?mix(g,b,.35*smoothstep(.45,.8,n)):q<.72?mix(o,g,.55*n):q<.86?mix(d,o,.6*n):mix(b,g,.8*n);
 #if KIND == 4
  c=mix(b,o,.4*n);
  diffuseColor.rgb=mix(diffuseColor.rgb,c*L,yr.y*.45);
 #else
  diffuseColor.rgb=mix(diffuseColor.rgb,c*L*1.12,yr.y*(.80+.2*n));
 #endif
 } }`;
export function leafMat(map: THREE.Texture, kind = 0) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, emissive: '#5a6a38', emissiveIntensity: 0.22 });
  m.defines = { KIND: kind }; const sway = (s: any) => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vTone;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vTone=.5;
    #ifdef USE_INSTANCING
    vTone=fract(instanceMatrix[3].x*.731+instanceMatrix[3].z*.417); float gust=.6+.9*smoothstep(-.2,1.,sin(uT*.33+instanceMatrix[3].x*.045+instanceMatrix[3].z*.03));
    float sw = instanceMatrix[3].x*.7+instanceMatrix[3].z; float a = max(position.y-2.,0.); transformed.x += gust*(sin(uT*1.1+sw+position.y*.5)*.014*a + sin(uT*3.3+position.x*3.+position.z*2.)*.02); transformed.z += gust*cos(uT*.9+sw)*.011*a; transformed.y += gust*sin(uT*2.7+position.x*2.+position.z*3.)*.012;
    #endif`); };
  m.onBeforeCompile = (s) => { sway(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTone;').replace('#include <alphatest_fragment>', 'float bare=max(uE[0].z,max(uE[14].z*(KIND==4?.25:.9),uE[14].y*(KIND==4?0.:.30))); if(bare>.01){ vec3 wq=eP(); diffuseColor.a-=bare*.75*smoothstep(.42,.6,eN(wq.xz*1.9+wq.y*vec2(1.3,1.7))); } vec2 mx=dFdx(vMapUv*512.),my=dFdy(vMapUv*512.); diffuseColor.a*=1.+.38*max(0.,.5*log2(max(dot(mx,mx),dot(my,my))));\n#include <alphatest_fragment>').replace('#include <map_fragment>', SEE + '\n#include <map_fragment>\n' + YEAR).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; { vec2 q=vMapUv*9.; normal=normalize(normal+.55*vec3(eN(q)-.5,eN(q+31.)-.5,0.)); float dry=max(uE[0].z,uE[14].z*(KIND==4?.3:.9)); if(dry>.01){ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)), f=smoothstep(.3,.62,eN(q*1.7+3.)+.12*vNormal.y)*uE[0].z; diffuseColor.rgb=mix(diffuseColor.rgb,l*vec3(1.25,1.02,.78),dry*.85); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.45+.55*min(1.,vColor.r*1.3)),f*.8); totalEmissiveRadiance*=1.-.75*dry; } }').replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*vec3(1.,1.05,.35)*.05*uE[3].y*(1.-uE[0].x);
      #if NUM_DIR_LIGHTS > 0
      { float bk=max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.), th=smoothstep(.36,.95,vColor.r); outgoingLight+=diffuseColor.rgb*diffuseColor.rgb*directionalLights[0].color*(uE[14].y>.5?vec3(1.5,1.1,.35):diffuseColor.r>diffuseColor.g?vec3(1.,.95,1.05):vec3(1.35,1.5,.42))*th*(.05+.42*bk*bk*bk)*(1.-max(uE[0].z,uE[14].z*.9)*.8); if(diffuseColor.r<diffuseColor.g) outgoingLight*=mix(vec3(.93,.97,1.06),vec3(1.1,1.03,.86),vTone); outgoingLight*=(.9+.2*fract(vTone*7.3)); } // Licht scheint durch die Blätter, jeder Baum hat seinen eigenen Ton
      #endif
#include <opaque_fragment>`); };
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
  const fields: Field[][] = [[], [], []], tops: V3[][] = [[], [], []], spec = [ { h: 3.4, r0: 0.34, len: 3.0, lv: 3, cards: 3, size: 1.55, bark: '#c9bba8' }, { h: 2.4, r0: 0.13, len: 2.0, lv: 2, cards: 5, size: 1.25, bark: '#f3efe6' }, { h: 1.7, r0: 0.16, len: 1.55, lv: 2, cards: 5, size: 1.1, bark: '#b08d78' } ];
  spec.forEach((s, k) => {
    for (let variant = 0; variant < (k === 0 ? 2 : 1); variant++) {
      const r = rng(31 + k * 7 + variant * 13), g = new Geo(), gl = new Geo(), bark = rgb(s.bark), tips: V3[] = [], dir = (w: number, y: number) => new THREE.Vector3(Math.cos(w), y, Math.sin(w)).normalize(), go = (a: V3, d: THREE.Vector3, l: number): V3 => [a[0] + d.x * l, a[1] + d.y * l, a[2] + d.z * l];
      if (k === 0) { // großer Baum: durchgehender Stamm, dicke Äste aus limbs.ts, daran Zweige und Laubbüschel
        const { top, limbs } = SKEL[variant], H = BIG.H, ax = (y: number): V3 => [(top[0] * (y - 0.35)) / (H - 0.35), y, (top[2] * (y - 0.35)) / (H - 0.35)], R = (y: number) => s.r0 * (1.1 - (BIG.tp * (y - 0.35)) / (H - 0.35)); tops[k].push(top as V3);
        const lobe = (w: number, f: number) => 1 + f * (0.5 + 0.5 * Math.cos(w * 5 + variant * 2 + Math.sin(w * 2))) ** 2, line = (ys: number[]) => ys.map((y) => [...ax(y), y < 0.35 ? s.r0 * (1.1 + ((0.35 - y) / 0.5) * 0.5) : R(y)]);
        g.pipe(line([-0.15, 0.06, 0.2, 0.36, 0.8, 1.7, 3, 4.4, 6, 7.8, 9.6, H]), 15, L.bark, bark, 1, (w, i) => lobe(w, [0.75, 0.42, 0.2, 0.07, 0.03][i] ?? 0) * (i < 5 ? 1 : 1 + 0.02 * Math.sin(w * 3 + i))); gl.pipe(line([-0.15, 0.36, 4, 8, H]), 6, L.bark, bark);
        const twig = (a: V3, d: THREE.Vector3, l: number, rad: number, lv: number) => { const b = go(a, d, l); g.tube(a, b, rad, rad * 0.45, lv ? 5 : 3, L.bark, bark); if (lv) gl.tube(a, b, rad, rad * 0.4, 3, L.bark, bark); tips.push(b); if (lv) for (let i = 0; i < 2; i++) { const m = go(a, d, l * (0.45 + i * 0.3)); twig(m, dir(Math.atan2(d.z, d.x) + (i ? 1 : -1) * (0.6 + r() * 0.5), 0.3 + r() * 0.5), l * 0.62, rad * 0.5, lv - 1); } };
        for (const q of limbs) { const P = q.p; g.pipe(P, 8, L.bark, bark); gl.pipe([P[0], P[2], P[5]], 4, L.bark, bark);
          const E = P[5], D = Math.atan2(E[2] - P[4][2], E[0] - P[4][0]); twig([E[0], E[1], E[2]], dir(D, 0.45), 0.95, E[3] * 0.9, 1); for (const [j, sd] of [[2, 1], [3, -1], [4, 1], [4, -1]]) twig([P[j][0], P[j][1], P[j][2]], dir(D + sd * (0.75 + r() * 0.4), 0.55 + r() * 0.35), 1.15 - j * 0.08, P[j][3] * 0.5, 1); }
        const T = ax(H); for (let i = 0; i < 6; i++) twig(ax(H - 0.25 - (i % 3) * 0.5), dir(i * 1.05 + r(), 0.7 + r() * 0.5), 1.0, 0.03, 1); tips.push(T, [T[0], T[1] + 0.5, T[2]]);
      } else {
      const top: V3 = [(r() - 0.5) * 0.3, s.h, (r() - 0.5) * 0.3]; tops[k].push(top);
      g.tube([0, -0.1, 0], [0, 0.35, 0], s.r0 * 1.55, s.r0 * 1.1, 11, L.bark, bark); g.tube([0, 0.27, 0], top, s.r0 * 1.13, s.r0 * 0.8, 11, L.bark, bark); gl.tube([0, -0.1, 0], top, s.r0 * 1.2, s.r0 * 0.8, 5, L.bark, bark);
      const grow = (a: V3, d0: THREE.Vector3, len: number, rad: number, lv: number) => {
        const b = go(a, d0, len); g.tube(a, b, rad, rad * 0.62, lv === s.lv - 1 ? 7 : 4, L.bark, bark); if (lv === s.lv - 1) gl.tube(a, b, rad, rad * 0.6, 3, L.bark, bark); tips.push(b); if (lv < s.lv) tips.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.2, (a[2] + b[2]) / 2]); if (!lv) return;
        for (let i = 0; i < 3; i++) { const w = (i / 3) * 6.28 + r() * 1.4; grow(b, dir(w, 0.25 + r() * 0.6).lerp(d0, 0.42).normalize(), len * (0.62 + r() * 0.2), rad * 0.6, lv - 1); }
      };
      for (let i = 0; i < 4; i++) { const w = (i / 4) * 6.28 + r() * 0.7; grow(top, new THREE.Vector3(Math.cos(w) * (k === 1 ? 0.45 : 0.8), 1, Math.sin(w) * (k === 1 ? 0.45 : 0.8)).normalize(), s.len, s.r0 * 0.6, s.lv - 1); } grow(top, new THREE.Vector3(0.05, 1, 0).normalize(), s.len * 1.15, s.r0 * 0.65, s.lv - 1);
      }
      let mx = -1e9, mn = 1e9; for (const t of tips) { mx = Math.max(mx, t[1]); mn = Math.min(mn, t[1]); } const cen: V3 = [0, (mx + mn) / 2, 0];
      const lm = leafMat(leafTexture(k === 0 && variant ? 3 : k), k), hi = crown(tips, cen, s.cards, s.size, r), few = tips.filter((_, i) => i % (k ? 3 : 4) === 0), lo = crown(few, cen, 2, s.size * 2.1, r), far = crown(tips.filter((_, i) => i % (k ? 7 : 11) === 0), cen, 1, s.size * 3.3, r), gf = new Geo(); gf.tube([0, -0.1, 0], [0, s.h * (k ? 1.5 : 2.2), 0], s.r0 * 1.2, s.r0 * 0.6, 3, L.bark, bark);
      fields[k].push(new Field([{ geo: g.build(), mat, max: 48 }, { geo: hi, mat: lm.m, max: 48, depth: lm.d }, { geo: gl.build(), mat, max: 110, cast: false }, { geo: lo, mat: lm.m, max: 110, cast: false }, { geo: gf.build(), mat, max: 340, cast: false }, { geo: far, mat: lm.m, max: 340, cast: false }], 7.5, 5));
    }
  });
  void WHITE; const up = new THREE.Vector3(0, 1, 0);
  return { fields: fields.flat(), place(map, col: Collision, key) { fields.forEach((fs, k) => fs.forEach((f, v) => f.add(key, (map.trees as number[][]).filter((t) => t[2] === k && (fs.length < 2 || (hash2(t[0], t[1]) > 0.5 ? 1 : 0) === v)).map((t) => { const s = spec[k], sc = t[3] / 100, x = t[0] / 100, z = t[1] / 100, h = hash2(t[1], t[0]), w = h * 60, c = Math.cos(w), q = Math.sin(w), T = tops[k][v], sy = sc * (0.92 + ((h * 97) % 1) * 0.16), Hh = k ? s.h : BIG.H, g = sc / ((Hh - 0.35) * sy); col.cyl(x, z, s.r0 * sc * 1.2, 0, s.h * sc, { x, z, r0: s.r0 * sc, h: Hh * sy, lx: (T[0] * c + T[2] * q) * g, lz: (T[2] * c - T[0] * q) * g, ...(k ? {} : { tp: BIG.tp, big: { v, w, sc, sy, y0: CURB } }) }); return { m: new THREE.Matrix4().compose(new THREE.Vector3(x, CURB, z), new THREE.Quaternion().setFromAxisAngle(up, w), new THREE.Vector3(sc, sy, sc)) }; })))); } };
}
