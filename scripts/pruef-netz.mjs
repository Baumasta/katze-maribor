// Netzausfall beim Nachladen der Kacheln: Zahl der Anfragen, Meldung, Erholung. Braucht "npm run dev".
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } }); let off = false, n = 0;
await p.route(/data\/tiles\/.*\.json/, (r) => { if (off) { n++; return r.abort(); } return r.continue(); });
await p.goto('http://localhost:5173/?debug'); await p.waitForFunction(() => window.__g?.city, null, { timeout: 90000 });
const state = () => p.evaluate(() => { const c = __g.city; return { nah: c.tiles.filter((t) => Math.hypot((t.i + 0.5) * 120 + 461, (t.j + 0.5) * 120 - 690) < 150).map((t) => t.state).join(''), fehl: c.fails, text: document.getElementById('note').textContent }; });
off = true; await p.evaluate(async () => { __g.view.setQuality(0); await __g.city.ready(-461, 690, 90); __g.cat.place(-461, 690, 0); }); await p.waitForTimeout(20000); console.log('ohne Netz 20 s: Anfragen', n, await state());
off = false; for (let i = 0; i < 30; i++) { await p.waitForTimeout(1000); const s = await state(); if (/^3+$/.test(s.nah)) { console.log('Netz wieder da: Stadt steht nach', i + 1, 's', s.nah); break; } if (i === 29) console.log('NICHT erholt', s); }
await b.close();
