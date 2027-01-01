import { hyp } from '../util';
import * as THREE from 'three';
import { Geo, L, rgb, WHITE } from './geo';
import { flank } from './ground';
import { Collision, PolyIndex } from '../collision';
import { wind } from './trees';
import { uE } from './env';
import { HAZE, SUN } from './sky';
/** Wasserspiegel und Bodenprofil des Teichs: d = Abstand vom Ufer */
export const LEVEL = 0.035, DEEP = -0.34, bedAt = (d: number, deep = DEEP) => Math.max(deep, -0.02 - 0.17 * d);

/** Ein Gewässer mit vorausberechnetem Uferabstand (0,5-m-Raster) */
export class Pond {
  x0 = 1e9; z0 = 1e9; x1 = -1e9; z1 = -1e9; private w: number; private f: Float32Array; private ix: PolyIndex; private S: number;
  /** y = Höhe des Wasserspiegels, open = Rand, der kein Ufer ist (Kartenschnitt) */
  constructor(public rings: number[][], public y = 0, public deep = DEEP, open?: (x: number, z: number) => boolean) { this.S = deep < DEEP ? 2 : 0.5;
    const r = rings[0]; for (let i = 0; i < r.length; i += 2) { this.x0 = Math.min(this.x0, r[i]); this.x1 = Math.max(this.x1, r[i]); this.z0 = Math.min(this.z0, r[i + 1]); this.z1 = Math.max(this.z1, r[i + 1]); }
    this.ix = new PolyIndex([rings]); const S = this.S; this.w = Math.ceil((this.x1 - this.x0) / S) + 2; const h = Math.ceil((this.z1 - this.z0) / S) + 2; this.f = new Float32Array(this.w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < this.w; i++) { const x = this.x0 + i * S, z = this.z0 + j * S; let b = 1e9; for (const q of rings) for (let k = 0, n = q.length; k < n; k += 2) { const ax = q[k], az = q[k + 1]; if (open?.(ax, az) && open(q[(k + 2) % n], q[(k + 3) % n])) continue; const ex = q[(k + 2) % n] - ax, ez = q[(k + 3) % n] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), dx = x - ax - t * ex, dz = z - az - t * ez; b = Math.min(b, dx * dx + dz * dz); } this.f[j * this.w + i] = Math.sqrt(b) * (this.ix.has(x, z) ? 1 : -1); }
  }
  /** Abstand zum Ufer in m, außerhalb -1 */
  shore(x: number, z: number) {
    if (x < this.x0 || x > this.x1 || z < this.z0 || z > this.z1 || !this.ix.has(x, z)) return -1; const u = (x - this.x0) / this.S, v = (z - this.z0) / this.S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = this.f, o = j * this.w + i;
    return Math.max(0, (f[o] * (1 - a) + f[o + 1] * a) * (1 - b) + (f[o + this.w] * (1 - a) + f[o + this.w + 1] * a) * b);
  }
}
const NR = 24, rip = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -99, 0)); let ri = 0;
/** Ringwelle an (x,z); viele hintereinander ergeben die Kielspur */
export function ripple(x: number, z: number, a: number) { rip[ri].set(x, z, wind.value, a); ri = (ri + 1) % NR; }
/** 1 = Stufe Niedrig: ohne feine Kräuselwellen */
export const WLO = { value: 0 };
let shared: THREE.ShaderMaterial | undefined;
/** Wasser: bewegte Wellen, Ringwellen, Himmels- und Uferspiegelung, beim steilen Blick durchsichtig */
export const waterMat = () => (shared ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: wind, sun: { value: SUN }, haze: { value: HAZE }, uR: { value: rip }, uLo: WLO, uE }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec3 w; uniform float uT; uniform float uLo; uniform vec3 sun; uniform vec3 haze; uniform vec4 uR[${NR}]; uniform vec4 uE[15]; float rn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); } float rh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      vec2 wv(vec2 p){ vec2 g=vec2(0.); float a=.034,f=1.7; for(int i=0;i<5;i++){ float an=float(i)*2.13+.4; vec2 d=vec2(cos(an),sin(an)); g+=d*a*cos(dot(p,d)*f+uT*(1.1+float(i)*.35)+sin(p.y*.7+p.x*.4+float(i))); f*=1.75; a*=.8; } return g; }
      void main(){ vec3 v=w-cameraPosition; float D=length(v); v/=D; vec2 q0=w.xz; float riv=step(w.y,-10.); q0.x-=riv*uT*.42; vec2 g=wv(q0*mix(vec2(1.),vec2(.62,1.1),riv))*(1./(1.+D*mix(.035,.022,riv))); if(riv>.5&&D<120.){ vec2 q=q0*vec2(1.1,2.6); float e=.18, a0=rn(q); g+=vec2(rn(q+vec2(e,0.))-a0,rn(q+vec2(0.,e))-a0)/e*.055*smoothstep(120.,20.,D); if(D<60.&&uLo<.5){ vec2 q2=q0.yx*vec2(7.3,3.7)+uT*vec2(.5,-.35), q3=q0*vec2(15.,21.)-uT*vec2(.9,.6); float a1=rn(q2), a2=rn(q3); g+=vec2(rn(q2+vec2(0.,e))-a1,rn(q2+vec2(e,0.))-a1)/e*.085*smoothstep(60.,8.,D)+vec2(rn(q3+vec2(e,0.))-a2,rn(q3+vec2(0.,e))-a2)/e*.06*smoothstep(22.,3.,D); } } g+=riv*.05*vec2(.3,1.)*sin(w.z*.9+3.*sin(q0.x*.05)+q0.x*.12)/(1.+D*.02); float crest=0.;
        if(D<22.) for(int i=0;i<${NR};i++){ float t=uT-uR[i].z; if(t<0.||t>4.) continue; vec2 q=w.xz-uR[i].xy; float d=length(q)+1e-4, r=.06+t*.42, x=(d-r)/(.035+t*.03); if(abs(x)>2.6) continue; float e=.85*uR[i].w*exp(-x*x-t*.95)/(1.+r*.9); g+=q/d*x*e; crest+=e*(1.-x*x)*.5; }
        if(uE[0].w>.02&&D<16.){ for(int k=0;k<2;k++){ vec2 q=w.xz*(3.2+float(k)*1.7), c=floor(q); float o=rh(c+float(k)*9.), t=fract(uE[3].z*1.5+o), L=floor(uE[3].z*1.5+o); vec2 f=fract(q)-.5-(vec2(rh(c+L),rh(c-L))-.5)*.5; float d=length(f)+1e-3, x=(d-t*.42)/.05; g+=f/d*x*exp(-x*x)*(1.-t)*.5*uE[0].w*step(rh(c+L*3.),uE[0].w*.8); } }
        vec3 n=normalize(vec3(-g.x,1.,-g.y)), r=reflect(v,n); r.y=abs(r.y); float c0=max(dot(-v,n),0.), fr=.025+.90*pow(1.-c0,mix(4.1,4.4,riv));
        float bank=.5+.5*sin(atan(r.x,r.z)*9.)*sin(atan(r.x,r.z)*23.+1.); vec3 sky=mix(uE[2].rgb*1.2,uE[1].rgb*1.3,smoothstep(.1,.7,r.y));
        if(riv>.5){ // Spiegelbild des Ufers: Häuserzeile mit Dächern, darunter Böschung; nachts leuchten Fenster als Streifen
         float hz=r.z<0.?788.+min(0.,(w.x+500.)*.09):952.+min(0.,(w.x+400.)*.14), tt=(hz-w.z)/(abs(r.z)<1e-3?1e-3:r.z); if(tt<0.||tt>900.) tt=900.; vec2 hp=vec2((w.x+r.x*tt)*.055,w.y+4.+r.y*tt); float id=floor(hp.x+.3*sin(hp.x)), rd=rh(vec2(id,step(0.,r.z))), top=6.+8.*rd, in1=smoothstep(top+4.5,top-4.5,hp.y); vec3 wall=mix(vec3(.55,.44,.28),vec3(.52,.50,.44),rh(vec2(id,3.))); wall=mix(wall,vec3(.36,.13,.08),smoothstep(top-6.,top,hp.y)*.8); wall=mix(vec3(.11,.17,.06),wall,smoothstep(-.5,5.,hp.y+2.*rn(hp.xx*3.))); wall*=(.45+.55*max(0.,.5-.5*sign(r.z)*uE[13].z))*uE[3].y;
         if(uE[0].x>.02){ vec3 warm=vec3(1.5,.92,.38)*uE[0].x; wall=mix(wall,dot(wall,vec3(.33))*vec3(.62,.92,1.5),uE[0].x*.8); vec2 wq=vec2(fract(hp.x*5.),fract(hp.y*.31)); float near=step(.6,rh(floor(vec2(hp.x*5.,hp.y*.31))+7.))*smoothstep(.42,.12,abs(wq.x-.5))*step(3.5,hp.y)*step(hp.y,top-3.);
          // weiter weg verlaufen die Fenster auf den Wellen zu senkrechten Lichtbahnen (Richtung aus dem Blick, nicht aus der Welle)
          float tv=min((hz-w.z)/(abs(v.z)<1e-3?1e-3:v.z),900.), sx=(w.x+v.x*(tv<0.?900.:tv))*.055*2.2+.25*g.x, sc=floor(sx), lit=step(.45,rh(vec2(sc,step(0.,r.z)+5.)))*(.4+.6*rh(vec2(sc,9.)))*smoothstep(.5,.0,abs(fract(sx)-.5)); wall+=warm*mix(near,lit*.55*smoothstep(1.,6.,hp.y)*smoothstep(top+6.,top-4.,hp.y),smoothstep(6.,26.,D)); }
         sky=mix(sky,wall,in1*(1.-smoothstep(240.,760.,tt))*.92); } else { /* Spiegelbild am Teich: Wiesenufer, darüber Baumreihe mit unruhigem Kronenrand und einzelnen Stämmen */ float az=atan(r.x,r.z)*14.+w.x*.03, cr=rn(vec2(az,3.)), h=.10+.13*cr+.05*rn(vec2(az*4.3,7.)); vec3 wood=mix(vec3(.075,.125,.045),vec3(.20,.165,.10),max(uE[14].z,uE[14].y*.7)), lawn=mix(vec3(.17,.24,.08),vec3(.21,.22,.10),uE[14].z); wood*=.75+.5*rn(vec2(az*7.,r.y*38.)); float thin=mix(.94,.72,uE[14].z); vec3 b=mix(sky,wood,thin*smoothstep(h+.05,h-.05,r.y)*(.55+.45*smoothstep(.12,.5,cr+bank*.3))); b=mix(lawn,b,smoothstep(.022,.06,r.y)); b=mix(b,vec3(.52,.57,.64),uE[0].z*.7*smoothstep(h+.05,h-.05,r.y)); b=mix(b,dot(b,vec3(.33))*vec3(.62,.92,1.5),uE[0].x*.8); sky=mix(sky,b*mix(uE[3].y,1.,smoothstep(h-.05,h+.05,r.y)),.95); }
        sky+=vec3(1.,.9,.7)*pow(max(dot(r,sun),0.),320.)*2.6*(1.-.7*uE[0].x)*uE[3].y; if(uE[0].x>.01) for(int i=0;i<int(uE[3].w);i++) sky+=vec3(3.,2.,1.)*uE[0].x*uE[4+i].w*pow(max(dot(r,normalize(uE[4+i].xyz-w)),0.),90.);
        float T=.68*exp(-D*.035)*smoothstep(.0,.2,c0+.09), far=smoothstep(14.,40.,D); T*=(1.-far)*mix(1.,.42,riv); vec3 body=mix(vec3(.085,.150,.110),vec3(.070,.125,.100),riv)+.03*vec3(.6,1.,.5)*sin(w.x*.23)*sin(w.z*.19); body=mix(body,vec3(.085,.105,.112),max(uE[14].z,uE[0].z)*.45); body*=uE[3].y; body=mix(body,dot(body,vec3(.33))*vec3(.62,.92,1.5),uE[0].x*.8); float a=1.-(1.-fr)*T; vec3 c=(sky*fr+body*(1.-fr)*(1.-T))/a; c+=max(crest,0.)*vec3(.16,.18,.17)*uE[3].y;
        c=mix(c,haze,1.-exp(-pow(D*uE[3].x+uE[2].w*.021*min(D,130.)*exp(-max(w.y+26.,0.)*.17),2.))); gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));

