// Rechenzeit je Bild im Software-Rendering, nur zum Vergleich zweier Fassungen (nacheinander messen; Mittel aus zwei Bildern, weil der Schatten nur jedes zweite Mal neu entsteht): URL=…?debug&q=2
async (g, H) => {
  const P = new URLSearchParams(location.search), q = +(P.get('q') ?? 3); g.view.auto = false; g.view.setQuality(q); g.weather.set('day', 'sun'); if (q) { g.city.look(q, true); g.city.since = 1; g.city.look(q, true); for (let i = 0; i < 200 && !g.surf.ready; i++) await new Promise((r) => setTimeout(r, 100)); for (let i = 0; i < 40; i++) g.city.look(q, true); }
  const gl = document.getElementById('c').getContext('webgl2'), px = new Uint8Array(4), out = [];
  for (const [n, x, z, a] of [['pres', 7.7, -13.2, 2.25], ['platz', -470, 688, -2.96], ['park', -146, 12, -1.9], ['lent', -556, 800, 0]].filter((o) => !P.get('ort') || P.get('ort').split(',').includes(o[0]))) { await H.go(x, z, a, 120); H.run(40); const T = []; for (let i = 0; i < 9; i++) { const t = performance.now(); g.draw(); g.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); T.push((performance.now() - t) / 2); } T.sort((a, b) => a - b); out.push(`${n} ${T[0].toFixed(0)}`); }
  H.out.push(`Stufe ${q}: ${out.join('  ')} ms`);
}
