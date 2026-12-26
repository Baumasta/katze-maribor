// Prüft Sprünge, Kollision, Kartenrand und Durchfahrt ohne Grafikausgabe. Braucht laufendes "npm run dev".
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
import fs from 'node:fs'; fs.mkdirSync('shots', { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(process.env.URL || 'http://localhost:5173/?debug'); await p.waitForFunction(() => window.__g, null, { timeout: 90000 });
const r = await p.evaluate(async () => {
  const g = __g; g.pause = true; const c = g.cat, col = g.city.col, out = [], shots = {}; const map = await __g.city.loadAll();
  const at = (x, z, yaw) => { c.reset(); Object.assign(c, { x, z, yaw, v: 0 }); c.y = c.vis = col.support(x, z, 0.3); g.cam.yaw = yaw; g.rig.first = true; }, run = (n, m = {}) => { for (let i = 0; i < n; i++) g.step(1 / 60, { x: 0, y: 0, lx: 0, ly: 0, ...m, jump: m.jump && i === 0 }); };
  const snap = (n, dx, dy, dz, f = 45) => { g.shot([c.x + dx, c.vis + dy, c.z + dz], [c.x, c.vis + 0.2, c.z], f); shots[n] = g.view.r.domElement.toDataURL('image/jpeg', 0.9); };
  const rep = (n) => out.push(`${n}: x=${c.x.toFixed(2)} z=${c.z.toFixed(2)} y über Gelände=${(c.y - __g.city.col.terrain(c.x, c.z)).toFixed(2)} ${c.mode}`);
  at(8.1, -13.6, Math.PI / 2); run(110, { jump: true, y: 0 }); rep('Mauer vor Nr. 24 (Soll ~0.74)'); snap('mauer', -1.1, 0.35, 0.7);
  let near = map.cars.map((q) => q.map((v, i) => (i < 2 ? v / 100 : v))).sort((a, d) => Math.hypot(a[0] - 3, a[1] + 14) - Math.hypot(d[0] - 3, d[1] + 14))[0];
  at(near[0] + 1.5, near[1], -Math.PI / 2); run(130, { jump: true }); rep('Autodach vom Gehsteig (Soll ~1.45-1.6)'); snap('auto', 1.6, 0.7, 1.4);
  at(near[0] + Math.sin(near[2]) * 3.2, near[1] + Math.cos(near[2]) * 3.2, near[2] + Math.PI); run(100, { jump: true }); rep('Motorhaube (Soll ~0.85-1.0)');
  at(8.1, -13.6, Math.PI / 2); run(120, { y: 1 }); rep('Mauer ohne Sprung (x bleibt < 9)');
  at(5.9, -29.1, Math.PI / 2 + 0.02); run(620, { y: 0.8 }); rep('Durchfahrt Nr. 26 (x > 28)');
  at(11, -18.2, Math.PI / 2); run(150, { y: 0.6 }); rep('Haustür Nr. 24 (x < 13.6)'); at(13.8 + 270, -30, Math.PI / 2); run(900, { y: 1 }); out.push('Kartenrand r=' + Math.hypot(c.x - 13.8, c.z + 18).toFixed(1));
  // Zufallslauf: nie in ein Gebäude geraten, nie steckenbleiben
  let inside = 0, stuck = 0; let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); c.reset(); let lx = c.x, lz = c.z, far = 0; for (let k = 0; k < 900; k++) { g.cam.yaw += (rnd() - 0.5) * 1.6; run(20, { y: 0.5 + rnd() * 0.5, jump: rnd() < 0.15 }); far = Math.max(far, Math.hypot(c.x - lx, c.z - lz)); if (!isFinite(c.x + c.y + c.z)) { out.push('NaN'); break; } for (const b2 of map.buildings) { if (b2.m || c.y > b2.h / 100 - 0.1) continue; let q = false; for (const r of b2.p) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const X = c.x * 100, Z = c.z * 100; if (r[i + 1] > Z !== r[j + 1] > Z && X < ((r[j] - r[i]) * (Z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; } if (q) inside++; } if (k % 30 === 29) { /* größte Entfernung, nicht die am Ende: sonst zählt ein Bogen zurück zum Ausgangspunkt als Hänger */ if (far < 0.6) stuck++; far = 0; lx = c.x; lz = c.z; } } out.push(`Zufallslauf 5 min: im Gebäude ${inside}, steckengeblieben ${stuck}/30`);
  at(8.2, 58, 0.9); run(330); c.idle = 3.3; g.rig.S.lookY = 0; const e = g.rig.eye; const w = [c.x + Math.cos(c.yaw) * e.x + Math.sin(c.yaw) * e.z, c.vis + e.y, c.z + Math.cos(c.yaw) * e.z]; g.shot([w[0] + Math.sin(c.yaw + 0.35) * 0.27, w[1] + 0.02, w[2] + Math.cos(c.yaw + 0.35) * 0.27], [w[0], w[1] - 0.012, w[2]], 36); shots.gesicht = g.view.r.domElement.toDataURL('image/jpeg', 0.92);
  g.cam.fp = false; g.input.onCam(); at(8, -24, Math.PI); g.cam.reset(); run(75, { y: 0.4 }); g.draw(); shots.augen2 = g.view.r.domElement.toDataURL('image/jpeg', 0.9); return { out, shots };
});
console.log(r.out.join('\n')); for (const [n, d] of Object.entries(r.shots)) fs.writeFileSync(`shots/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); await b.close();
