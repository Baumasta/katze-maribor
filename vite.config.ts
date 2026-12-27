import { defineConfig, Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
// Kartenkacheln werden nachgeladen, je 3 x 3 Kacheln (360 m) in einer Datei: wenige Anfragen, trotzdem kleiner Start
const kachel = (id: string) => { const m = id.match(/tiles\/(-?\d+)_(-?\d+)\.json/); return m ? `karte-${Math.floor(+m[1] / 3) + 9}-${Math.floor(+m[2] / 3) + 9}` : null; };
/** schreibt nach dem Bau sw.js mit der Liste aller Dateien samt Prüfsumme */
const offline = (): Plugin => { let out = 'dist'; return { name: 'offline', apply: 'build', configResolved: (c) => { out = c.build.outDir; }, closeBundle() {
  const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : [p]; }), sum = (b: Buffer | string) => createHash('sha256').update(b).digest('hex').slice(0, 12);
  const list = files(out).map((p) => [relative(out, p).replace(/\\/g, '/'), sum(readFileSync(p))]).filter(([n]) => n !== 'sw.js').sort((a, b) => (a[0] < b[0] ? -1 : 1)), src = readFileSync('src/sw.js', 'utf8');
  writeFileSync(join(out, 'sw.js'), src.replace('__VERSION__', sum(JSON.stringify(list) + src)).replace('__LIST__', () => JSON.stringify(list)));
} }; };
/** Inhaltsregel: nur eigene Dateien. Im privaten Spiel-Link (Bau mit CSP=0) bestimmt der Rahmen selbst */
const rule = (): Plugin => ({ name: 'regel', apply: 'build', transformIndexHtml: () => (process.env.CSP === '0' ? [] : [{ tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'" } }]) });
export default defineConfig({ base: './', plugins: [rule(), offline()], build: { target: 'es2022', license: { fileName: 'lizenzen.md' }, chunkSizeWarningLimit: 2500, rollupOptions: { output: { codeSplitting: { groups: [{ name: kachel, debugName: 'karte', test: /tiles\/.*\.json/ }] } } } } });
