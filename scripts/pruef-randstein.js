// Im Galopp (9 m/s, 60 Bilder/s) durch die Straßen: Wie nah kommt die Katze an eine Kachel, deren Randsteine und Feinteile noch fehlen? Danach Stufenwechsel im Stand: Feinteile dürfen nie verschwinden. `q`
async (g, H) => {
  const P = new URLSearchParams(location.search), q = +(P.get('q') ?? 2), c = g.city, S = [30, 45, 50, 70][q], wait = (ms) => new Promise((r) => setTimeout(r, ms)); g.pause = true; c.level = q;
  for (const [a, b] of [[[8, -13], [-420, 330]], [[-420, 330], [-60, 700]], [[8, -13], [330, -250]]]) { await c.ready(a[0], a[1], 90); for (let k = 0; k < 400 && c.tiles.some((t) => t.state === 3 && t.fineAt !== 2 && c.dist(t, a[0], a[1]) < S); k++) { c.update(a[0], a[1], 6); await wait(1); }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((L / 9) * 60 / 3); let near = 1e9, late = 0; const t0 = performance.now();
    for (let i = 0; i < n && performance.now() - t0 < 60000; i++) { const f = i / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; for (let k = 0; k < 3; k++) c.update(x, z, 3); await wait(0); let m = 1e9; for (const t of c.tiles) if (t.fineAt !== 2 && !t.fine) m = Math.min(m, c.dist(t, x, z)); near = Math.min(near, m); if (m < S * 0.6) late++; }
    H.out.push(`q${q} ${a} -> ${b}: fehlende Feinteile frühestens in ${near.toFixed(0)} m (Sichtweite ${S} m), ${late} von ${n} Bildern näher als ${(S * 0.6).toFixed(0)} m`); }
  await c.ready(8, -13, 90); let gone = 0; for (const w of [0, 2, 0, 3, q]) { c.level = w; for (let i = 0; i < 60; i++) { c.update(8, -13, 2); await wait(1); if (c.tiles.some((t) => c.dist(t, 8, -13) < 20 && !(t.fine && t.fine.visible))) gone++; } } H.out.push((gone ? '!! ' : '') + `Stufenwechsel: ${gone} Bilder ohne Randsteine`);
}
