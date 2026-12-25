// Schwimmtest: Bildfolge + überall wieder heraus? Braucht laufendes "npm run dev". Aufruf: node scripts/wasser.mjs [bilder|raus]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
import fs from 'node:fs'; fs.mkdirSync('shots', { recursive: true }); const what = process.argv[2] || 'bilder';
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)));
await p.goto(process.env.URL || 'http://localhost:5173/?debug'); await p.waitForFunction(() => window.__g, null, { timeout: 90000 });
const r = await p.evaluate(async (what) => {
  const g = __g; g.pause = true; const c = g.cat, col = g.city.col, out = [], shots = {}; await g.city.ready(-160, 0, what === 'raus' ? 150 : 420); g.cam.fp = false;
  const at = (x, z, yaw) => { c.reset(); Object.assign(c, { x, z, yaw, v: 0 }); c.y = c.vis = Math.max(-0.19, col.support(x, z, 0.3)); g.cam.yaw = yaw; g.rig.first = true; g.cam.reset(); }, run = (n, m = {}) => { for (let i = 0; i < n; i++) g.step(1 / 60, { x: 0, y: 0, lx: 0, ly: 0, ...m, jump: m.jump && i === 0 }); };
  const snap = (n, side, up, fwd, f = 40) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); g.shot([c.x + s * fwd + q * side, c.vis + up, c.z + q * fwd - s * side], [c.x, Math.max(c.vis, -0.1) + 0.16, c.z], f); shots[n] = document.getElementById('c').toDataURL('image/jpeg', 0.92); };
  const P = col.ponds[0];
  if (what === 'bilder') {
    at(-146.5, 0, -Math.PI / 2); let maxY = 0; const log = []; for (let i = 0; i < 300; i++) { run(1, { y: 0.8 }); if (i % 40 === 0) log.push(`${P.shore(c.x, c.z).toFixed(1)}m:${c.vis.toFixed(2)}/v${c.v.toFixed(2)}/s${c.swim.toFixed(1)}`); if (c.swim < 0.05 && P.shore(c.x, c.z) > 0.35 && !shots.waten) snap('waten', 1, 0.3, 0.5); } out.push(log.join(' '));
    snap('schwimm_seite', 0.95, 0.3, 0.1); run(5, { y: 0.8 }); snap('schwimm_schraeg', 0.6, 0.45, 0.8); run(5, { y: 0.8 }); snap('schwimm_hinten', 0.15, 0.6, -1.3, 55); g.step(1 / 60, { x: 0, y: 0.8, lx: 0, ly: 0 }); g.draw(); shots.schwimm_spiel = document.getElementById('c').toDataURL('image/jpeg', 0.92);
    run(20, { jump: true }); out.push('Sprung im Tiefen: ' + c.mode + ' y=' + c.y.toFixed(2)); let t = 0; g.cam.yaw = Math.PI / 2; while (c.inWater && t < 1500) { run(1, { y: 1 }); t++; } out.push('an Land nach ' + (t / 60).toFixed(1) + ' s'); run(20, { y: 0.5 }); let k = 0; while (c.shake <= 0 && k++ < 120) run(1); run(16); snap('schuetteln', 0.9, 0.35, 0.45); run(4); snap('schuetteln2', 0.35, 0.3, 1); run(100); snap('nass', 0.9, 0.35, 0.35); out.push('nass ' + c.wet.toFixed(2)); run(1); at(-144.6, 0, -Math.PI / 2); run(14, { y: 1 }); run(70, { y: 1, jump: true }); snap('platsch', 0.9, 0.5, 0.9);
  } else { // von vielen Stellen im Teich in jede Richtung an Land
    let n = 0, no = 0, worst = 0, s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    while (n < 60) { const x = P.x0 + rnd() * (P.x1 - P.x0), z = P.z0 + rnd() * (P.z1 - P.z0); if (P.shore(x, z) < 0.5) continue; n++; at(x, z, rnd() * 6.28); let t = 0; while (c.inWater !== false || t < 5) { run(1, { y: 1 }); if (++t > 7000) break; } worst = Math.max(worst, t / 60); if (c.inWater || !isFinite(c.x)) { no++; out.push(`nicht heraus ab ${x.toFixed(1)},${z.toFixed(1)} -> ${c.x.toFixed(1)},${c.z.toFixed(1)}`); } }
    out.push(`Ausstieg: ${n - no} von ${n}, längster Weg ${worst.toFixed(0)} s`);
  } return { out, shots };
}, what);
console.log(r.out.join('\n')); for (const [n, d] of Object.entries(r.shots)) fs.writeFileSync(`shots/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); await b.close();
