import * as THREE from 'three';
import { uE } from './env';
export const HAZE = new THREE.Color('#c3d3dc');
export const SUN = new THREE.Vector3(-0.62, 0.62, 0.48).normalize();
/** Bewölkung: Farbe und Dichte */
export const CLOUD = new THREE.Vector4(1, 1, 1, 0);
export function buildSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, haze: { value: HAZE }, uE, uC: { value: CLOUD } },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform vec3 haze; uniform vec4 uE[12]; uniform vec4 uC;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7)*.08;}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(haze,uE[1].rgb,pow(smoothstep(0.,.75,y),.7)); float s=max(dot(v,sun),0.);
        vec2 p=v.xz/(v.y+.18)*1.5; float cl=smoothstep(.50-.5*uC.w,.80-.45*uC.w,fb(p+uE[3].z*.004)+.05); float cs=smoothstep(.02,.22,v.y); c=mix(c,mix(vec3(.80,.84,.88)*(1.-.25*uC.w),vec3(1.05,1.03,1.),fb(p*1.7+vec2(.12)))*uC.rgb,cl*cs*(.8+.15*uC.w));
        if(uE[0].x>.05){ vec2 sp=vec2(atan(v.x,v.z)*60.,v.y*75.), c0=floor(sp), f=fract(sp)-.5; float r=h(c0); f-=(vec2(h(c0+3.),h(c0+7.))-.5)*.6; c+=vec3(.8,.87,1.)*smoothstep(.11,.0,length(f))*step(.86,r)*(r-.8)*5.*uE[0].x*(1.-cl*cs)*(1.-uC.w)*smoothstep(.03,.3,v.y); c+=vec3(.9,.94,1.)*smoothstep(.99935,.9995,s)*1.1*uE[0].x*(1.-.95*uC.w); }
        c+=vec3(1.,.86,.62)*(pow(s,8.)*.16+pow(s,400.)*2.)*(1.-uE[0].x)*(1.-.95*uC.w); c+=vec3(.25,.32,.5)*pow(s,60.)*.25*uE[0].x*(1.-uC.w); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), m); o.frustumCulled = false; o.renderOrder = 1000; return o;
}
/** Hügelsilhouetten: Kalvarija/Piramida im Norden, Pohorje im Südwesten */
export function buildHills() {
  const g = new THREE.BufferGeometry(), p: number[] = [], c: number[] = [], ix: number[] = [], N = 160;
  const ang = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
  for (let i = 0; i <= N; i++) { const deg = (i / N) * 360, w = (deg * Math.PI) / 180; // 0 = Nord, 90 = Ost
    const h = 20 + 95 * Math.exp(-((ang(deg, 5) / 26) ** 2)) + 70 * Math.exp(-((ang(deg, 335) / 18) ** 2)) + 40 * Math.exp(-((ang(deg, 50) / 25) ** 2)) + 120 * Math.exp(-((ang(deg, 225) / 42) ** 2)) + 7 * Math.sin(i * 0.9) + 5 * Math.sin(i * 2.3), R = 820;
    const s = Math.sin(w), z = -Math.cos(w); p.push(s * R * 0.72, -2, z * R * 0.72, s * R, h, z * R); const f = 0.5 + 0.5 * Math.sin(i * 1.7); c.push(0.16, 0.26, 0.1, 0.1 + f * 0.05, 0.2, 0.09); if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); o.frustumCulled = false; return o;
}
