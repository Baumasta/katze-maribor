import { defineConfig } from 'vite';
// Kartenkacheln werden nachgeladen, je 3 x 3 Kacheln (360 m) in einer Datei: wenige Anfragen, trotzdem kleiner Start
const kachel = (id: string) => { const m = id.match(/tiles\/(-?\d+)_(-?\d+)\.json/); return m ? `karte-${Math.floor(+m[1] / 3) + 9}-${Math.floor(+m[2] / 3) + 9}` : null; };
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 2500, rollupOptions: { output: { codeSplitting: { groups: [{ name: kachel, debugName: 'karte', test: /tiles\/.*\.json/ }] } } } } });
