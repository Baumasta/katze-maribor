import * as THREE from 'three';
/** Gemeinsame Umgebungswerte für ALLE Materialien: E[0] = Nacht, Nässe, Schnee, Regen; E[1] = Himmel oben; E[2] = Himmel am Horizont; E[1].w = Sturm, E[2].w = Schwaden über der Drau;
 *  E[3] = Nebeldichte, Helligkeit, Zeit, Zahl der Lampen; E[4..11] = nächste Lampen (Weltlage, Stärke); E[12] = Lage der Katze, Laubdurchblick; E[13] = Richtung zur Sonne, Dämmerung (0..1); E[14] = Frühling, Herbst, Winter (season.ts). Ein flaches Feld, weil three.js Vektoren je Material kopieren würde. */
export const E = new Float32Array(60); E[12] = 0.0021; E[13] = 1;
export const setE = (i: number, x: number, y: number, z: number, w: number) => { E[i * 4] = x; E[i * 4 + 1] = y; E[i * 4 + 2] = z; E[i * 4 + 3] = w; };
export const uE = { value: E };
export const NLAMP = 8, GLOW = 100; // Texturebene + GLOW = leuchtet bei Nacht
/* three.js nimmt den ganzen Text von onBeforeCompile als Suchschlüssel (24.000 Zeichen, vielmals je Bild). Stattdessen eine kurze Nummer je verschiedenem Text, einmal ermittelt. */
{ const byText = new Map<string, string>(), byFn = new WeakMap<object, string>(); THREE.Material.prototype.customProgramCacheKey = function () { const f = this.onBeforeCompile; let k = byFn.get(f); if (!k) { const s = f.toString(); k = byText.get(s); if (!k) byText.set(s, (k = 'k' + byText.size)); byFn.set(f, k); } return k; }; }
const S = THREE.ShaderChunk as Record<string, string>, V = 'uniform vec4 uE[15];\n';
/* Instanzen: das freie Feld instanceMatrix[0].w schiebt eine Figur um so viele Meter nach hinten, ohne ihre Lage am Bild zu ändern. So gehen Detailstufen ineinander über, ohne discard. Laub (KIND) rastert stattdessen selbst */
S.project_vertex = S.project_vertex.replace(/mvPosition = instanceMatrix \* mvPosition;/, 'mvPosition = instanceMatrix * mvPosition; mvPosition.w = 1.0;').replace('gl_Position = ', `
#if defined( USE_INSTANCING ) && !defined( KIND )
	if ( instanceMatrix[0].w > 0. && projectionMatrix[2][3] < -.5 ) mvPosition.xyz *= 1. + instanceMatrix[0].w / length( mvPosition.xyz );
#endif
gl_Position = `);
  /* Weicher Schatten mit fünf festen Punkten (gedrehtes Quadrat und Mitte, in beiden Richtungen gleich weit auseinander): three.js verdreht die Punkte je Bildpunkt nach einem regelmäßigen Muster, das lag als feines Gewebe auf Boden und Wänden. Ohne Rauschen und Winkelfunktionen, daher auch billiger */
  { const P = S.shadowmap_pars_fragment, i = P.indexOf('float phi = interleavedGradientNoise( gl_FragCoord.xy )'), j = P.indexOf(') * 0.2;', i), T = (x: number, y: number) => `texture( shadowMap, vec3( shadowCoord.xy + vec2( ${x.toFixed(2)}, ${y.toFixed(2)} ) * radius, shadowCoord.z ) )`; if (i > 0 && j > i) S.shadowmap_pars_fragment = `${P.slice(0, i)}shadow = ( ${[T(0, 0), T(0.62, 0.31), T(-0.31, 0.62), T(-0.62, -0.31), T(0.31, -0.62)].join(' + ')} ${P.slice(j)}`; }
  /* Rand der Schattenkarte: Schatten laufen weich aus statt an einer Kante zu enden */ S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );', 'vec2 rim = abs( shadowCoord.xy - .5 ); return mix( 1.0, shadow, shadowIntensity * ( 1. - smoothstep( .4, .49, max( rim.x, rim.y ) ) ) );');
