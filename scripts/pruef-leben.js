// Lebendigkeit der Katze: Blick zu Vogel und Maus, Ohren bei Geräuschen, Strecken nach dem Sitzen, Schütteln nach dem Schwimmen
async (g, H) => {
  const c = g.cat, L = g.life, r = c.rig; g.view.auto = false; g.view.setQuality(1); g.weather.set('day', 'sun'); await H.go(-146, 0, 0, 100); L.crowd = 0; L.people.men.length = 0; const run = (n, m = {}) => { for (let i = 0; i < n; i++) g.step(1 / 60, { x: 0, y: 0, lx: 0, ly: 0, ...m }); };
  const att = L.attend; L.attend = () => {}; const snap = (n) => { const a = c.yaw + 0.9; H.view(n, [c.x + Math.sin(a) * 1.05, 0.42, c.z + Math.cos(a) * 1.05], [c.x, 0.18, c.z], 40); };
  run(30); const at = (a, h) => (c.watch = { x: c.x + Math.sin(c.yaw + a) * 4, y: c.y + h, z: c.z + Math.cos(c.yaw + a) * 4 });
  at(0.8, 2.5); run(70); H.out.push(`Vogel links oben: Blick ${r.S.lookY.toFixed(2)} / ${r.S.lookP.toFixed(2)}`); snap('l0'); at(-0.8, 0); run(70); H.out.push(`Maus rechts unten: Blick ${r.S.lookY.toFixed(2)} / ${r.S.lookP.toFixed(2)}`); c.watch = null;
  run(200); const e = r.ears.map((o) => o.rotation.y); c.hear(c.x + Math.sin(c.yaw + 1.2) * 5, c.z + Math.cos(c.yaw + 1.2) * 5); run(12); H.out.push('Ohren gedreht ' + r.ears.map((o, i) => (o.rotation.y - e[i]).toFixed(2)).join(' '));
  let k = 0; while (c.actor.k !== 'stretch' && k++ < 2400) run(1); H.out.push(`Strecken nach ${(k / 60).toFixed(1)} s`); run(80); snap('l1'); run(200); H.out.push('danach ' + c.actor.k + ', Aufnahme der Bewegung: ' + (run(30, { y: 1 }), c.v.toFixed(1)));
  await H.go(-160, 12, 1, 90); L.attend = att; let n = 0, w = 0; for (let i = 0; i < 1500; i++) { run(1, { y: i % 300 < 150 ? 0.4 : 0 }); n++; if (c.watch) w++; if (!isFinite(r.S.lookY)) throw new Error('NaN'); } H.out.push(`Zufall: ${((w / n) * 100).toFixed(0)} % der Zeit ein Tier im Blick`);
}