/** Teich mit Boden, Böschung und Wasserspiegel; meldet sich bei der Kollision an */
export function buildPonds(polys: number[][][], ys: number[], box: number[], col: Collision, mat: THREE.Material): THREE.Object3D[] {
  const wg = new Geo(), bg = new Geo(), mud = rgb('#8f8a6a');
  for (const [k0, p0] of polys.entries()) { const p = p0.map((r) => r.map((v) => v / 100)), big = ys[k0] < -5, deep = big ? -1.5 : DEEP, sl = big ? 8.7 : 1.9; col.ponds.push(new Pond(p, ys[k0], deep, big ? (x) => x < box[0] + 0.1 || x > box[2] - 0.1 : undefined)); wg.lift = bg.lift = ys[k0]; wg.poly(p, LEVEL, L.glass, WHITE); bg.poly(p, deep, L.soil, mud, 1.5); flank(bg, p, L.soil, 0, 0, 0, -0.03);
    const pd = col.ponds.at(-1)!; for (const r of p) for (let i = 0, n = r.length; i < n; i += 2) { // Böschung unter Wasser
      const at = (k: number): [number, number] => { const a = (k + n - 2) % n, b = (k + 2) % n; let nx = -(r[b + 1] - r[a + 1]), nz = r[b] - r[a]; const l = hyp(nx, nz) || 1; nx /= l; nz /= l; if (pd.shore(r[k] + nx * 0.4, r[k + 1] + nz * 0.4) < 0) { nx = -nx; nz = -nz; } return [r[k] + nx * sl, r[k + 1] + nz * sl]; }, j = (i + 2) % n, a = at(i), b = at(j), A: [number, number, number] = [r[i], -0.02, r[i + 1]], B: [number, number, number] = [r[j], -0.02, r[j + 1]], C: [number, number, number] = [b[0], deep - 0.01, b[1]], D: [number, number, number] = [a[0], deep - 0.01, a[1]]; const up = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]) > 0; up ? bg.quad(A, B, C, D, L.soil, mud, [0, 0, 1, 1]) : bg.quad(B, A, D, C, L.soil, mud, [0, 0, 1, 1]); } }
  if (!wg.i.length) return []; const w = new THREE.Mesh(wg.build(), waterMat()), b = new THREE.Mesh(bg.build(), mat); b.receiveShadow = true; for (const o of [w, b]) o.matrixAutoUpdate = false; return [b, w];
}

