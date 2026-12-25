// Was kostet ein Bild auf "Sehr hoch"? Schaltet Teile einzeln ab und misst die Zeit bis zum fertigen Bild (Software-Rechnung: nur Verhältnisse zählen)
async (g, H) => {
  const v = g.view, r = v.r, gl = r.getContext(), px = new Uint8Array(4), q = +(new URLSearchParams(location.search).get('q') ?? 3); v.auto = false; v.setQuality(q); g.city.level = q;
  const ratio = (d) => { r.setPixelRatio(d); r.setSize(innerWidth, innerHeight, false); }, dpr = [1, 1.35, 1.75, 2.25][q] * 0.35, wait = (ms) => new Promise((f) => setTimeout(f, ms));
  g.city.look(q, true); g.city.since = 1; g.city.look(q, true); for (let i = 0; i < 200 && !g.surf.ready; i++) await wait(100); g.surf.uPh.value = 1;
  const time = (n = 3) => { const a = []; for (let i = 0; i < n; i++) { g.step(1 / 60, { x: 0, y: 0, lx: 0, ly: 0 }); const t = performance.now(); g.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t); } a.sort((x, y) => x - y); return a[n >> 1]; };
  for (const [n, x, z, a] of [['Start', 7.7, -13.2, 2.25], ['Hauptplatz', -470, 688, -2.96]].slice(+(new URLSearchParams(location.search).get('ort') ?? 0)).slice(0, 1)) {
    await H.go(x, z, a, 200); H.run(20); ratio(dpr); time(1); const base = time(5), row = [`${n}: ${base.toFixed(0)} ms, ${(r.info.render.triangles / 1000) | 0}k`], T = (name, on, off) => { on(); time(1); const t = time(); off(); time(1); row.push(`${name} -${(((base - t) / base) * 100).toFixed(0)} %`); };
    T('ohne Schattenlauf', () => (r.shadowMap.autoUpdate = false), () => (r.shadowMap.autoUpdate = true)); const s = v.sun.shadow, sz = s.mapSize.x, set = (m) => { s.mapSize.set(m, m); s.map?.dispose(); s.map = null; };
    if (q > 2) T('Schatten 2048', () => set(2048), () => set(sz));
    T('Auflösung -20 %', () => ratio(dpr * 0.8), () => ratio(dpr)); T('ohne Katze', () => (g.rig.group.scale.setScalar(0.001)), () => g.rig.group.scale.setScalar(1));
    const leaf = g.city.fields.flatMap((f) => f.meshes).filter((o) => o.material.map && o.customDepthMaterial || o.material.alphaTest > 0), old = leaf.map((o) => o.material); T('ohne Laub', () => leaf.forEach((o) => (o.layers.mask = 0)), () => leaf.forEach((o) => (o.layers.mask = 1))); void old;
    T('Stadt ohne Feinheiten', () => { for (const m of [g.city.mat, g.city.mark]) { m.defines.DETAIL = 1; m.needsUpdate = true; } g.city._l = g.city.look; g.city.look = () => {}; }, () => { g.city.look = g.city._l; });
    T('ohne Leben', () => (g.life.group.visible = false), () => (g.life.group.visible = true)); T('ohne Gras', () => (g.city.grass.mesh.visible = g.city.grass.flowers.visible = false), () => (g.city.grass.mesh.visible = g.city.grass.flowers.visible = true));
    H.out.push(row.join('  '));
  }
}
