import * as THREE from 'three';
/** Unschärfe im Hintergrund für den Fotomodus: das fertige Bild wird kopiert, die Tiefe in einem zweiten Gang gezeichnet und danach weich verwischt.
 *  Läuft nur im Fotomodus, das Spiel selbst kennt diesen Weg nicht. */
export class Lens {
  /** 0 = aus … 1 = stark */ power = 0; private col: THREE.FramebufferTexture | null = null; private rt: THREE.WebGLRenderTarget | null = null; private flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, fog: false }); private size = new THREE.Vector2(); private hid: THREE.Object3D[] = []; private zero = new THREE.Vector2();
  private U = { c: { value: null as THREE.Texture | null }, d: { value: null as THREE.Texture | null }, px: { value: new THREE.Vector2() }, z: { value: new THREE.Vector4() }, n: { value: 40 } };
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor() {
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.U, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
      varying vec2 u; uniform sampler2D c; uniform highp sampler2D d; uniform vec2 px; uniform vec4 z; uniform float n; // z: nah, fern, Schärfeabstand, größter Kreis in Pixeln
      float dist(vec2 p){ float q=texture2D(d,p).x*2.-1.; return 2.*z.x*z.y/(z.y+z.x-q*(z.y-z.x)); }
      float ring(float s){ return z.w*clamp(max(0.,abs(s-z.z)-.3)/s*1.25,0.,1.); }
      vec3 lin(vec3 a){ return a*a*(.6+.8*a); }
      void main(){ float s0=dist(u), r0=ring(s0), a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832, w=1.; vec3 C=lin(texture2D(c,u).rgb);
        for(float i=.5;i<n;i+=1.){ a+=2.39996; float q=sqrt(i/n)*z.w; vec2 p=u+vec2(cos(a),sin(a))*q*px; float s=dist(p), r=ring(s); if(s>s0) r=min(r,r0*1.8); float k=smoothstep(q-1.2,q+1.2,r); C+=mix(C/w,lin(texture2D(c,p).rgb),k); w+=1.; }
        C/=w; vec3 x=sqrt(max(C,vec3(0.))); for(int i=0;i<3;i++) x-=(lin(x)-C)/max(vec3(.04),1.2*x+2.4*x*x); gl_FragColor=vec4(clamp(x,0.,1.),1.); }` }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; this.scene.add(q);
  }
  /** nach dem normalen Bild aufrufen; focus = Abstand zur Katze in m, fine = Aufnahme statt Vorschau */
  apply(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, focus: number, fine: boolean) {
    if (this.power < 0.02) return; const s = r.getDrawingBufferSize(this.size), w = s.x, h = s.y;
    if (!this.col || this.col.image.width !== w || this.col.image.height !== h) { this.free(); this.col = new THREE.FramebufferTexture(w, h); this.col.minFilter = this.col.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); }
    r.copyFramebufferToTexture(this.col, this.zero); this.hid.length = 0; scene.traverseVisible((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || o.renderOrder >= 1000 || (m && [m].flat().every((q) => q.transparent || !q.depthWrite || !q.colorWrite))) this.hid.push(o); });
    // nur das Netz selbst ausblenden, nicht seine Kinder
    const old = this.hid.map((o) => o.layers.mask); for (const o of this.hid) o.layers.set(31); const sky = scene.background, info = r.autoClear; scene.background = null; scene.overrideMaterial = this.flat; try { r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); } finally { r.setRenderTarget(null); scene.overrideMaterial = null; scene.background = sky; this.hid.forEach((o, i) => (o.layers.mask = old[i])); r.autoClear = info; }
    const U = this.U; U.c.value = this.col; U.d.value = this.rt!.depthTexture; U.px.value.set(1 / w, 1 / h); U.z.value.set(cam.near, cam.far, focus, this.power * Math.min(w, h) * 0.034); U.n.value = fine ? 130 : 44; r.render(this.scene, this.cam);
  }
  free() { this.col?.dispose(); this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.col = this.rt = null; }
}