/** Tropfen und Staub: ein kleiner Vorrat an Punkten, auf der CPU bewegt */
export class Spray {
  N = 220; private p = new Float32Array(this.N * 3); private v = new Float32Array(this.N * 3); private a = new Float32Array(this.N); private i = 0; private live = 0; points: THREE.Points;
  constructor() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 1)); this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uE }, vertexShader: 'attribute float a; varying float o; void main(){ vec4 q=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=a>0.?clamp(projectionMatrix[1][1]*7./-q.z,1.5,11.):0.; o=min(a*3.,1.); if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'uniform vec4 uE[12]; varying float o; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(vec3(.90,.95,.98)*uE[3].y,o*(.85-d)); }' })); this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 5; }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life = 0.6) { const i = this.i; this.i = (i + 1) % this.N; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.a[i] = life; this.live = Math.max(this.live, life); }
  /** Kranz aus n Tropfen */
  burst(x: number, y: number, z: number, n: number, out: number, up: number) { for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, r = 0.4 + Math.random() * 0.6; this.emit(x + Math.cos(w) * 0.1, y, z + Math.sin(w) * 0.1, Math.cos(w) * out * r, up * (0.5 + Math.random() * 0.7), Math.sin(w) * out * r, 0.35 + Math.random() * 0.4); } }
  update(dt: number) { if (this.live <= 0) { this.points.visible = false; return; } this.live -= dt; this.points.visible = true; for (let i = 0; i < this.N; i++) { if (this.a[i] <= 0) continue; this.a[i] -= dt; this.v[i * 3 + 1] -= 9.81 * dt; for (let k = 0; k < 3; k++) this.p[i * 3 + k] += this.v[i * 3 + k] * dt; } const g = this.points.geometry; g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; }
}
