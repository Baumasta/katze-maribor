// Stadtansichten: node scripts/city-shots.mjs name:px,py,pz:tx,ty,tz[:fov] ... (braucht laufendes "npm run dev")
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
import fs from 'node:fs'; fs.mkdirSync('shots', { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 432 } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 700))); p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.slice(0, 500)));
await p.goto(process.env.URL || 'http://localhost:5173/?debug'); const t = Date.now(); await p.waitForFunction(() => window.__g, null, { timeout: 60000 }); console.log('Laden ms', Date.now() - t);
for (const a of process.argv.slice(2)) { const [n, c, d, f] = a.split(':'); await p.evaluate(() => { document.getElementById("menu").hidden = true; }); const i = await p.evaluate(([c, d, f]) => { const g = window.__g; g.pause = true; const fog = g.view.scene.fog; const dn = fog.density; g.view.cam.near = c[1] > 100 ? 5 : 0.03; if (c[1] > 100) { fog.density = 0; g.city.hills.visible = false; } const r = g.shot(c, d, f); fog.density = dn; g.city.hills.visible = true; return { data: document.getElementById('c').toDataURL('image/jpeg', 0.9), calls: r.calls, tris: r.triangles }; }, [c.split(',').map(Number), d.split(',').map(Number), +f || 60]); fs.writeFileSync(`shots/${n}.jpg`, Buffer.from(i.data.split(',')[1], 'base64')); console.log(n, i.calls, i.tris); }
await b.close();
