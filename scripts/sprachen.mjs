// Startseite in allen drei Sprachen fotografieren (braucht laufendes "npm run dev")
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
import fs from 'node:fs'; fs.mkdirSync('shots', { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([['de-AT', 915, 412], ['en-GB', 412, 915], ['sl-SI', 915, 412]].map(async ([locale, width, height]) => {
  const c = await b.newContext({ locale, viewport: { width, height }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(process.env.URL || 'http://localhost:5173/?debug'); await p.waitForFunction(() => window.__g, null, { timeout: 60000 }); await p.evaluate(() => { __g.pause = true; }); const l = locale.slice(0, 2); await p.screenshot({ path: `shots/lang-${l}.png` });
  const over = await p.evaluate(() => { const m = document.getElementById('menu'); return [document.documentElement.lang, document.title, 'Überlauf', m.scrollHeight - m.clientHeight, 'leer', [...document.querySelectorAll('[data-t]')].filter((e) => !e.textContent.trim()).length].join(' '); });
  const o = l === 'de' ? 'sl' : 'de'; await p.click(`[data-lang=${o}]`); await p.reload(); await p.waitForFunction(() => window.__g); console.log(locale, over, '| nach Wahl + Neuladen:', await p.evaluate(() => document.documentElement.lang)); await c.close();
})); await b.close();
