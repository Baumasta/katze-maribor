// Katze in Bewegung: Bilder je Lage und Messung, wie ruhig Rumpf, Kopf und Schwanz laufen. URL=…?debug[&name=neu]
async (g, H) => {
  const N = new URLSearchParams(location.search).get('name') || 'gang', c = g.cat, rig = g.rig, V = rig.group.position.constructor; g.weather.set('day', 'sun'); g.view.auto = false; g.view.setQuality(3); await H.go(8.2, 58, Math.PI, 90); H.run(20);
  const W = (n) => { rig.group.updateMatrixWorld(true); return new V().setFromMatrixPosition(rig.bones[g.names[n]].matrixWorld); };
  const cam = (n, side, d = 1, h = 0.35) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); H.snap(`${N}-${n}`, [c.x + q * side * d + s * (side ? 0.1 : d), c.vis + h, c.z - s * side * d + q * (side ? 0.1 : d)], [c.x, c.vis + 0.17, c.z], 34); };
  const seq = (name, steps) => { let last = {}, vel = {}, jerk = 0, n = 0, max = 0, wo = ''; for (const [f, m, shot] of steps) for (let i = 0; i < f; i++) { H.run(1, { ...m, jump: m.jump && i === 0 }); for (const k of ['pel', 'che', 'hed']) { const p = W(k).y - c.vis, v = last[k] === undefined ? 0 : p - last[k], a = vel[k] === undefined ? 0 : Math.abs(v - vel[k]); last[k] = p; vel[k] = v; jerk += a; if (a > max) { max = a; wo = k + ' ' + n / 3 + ' ' + c.mode; } n++; } if (shot && i === f - 1) cam(shot[0], ...shot.slice(1)); } H.out.push(`${name}: Ruck im Mittel ${((jerk / n) * 1000).toFixed(2)} mm, größter ${(max * 1000).toFixed(1)} mm je Bild (${wo})`); };
  const at = () => { H.at(8.2, 58, Math.PI); g.cam.yaw = Math.PI; H.run(10); };
  at(); seq('Gehen-Trab-Galopp', [[80, { y: 0.35 }], [60, { y: 0.72 }], [60, { y: 1 }], [70, { y: 0 }]]);
  at(); seq('Kurve', [[70, { y: 1 }], [16, { x: 0.8, y: 0.6 }, ['kurve', 0, -1.3]], [30, { y: 0.7 }]]);
  at(); seq('Sprung', [[50, { y: 0.72 }], [9, { y: 0.72, jump: true }], [12, { y: 0.72 }, ['auf', -1]], [15, { y: 0.72 }, ['ab', -1]], [8, { y: 0.72 }, ['land', -1]], [40, { y: 0.72 }]]);
  at(); seq('Setzen', [[40, { y: 0.35 }], [330, { y: 0 }, ['sitz', -1]], [40, { y: 0.4 }]]);
  // Hang und Stufe
  { const C = g.city.col; let best = [0]; for (let i = 0; i < 9000; i++) { const x = -420 + (i % 100) * 5, z = -860 + Math.floor(i / 100) * 6; if (C.support(x, z, 400, 0.05) > C.terrain(x, z) + 0.2) continue; const s = C.terrain(x, z + 0.5) - C.terrain(x, z - 0.5); if (s > best[0] && s < 0.35) best = [s, x, z]; } if (best[0] > 0.05) { H.out.push('Hang ' + best.map((v) => v.toFixed(2))); await H.go(best[1], best[2], Math.PI / 2, 90); H.run(90, { y: 0 }); cam('quer', 0, 1); H.at(best[1], best[2] + 0.4, Math.PI); g.cam.yaw = Math.PI; H.run(60); cam('hang', -1); } }
  await H.go(8.2, 58, Math.PI, 90); c.wet = 1; for (let i = 0; i < 20; i++) { c.wet = 1; H.run(1); } cam('nass', -1, 0.8); c.wet = 0; g.weather.set('day', 'snow'); g.weather.snap(); c.snow = 0.95; H.run(3); c.snow = 0.95; H.run(1); cam('schnee', -1, 0.8, 0.5);
}
