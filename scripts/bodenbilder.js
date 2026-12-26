async (g,H)=>{const P=new URLSearchParams(location.search),N=P.get('name')||'neu';g.view.auto=false;g.view.setQuality(3);g.weather.set('day','sun');g.city.look(3,true);g.city.since=1;g.city.look(3,true);for(let i=0;i<200&&!g.surf.ready;i++)await new Promise(r=>setTimeout(r,100));for(let i=0;i<40;i++)g.city.look(3,true);
const V=async(n,x,z,a,d,h,ty,f)=>{await H.go(x,z,a,90);H.run(60);g.rig.group.visible=false;H.view(N+'-'+n,[x-Math.sin(a)*d,h,z-Math.cos(a)*d],[x,ty,z],f)};
await V('b1',6,-11,2.25,1.6,.42,.05,58);await V('b2',9.5,-6.5,1.0,1.4,.4,.05,58);await V('b3',-470,688,-2.9,1.5,.38,.05,58);
let b=null,c=null;for(const f of g.city.kits?.[3]?.fields??[]){};const T=g.city.kits[3].fields;const near=(F)=>{let r=null,q=1e9;for(const L of F.parts.values())for(const e of L)for(let i=0;i<e.n;i++){const d=Math.hypot(e.pos[i*3]+470,e.pos[i*3+2]-688);if(d<q){q=d;r=[e.pos[i*3],e.pos[i*3+2]]}}return r};
b=near(T[0]);c=near(T[1]);if(b)await V('b4',b[0],b[1],.6,1.1,.55,0,50);if(c)await V('b5',c[0],c[1],2.2,1.1,.55,0,50);
g.weather.set('day','rain');await H.go(6,-11,2.25,90);H.run(700);await V('b6',6,-11,2.25,1.8,.42,.12,60)}
