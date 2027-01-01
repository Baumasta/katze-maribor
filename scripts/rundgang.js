// Rundgang mit eigenen Augen: 48 Stellen im ganzen Gebiet aus Katzenhöhe, je Teil 12 Bilder. URL=…?debug&teil=0..3&q=2; Tag, Regen, Abend, Nacht wechseln; neu = 30 weitere Stellen (n00–n29), jahr=summer; art=nacht|nachtregen|regen|schnee = alles in diesem Wetter
async (g, H) => {
  const P = new URLSearchParams(location.search), T = +(P.get('teil') ?? 0), q = +(P.get('q') ?? 2), W = [['day', 'sun'], ['day', 'rain'], ['evening', 'sun'], ['night', 'sun']]; g.view.auto = false; g.view.setQuality(q);
  if (q) { g.city.look(q, true); g.city.since = 1; g.city.look(q, true); for (let i = 0; i < 200 && !g.surf.ready; i++) await new Promise((r) => setTimeout(r, 100)); for (let i = 0; i < 40; i++) g.city.look(q, true); }
  else { g.city.look(0, true); g.city.since = 1; for (let i = 0; i < 200 && !g.surf.korn; i++) { g.city.look(0, true); await new Promise((r) => setTimeout(r, 100)); } for (let i = 0; i < 40; i++) g.city.look(0, true); H.out.push(`Korn ${g.surf.uKo.value}`); } // sonst sieht man die Fassung der ersten Sekunden
  const [X0, Z0, X1, Z1] = g.city.base.box, C = g.city.col; const neu = P.has('neu'), N = neu ? 30 : 48; if (P.get('jahr')) (await import('/src/world/season.ts')).season.set(P.get('jahr')); for (let i = T; i < N; i += 4) {
    const cx = X0 + ((i % 6) + (neu ? 0.95 : 0.5)) / 6 * (X1 - X0) - (neu ? 40 : 0), cz = Z0 + (Math.floor(i / 6) + (neu ? 0.8 : 0.5)) / (neu ? 5 : 8) * (Z1 - Z0); await g.city.ready(cx, cz, 170);
    let b = null, bd = 1e9; for (const L of g.life.people.lines) for (let k = 0; k + 3 < L.length; k += 2) { const d = Math.hypot(L[k] - cx, L[k + 1] - cz); if (d < bd && d < 150 && C.shore(L[k], L[k + 1]) < 0) { bd = d; b = [L[k], L[k + 1], Math.atan2(L[k + 2] - L[k], L[k + 3] - L[k + 1])]; } } const [x, z, a] = b ?? [cx, cz, i];
    // weiteste freie Sicht nahe der Wegrichtung
    let yaw = a, far = 0; for (const o of [0, 0.5, -0.5, 1, -1, 2.2, -2.2, Math.PI]) { let d = 0.4; while (d < 25 && !C.solid(x + Math.sin(a + o) * d, C.terrain(x, z) + 0.6, z + Math.cos(a + o) * d, 0.1)) d += 0.4; if (d > far + 4) { far = d; yaw = a + o; } }
    const w = { nacht: ['night', 'sun'], nachtregen: ['night', 'rain'], regen: ['day', 'rain'], schnee: ['day', 'snow'] }[P.get('art')] ?? W[(i + Math.floor(i / 4)) % 4]; g.weather.set(w[0], w[1]); H.at(x, z, yaw); g.draw(); H.run(150); H.at(x, z, yaw); H.run(4); H.snap(`${P.get('art') ?? (neu ? 'n' : 'r')}${String(i).padStart(2, '0')}`); H.out.push(`${i}: ${x.toFixed(0)},${z.toFixed(0)} ${yaw.toFixed(2)} ${w.join(' ')}`);
  }
}
