// Höfe: Bilder der zwölf Fundstücke und Ausstattung, Prüfung der Erreichbarkeit. URL=…?debug[&teil=0..2][&name=h][&jahr=summer]
async (g, H) => {
  const U = new URLSearchParams(location.search), T = U.get('teil'), N = U.get('name') || 'hof', q = +(U.get('q') || 3); g.season.set(U.get('jahr') || 'summer'); g.weather.set('day', 'sun'); g.view.auto = false; g.view.setQuality(q);
  for (let i = 0; i < g.nooks.length; i++) { if (T !== null && i % 3 !== +T) continue; const n = g.nooks[i], s = Math.sin(n.a), c = Math.cos(n.a); await H.go(n.x + s * 1.5, n.z + c * 1.5, n.a + Math.PI, 70); H.run(50);
    const y = g.cat.y, C = g.city.col; H.out.push(`${i} ${n.id} ${n.x} ${n.z} Katze ${g.cat.x.toFixed(1)}/${g.cat.z.toFixed(1)} Boden ${(C.support(n.x + s * 1.5, n.z + c * 1.5, y + 1) - C.terrain(n.x, n.z)).toFixed(2)} gefunden ${g.prog.s.nooks?.includes(n.id)}`);
    H.snap(`${N}-${i}`, [n.x + s * 2.6 + c * 0.9, y + 1.0, n.z + c * 2.6 - s * 0.9], [n.x + s * 0.2, y + 0.45, n.z + c * 0.2], 50); H.snap(`${N}-${i}w`, [n.x + s * 9, y + 2.2, n.z + c * 9], [n.x, y + 0.9, n.z], 70); }
}
