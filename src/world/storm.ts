import * as THREE from 'three';
import type { Cat } from '../cat/cat';
import { uE } from './env';
import { SUN } from './sky';
import { load, save } from '../store';
import { smooth } from '../util';
/** Gewitter (Wetterleuchten und ferner Donner), Schwaden über der Drau, Regenbogen, dazu die Reaktionen der Katze. Verhalten frei erfunden.
 *  GLARE = Richtung x, z und Stärke des Leuchtens am Himmel, Stärke des Regenbogens (sky.ts) */
export const GLARE = new THREE.Vector4(0, 1, 0, 0);
export class Storm {
  /** Blitze zeigen? Ohne eigene Wahl aus, wenn das Gerät weniger Bewegung wünscht */ on = load('blitze', !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches));
  /** Donner: Lautstärke, Richtung (Weltwinkel) */ thunder = (_g: number, _a: number) => {}; seen = (_k: 'storm' | 'rainbow') => {};
  /** Leuchten 0..1 */ glow = 0; mist: THREE.Points; private t = 9; private next = 5; private far = 0; private rolls: { t: number; g: number; a: number }[] = []; private look = 6; private view = 0;
  constructor(box: number[]) {
    const n = 46, p: number[] = [], a: number[] = []; for (let i = 0; i < n; i++) { p.push(Math.random(), Math.random(), Math.random()); a.push(Math.random(), Math.random()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 2));
    this.mist = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uE, uB: { value: new THREE.Vector2(box[0], box[1]) } }, vertexShader: 'attribute vec2 a; uniform vec4 uE[15]; uniform vec2 uB; varying float o; void main(){ float t=uE[3].z; vec2 q=position.xz*110.+vec2(.45+.3*a.x,.12)*t; q=mod(q-cameraPosition.xz,110.)-55.+cameraPosition.xz; vec4 v=viewMatrix*vec4(q.x,uB.x+position.y*uB.y+.3*sin(t*.2+a.y*9.),q.y,1.); gl_Position=projectionMatrix*v; float d=-v.z; gl_PointSize=clamp(projectionMatrix[1][1]*(1500.+1500.*a.x)/max(d,1.),2.,260.); o=uE[2].w*smoothstep(3.,14.,d)*smoothstep(55.,36.,length(q-cameraPosition.xz))*(.07+.07*a.y); }', fragmentShader: 'uniform vec4 uE[15]; varying float o; void main(){ vec2 p=(gl_PointCoord-.5)*2.; p.y*=1.9; float d=dot(p,p); if(d>1.||o<.003) discard; gl_FragColor=vec4(uE[2].rgb*(1.08-.5*uE[0].x),o*(1.-d)*(1.-d)*2.); }' })); this.mist.frustumCulled = false; this.mist.renderOrder = 1001; this.mist.visible = false;
  }
  set(on: boolean) { this.on = on; save('blitze', on); if (!on) this.glow = 0; }
  /** power = Gewitter, gale = Sturm, mist = Schwaden, bow = Regenbogen, day = Tageslicht, cam = Blickrichtung */
  update(dt: number, cat: Cat, power: number, gale: number, mist: number, bow: number, inside: boolean, cam: THREE.Camera | null) {
    this.t += dt; if (power > 0.6 && (this.next -= dt) < 0) { this.next = 11 + Math.random() * 13; this.far = 1.6 + Math.random() * 4.5; const a = Math.random() * 6.283; GLARE.x = Math.sin(a); GLARE.y = Math.cos(a); this.t = 0; this.rolls.push({ t: this.far, g: 1.15 - this.far * 0.12, a }); }
    // ein weiches Aufleuchten mit schwachem Nachglimmen, nie ein Flackern
    const u = this.t, f = this.on && power > 0.05 ? smooth(0, 0.16, u) * Math.exp(-u * 2.6) * 1.35 + 0.35 * smooth(0.55, 0.8, u) * Math.exp(-Math.max(0, u - 0.8) * 2.2) : 0; this.glow = f * Math.max(0.5, 1.15 - this.far * 0.11); GLARE.z = inside ? 0 : this.glow; GLARE.w = inside ? 0 : bow;
    for (let i = this.rolls.length - 1; i >= 0; i--) { const r = this.rolls[i]; if ((r.t -= dt) > 0) continue; this.rolls.splice(i, 1); this.thunder(r.g * (inside ? 0.45 : 1), r.a); if (inside) continue; this.seen('storm'); cat.startle(r.a); }
    cat.rig.gale = inside ? 0 : Math.max(gale, power * 0.5); if (inside) return;
    const bx = -SUN.x, bz = -SUN.z, l = Math.hypot(bx, bz) || 1; if (bow > 0.6 && cam) { const d = cam.getWorldDirection(new THREE.Vector3()); this.view = d.x * (bx / l) + d.z * (bz / l) > 0.55 && d.y > -0.35 ? this.view + dt : 0; if (this.view > 1.5) this.seen('rainbow'); }
    if ((this.look -= dt) < 0) { this.look = 5 + Math.random() * 5; if (bow > 0.5) cat.glance(cat.x + (bx / l) * 20, cat.y + 9, cat.z + (bz / l) * 20, 3.2); else if (mist > 0.5 || gale > 0.6) { const a = cat.yaw + (Math.random() - 0.5) * 2.4; cat.glance(cat.x + Math.sin(a) * 9, cat.y + 0.3 + (gale > 0.6 ? 2 : 0), cat.z + Math.cos(a) * 9, 1.4); } }
  }
}