S.worldpos_vertex = S.worldpos_vertex.replace('worldPosition = instanceMatrix * worldPosition;', 'worldPosition = instanceMatrix * worldPosition; worldPosition.w = 1.0;');
S.common = V + S.common;
// Weltlage und Weltnormale aus den Blickwerten; so braucht kein Material eigene Zusatzdaten
S.lights_lambert_pars_fragment += `
vec3 eP(){ return cameraPosition - vViewPosition*mat3(viewMatrix); }
float eN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }`;
S.lights_lambert_fragment = `
 { float rx=diffuseColor.r-max(diffuseColor.g,diffuseColor.b); if(uE[0].x>.01&&rx>.012){ /* nachts verliert Rot seine Kraft: Dächer und Radwege sonst knallrot */ float l=dot(diffuseColor.rgb,vec3(.45,.4,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l*1.25,l*.92,l*.82),.62*uE[0].x*max(smoothstep(.04,.2,rx),smoothstep(.35,.7,rx/(diffuseColor.r+.01)))*smoothstep(.55,.32,diffuseColor.g/diffuseColor.r)); }
  float gx=diffuseColor.g-max(diffuseColor.r,diffuseColor.b); if(uE[0].x>.01&&gx>0.){ /* ebenso Grün: Rasen und Laub im Dunkeln matt statt giftig */ float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l*.92,l*1.06,l*.9),.5*uE[0].x*smoothstep(.1,.5,gx/(diffuseColor.g+.01))); } }
#ifndef NOSNOW
 if(uE[0].z>.005){ vec3 sp=eP(); float up=dot(normal,viewMatrix[1].xyz), n=eN(sp.xz*1.3)*.6+eN(sp.xz*5.1)*.4, k=smoothstep(.1,.75,up)*smoothstep(1.-uE[0].z*1.45,1.25-uE[0].z*1.05,n+.08), sd=length(vViewPosition);
  float su=0.;
#if NUM_DIR_LIGHTS > 0
  su=smoothstep(.35,2.2,dot(directionalLights[0].color,vec3(.33))); // Sonne: Schnee kühler und ohne Überstrahlen, nur dann blitzt er
#endif
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90)*mix(vec3(1.),vec3(.70,.765,.87),su)*(.93+.1*n)*mix(vec3(.80,.90,1.08),vec3(1.),smoothstep(.15,.95,k)),k);
  if(k>.3&&sd<26.){ // Decke wölbt sich weich über Fugen und Kanten; einzelne Kristalle blitzen beim Vorbeigehen
   vec3 gn=normalize(vNormal); gn*=sign(dot(gn,normal)+1e-4); vec2 q=sp.xz*2.3; float a=eN(q), e=.12; vec2 dr=vec2(eN(q+vec2(e,0.))-a,eN(q+vec2(0.,e))-a)/e; normal=normalize(mix(normal,gn,.72*k)-(viewMatrix*vec4(dr.x,0.,dr.y,0.)).xyz*.30*k*smoothstep(26.,10.,sd));
   if(sd<9.){ vec2 c=floor(sp.xz*170.); float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453), v=fract(h*57.+dot(normalize(vViewPosition),vec3(9.,7.,5.))+c.x*.37); float gl=2.6*su; gl*=clamp(.0075/max(length(fwidth(sp)),1e-4),.12,1.); diffuseColor.rgb*=1.+gl*k*step(.965,h)*smoothstep(.10,.0,abs(v-.5))*smoothstep(9.,2.,sd); } } }
#endif
` + S.lights_lambert_fragment;
S.lights_fragment_end += `
#ifdef LAMBERT
 { // Himmelslicht mit Richtung: Sonnenseite warm, Gegenseite kühl, in der Dämmerung kräftiger
  vec3 wn=normalize(normal)*mat3(viewMatrix); float sd=.5+.5*dot(wn.xz,normalize(uE[13].xz+1e-4)), g=uE[13].w; reflectedLight.indirectDiffuse*=mix(mix(vec3(.92,.97,1.07),vec3(.84,.92,1.20),g),mix(vec3(1.06,1.01,.94),vec3(1.46,1.10,.78),g),mix(sd,.5,abs(wn.y)*.7)); }
 if(uE[0].x>.01){ vec3 lp=eP(), ln=normalize(normal)*mat3(viewMatrix), sum=vec3(0.); for(int i=0;i<int(uE[3].w);i++){ vec3 d=uE[4+i].xyz-lp; float q=dot(d,d); if(q>300.) continue; float l=sqrt(q), f=1.-q/300.; sum+=max(dot(ln,d/l),0.)*.85*uE[4+i].w*f*f/(1.+q*.055)+.05*f*uE[4+i].w; } sum*=vec3(5.4,3.5,1.7)*uE[0].x; /* helle Flächen (Schnee) nicht überstrahlen */ float sb=dot(material.diffuseColor,vec3(.33)), sl=dot(sum,vec3(.33))*sb; reflectedLight.directDiffuse+=sum*material.diffuseColor*mix(1.,.42/(1.+.35*sl),smoothstep(.35,.75,sb)); }
#endif`;
S.emissivemap_fragment += '\n#ifndef GLOWS\n totalEmissiveRadiance*=uE[3].y;\n#endif\n';
S.lights_lambert_pars_fragment = '#define LAMBERT\n' + S.lights_lambert_pars_fragment;
for (const k of ['lambert', 'phong', 'standard', 'physical', 'basic', 'depth', 'points']) if ((THREE.ShaderLib as any)[k]) (THREE.ShaderLib as any)[k].uniforms.uE = uE;
// Dunst wie der Himmel dahinter (fogColor rechnet three.js schon um, daher am Tag die Rohfarbe uE[2], sonst liegt die Ferne heller als der Himmel): Sonnenseite leuchtet warm, Gegenseite kühl; in Bodennähe dichter. three.js mischt den Nebel erst nach der Tonwertkurve, daher hier dieselbe Umrechnung.
S.fog_pars_vertex = S.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFd;');
S.fog_vertex = S.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFd = mvPosition.xyz*mat3(viewMatrix);');
S.fog_pars_fragment = S.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFd;');
S.fog_fragment = `
#ifdef USE_FOG
 { float fd=length(vFd), fq=fogDensity*fd*(1.+.35*exp(-max(cameraPosition.y+vFd.y+26.,0.)*.03)), ff; if(uE[2].w>.01) fq+=uE[2].w*.021*min(fd,130.)*exp(-max(cameraPosition.y+vFd.y+26.,0.)*.17); ff=1.-exp(-fq*fq); if(ff>.003){ vec3 fv=vFd/fd; float fs=max(dot(fv,uE[13].xyz),0.); vec3 fc=mix(uE[2].rgb,fogColor,uE[0].x)*(1.-.10*fs)*(1.-.62*uE[0].x)+vec3(.030,.018,.010)*uE[0].x+vec3(1.,.70,.36)*uE[13].w*fs*fs*fs*.42*(1.-uE[0].x); /* nachts liegt die Ferne vor dunklen Hügeln, nicht vor dem hellen Himmelsrand */ fc*=1.-.62*uE[0].x*smoothstep(.016,.006,fogDensity);
 #ifdef TONE_MAPPING
  fc=toneMapping(fc);
 #endif
  gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(fc,1.)).rgb,ff); } }
#endif
`;
// Farbstimmung: Schatten etwas kühler, Lichter etwas wärmer, wenig mehr Kontrast
S.tonemapping_fragment += '\n{ float gl=dot(gl_FragColor.rgb,vec3(.3,.59,.11)); gl_FragColor.rgb*=mix(vec3(.95,.985,1.06),vec3(1.025,1.,.965),smoothstep(.03,.5,gl))*(.955+.075*smoothstep(.0,.35,gl)); }\n';
