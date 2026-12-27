// Automatik ohne Browser prüfen: gedachte Geräte mit fester Rechenzeit je Stufe. Aufruf: node scripts/pruef-automatik.mjs
import { Pace } from '../src/pace.ts';
let bad = 0;
/** cost = ms je Stufe bei voller Auflösung, hz = Anzeige, cap = Mindestbildzeit (Stromsparen), heat(t) = Faktor über die Zeit */
function run(name, cost, { hz = 60, cap = 0, odd = 0, heat = () => 1, start = 2, min = 10, auto = true, strong = false, px = 0.55 } = {}, ok) {
  const p = new Pace(start, auto); p.strong = strong; let t = 0, sw = 0, low = 0, un = 0, steps = 0, n = 0; const log = [[0, start]], v = 1000 / hz; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (t < min * 60000) { const c = Math.max(cap, cost[p.q] * (px * p.k * p.k + 1 - px) * (1 - 0.07 * p.e) * heat(t)) * (0.94 + 0.12 * rnd()) * (n & 1 ? 1 + odd : 1 - odd), d = Math.max(v, hz > 100 ? c : Math.ceil(c / v - 0.08) * v); t += d; n++; if (d > 1000 / 55) low += d; if (d > 20.5) un += d; const q = p.q, i0 = p.i; p.add(d); if (p.i !== i0) steps++; if (p.q !== q) { sw++; log.push([Math.round(t / 1000), p.q]); } }
  const r = { q: p.q, k: +p.k.toFixed(2), sw, steps, un: +(un / t * 100).toFixed(1), low: +(low / t * 100).toFixed(1), log }; const good = ok(r); if (!good) bad++; console.log(good ? 'ok  ' : 'FEHL', name, `Stufe ${r.q} Auflösung ${r.k} Wechsel ${sw} Sprossen ${steps}, unter 55 fps ${r.low} %, unter 50 fps ${r.un} %`, log.map((l) => l.join('s:')).join(' '));
}
run('schnell, 120 Hz', [3, 5, 7, 10], { hz: 120 }, (r) => r.q === 3 && r.sw === 1);
run('schnell, 60 Hz', [3, 5, 7, 10], {}, (r) => r.q === 3 && r.sw === 1);
run('Sehr hoch knapp zu schwer', [6, 9, 13, 24], {}, (r) => r.q === 2 && r.sw <= 7 && r.low < 6);
run('nur Mittel geht', [8, 13, 26, 38], {}, (r) => r.q === 1 && r.sw <= 7 && r.low < 6);
run('Start auf Sehr hoch, zu schwer', [6, 9, 13, 30], { start: 3 }, (r) => r.q === 2 && r.log[1][0] < 10);
run('wird warm', [6, 8, 12, 16], { heat: (t) => (t > 180000 ? 1.7 : 1), min: 15 }, (r) => r.q <= 2 && r.sw <= 7 && r.low < 8);
run('kühlt wieder ab', [6, 8, 12, 15], { heat: (t) => (t > 60000 && t < 200000 ? 1.8 : 1), min: 20 }, (r) => r.q === 3);
run('Stromsparen 30 fps', [6, 9, 13, 16], { cap: 33.4, start: 2 }, (r) => r.q === 2);
run('schwaches Gerät', [30, 45, 60, 90], {}, (r) => r.q === 0);
run('sehr langsam auf Hoch (300 ms)', [60, 140, 300, 420], {}, (r) => r.q === 0 && r.log[1][0] <= 3);
run('überall über 250 ms', [300, 500, 800, 1200], { start: 3 }, (r) => r.q === 0 && r.log.at(-1)[0] < 20);
run('drei lange Bilder alle 20 s', [6, 9, 13, 16], { start: 3, heat: (t) => (t % 20000 < 900 ? 24 : 1) }, (r) => r.q === 3 && r.sw === 0);
run('Schatten in jedem zweiten Bild', [6, 9, 12, 16.4], { start: 3, auto: false, odd: 0.15 }, (r) => r.q === 3 && r.low < 12);
run('Stufe fest, 57 fps bei 120 Hz', [6, 9, 13, 17.6], { hz: 120, start: 3, auto: false }, (r) => r.k > 0.85 && r.low < 8);
run('Stufe fest gewählt', [6, 9, 13, 30], { start: 3, auto: false }, (r) => r.q === 3 && r.sw === 0);
run('eigene Grafikkarte, Ladehänger am Anfang', [2, 3, 5, 8], { start: 3, strong: true, heat: (t) => (t < 4000 ? 3 : 1) }, (r) => r.q === 3 && r.sw === 0);
run('eigene Grafikkarte, zeitweise schwer', [2, 3, 5, 9], { start: 3, strong: true, heat: (t) => (t > 60000 && t < 80000 ? 4 : 1), min: 5 }, (r) => r.q === 3);
run('eigene, aber alte Grafikkarte', [7, 10, 14, 26], { start: 3, strong: true, min: 11 }, (r) => r.q === 2 && r.low < 8);
// Stufe von Hand gewählt: Auflösung und Schonung müssen reichen, rasch und ohne Pendeln
for (const hz of [60, 120]) {
  run(`Sehr hoch fest, 40 fps, ${hz} Hz`, [6, 9, 13, 25], { start: 3, auto: false, hz, px: 0.7 }, (r) => r.q === 3 && r.un < 2 && r.steps < 30);
  run(`Sehr hoch fest, wird nach 3 min warm, ${hz} Hz`, [6, 9, 13, 15.5], { start: 3, auto: false, hz, px: 0.7, min: 20, heat: (t) => 1 + 0.55 * Math.min(1, Math.max(0, t - 180000) / 120000) }, (r) => r.q === 3 && r.un < 2 && r.low < 6 && r.steps < 40);
  run(`Sehr hoch fest, Orte wechseln (leicht/schwer), ${hz} Hz`, [6, 9, 13, 14], { start: 3, auto: false, hz, px: 0.7, min: 15, heat: (t) => (t % 60000 < 30000 ? 1 : 1.35) }, (r) => r.un < 5 && r.steps < 70);
}
run('Stufe fest, Anzeige bei 30 gedeckelt', [6, 9, 13, 16], { start: 3, auto: false, cap: 33.4 }, (r) => r.k === 1);
console.log(bad ? `${bad} Fehler` : 'Automatik in Ordnung'); process.exit(bad ? 1 : 0);
