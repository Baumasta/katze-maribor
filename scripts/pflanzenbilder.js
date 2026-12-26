// Pflanzen aus Katzenhöhe, gleiche Stellen: URL=…?debug&name=vor&q=3[&nur=p1,p2]
async (g, H) => {
  const P = new URLSearchParams(location.search), N = P.get('name') || 'neu', q = +(P.get('q') ?? 3), only = P.get('nur')?.split(','); g.view.auto = false; g.view.setQuality(q); g.weather.set('day', 'sun'); g.city.look(q, true); g.city.since = 1; g.city.look(q, true); for (let i = 0; i < 200 && !g.surf.ready; i++) await new Promise((r) => setTimeout(r, 100)); for (let i = 0; i < 40; i++) g.city.look(q, true);
  const T = (await fetch('/src/data/tiles/-2_0.json').then((r) => r.json())).plants ?? [], near = (k, i = 0) => T.filter((p) => p[2] === k || p[3] === k)[i]; void near;
  for (const [n, p, t, f] of [['p1', [3.5, 0.6, -20], [8, 5, -11], 65], ['p2', [-146, 0.4, 12], [-148.6, 0.42, 11], 60], ['p3', [-160, 0.3, 30], [-158, 0.25, 26.5], 55], ['p4', [12.2, 0.75, -15.2], [14, 0.5, -12], 65], ['p5', [88, 0.45, 49.5], [84, 0.7, 52.4], 60], ['p6', [-230, 0.5, -60], [-232, 0.6, -63], 62]]) { if (only && !only.includes(n)) continue; await H.go(p[0], p[2], 0, 130); H.run(40); g.rig.group.visible = false; H.view(`${N}-${n}`, p, t, f); }
}
