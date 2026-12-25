// Schuleingang: vom Gehsteig der Prešernova über den Vorplatz durchs Portal in die Aula und zurück, mehrere Spuren
async (g, H) => {
  const c = g.cat; g.menu(false); g.weather.set('day', 'sun'); await H.go(-7, -56, -Math.PI / 2);
  // Bodenprüfung: Korridor frei von Hindernissen
  const C = g.city.col, bad = []; for (let x = -21.9; x <= -7; x += 0.2) for (let z = -58; z <= -54.8; z += 0.2) { const y = C.ground(x, z); if (C.support(x, z, y + 1.2, 0.12) > y + 0.12) bad.push([+x.toFixed(1), +z.toFixed(1)]); } H.out.push('Hindernisse im Korridor (ohne Kinder): ' + bad.length + ' ' + JSON.stringify(bad.slice(0, 8)));
  const to = async (tx, tz, n, stop) => { for (let i = 0; i < n; i++) { if (stop()) return true; const y = Math.atan2(tx - c.x, tz - c.z); g.cam.yaw = y; g.step(1 / 60, { x: 0, y: 0.6, lx: 0, ly: 0 }); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0)); } return stop(); };
  const door = () => Math.abs(c.z + 56.4) < 0.85 && c.x < -22.35 && c.x > -23.6;
  for (const z of [-54.2, -56.4, -59.5]) { H.at(-7, z, -Math.PI / 2); H.run(3); let ok = await to(-19, -56.4, 1200, () => c.x < -18.7); ok = ok && await to(-23.4, -56.4, 400, door); let r = `von z ${z}: Tür ${ok}`; if (ok) { await g.enter(); r += ` Aula ${!!g.inner()}`; H.run(5); let out = false; const s = g.inner().start; const yw = s.yaw + Math.PI, X = c.x + Math.sin(yw) * 4, Z = c.z + Math.cos(yw) * 4; out = await to(X, Z, 500, () => g.inner().leaving(c)); r += ` Ausgang ${out}`; await g.leave(); H.run(3); r += ` draußen ${c.x.toFixed(1)}/${c.z.toFixed(1)}`; r += ` Gehsteig ${await to(-7, z, 1500, () => c.x < 0 && c.x > -8.2)}`; } H.out.push(r); }
}
