// zeichnet die App-Symbole aus public/app/symbol.svg (und einer randlosen Fassung) als PNG
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); } const { chromium } = pw;
const b = await chromium.launch(), p = await b.newPage(), any = readFileSync('public/app/symbol.svg', 'utf8'), mask = any.replace(/rx="112"/g, 'rx="0"').replace('scale(1.04)', 'scale(0.8)');
for (const [n, s, v] of [['symbol-192', 192, any], ['symbol-512', 512, any], ['symbol-rand-512', 512, mask], ['symbol-180', 180, mask]]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px}</style>${v}`); await p.screenshot({ path: `public/app/${n}.png`, omitBackground: true }); }
await b.close();
