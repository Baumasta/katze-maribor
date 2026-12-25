import * as THREE from 'three';
/** Gemeinsame Umgebungswerte für ALLE Materialien: E[0] = Nacht, Nässe, Schnee, Regen; E[1] = Himmel oben; E[2] = Himmel am Horizont;
 *  E[3] = Nebeldichte, Helligkeit, Zeit, Zahl der Lampen; E[4..11] = nächste Lampen (Weltlage, Stärke); E[12] = Lage der Katze, Laubdurchblick. Ein flaches Feld, weil three.js Vektoren je Material kopieren würde. */
export const E = new Float32Array(52); E[12] = 0.0021; E[13] = 1;
export const setE = (i: number, x: number, y: number, z: number, w: number) => { E[i * 4] = x; E[i * 4 + 1] = y; E[i * 4 + 2] = z; E[i * 4 + 3] = w; };
export const uE = { value: E };
export const NLAMP = 8, GLOW = 100; // Texturebene + GLOW = leuchtet bei Nacht
const S = THREE.ShaderChunk as Record<string, string>, V = 'uniform vec4 uE[13];\n';
S.common = V + S.common;
// Weltlage und Weltnormale aus den Blickwerten; so braucht kein Material eigene Zusatzdaten
S.lights_lambert_pars_fragment += `
vec3 eP(){ return cameraPosition - vViewPosition*mat3(viewMatrix); }
float eN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }`;
S.lights_lambert_fragment = `
#ifndef NOSNOW
 if(uE[0].z>.005){ vec3 sp=eP(); float up=dot(normal,viewMatrix[1].xyz), n=eN(sp.xz*1.3)*.6+eN(sp.xz*5.1)*.4, k=smoothstep(.1,.75,up)*smoothstep(1.-uE[0].z*1.45,1.25-uE[0].z*1.05,n+.08); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90)*(.93+.1*n),k); }
#endif
` + S.lights_lambert_fragment;
S.lights_fragment_end += `
#ifdef LAMBERT
 if(uE[0].x>.01){ vec3 lp=eP(), ln=normalize(normal)*mat3(viewMatrix), sum=vec3(0.); for(int i=0;i<int(uE[3].w);i++){ vec3 d=uE[4+i].xyz-lp; float q=dot(d,d); if(q>240.) continue; float l=sqrt(q), f=1.-q/240.; sum+=max(dot(ln,d/l),0.)*.85*uE[4+i].w*f*f/(1.+q*.055)+.05*f*uE[4+i].w; } reflectedLight.directDiffuse+=sum*vec3(4.4,3.1,1.7)*uE[0].x*material.diffuseColor; }
#endif`;
S.emissivemap_fragment += '\n#ifndef GLOWS\n totalEmissiveRadiance*=uE[3].y;\n#endif\n';
S.lights_lambert_pars_fragment = '#define LAMBERT\n' + S.lights_lambert_pars_fragment;
for (const k of ['lambert', 'phong', 'standard', 'physical', 'basic', 'depth', 'points']) if ((THREE.ShaderLib as any)[k]) (THREE.ShaderLib as any)[k].uniforms.uE = uE;
// Farbstimmung: Schatten etwas kühler, Lichter etwas wärmer, wenig mehr Kontrast
S.tonemapping_fragment += '\n{ float gl=dot(gl_FragColor.rgb,vec3(.3,.59,.11)); gl_FragColor.rgb*=mix(vec3(.95,.985,1.06),vec3(1.025,1.,.965),smoothstep(.03,.5,gl))*(.955+.075*smoothstep(.0,.35,gl)); }\n';
