// Selbsttest: Screenshots in Handygröße + Fußgleit-Messung. Braucht laufendes "npm run dev". Aufruf: npm run shots [cat|game|all]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
import fs from 'node:fs'; fs.mkdirSync('shots', { recursive: true });
const what = process.argv[2] || 'all', b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 432 } }); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 900))); p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.slice(0, 400)));
await p.goto(process.env.URL || 'http://localhost:5173/?debug'); await p.waitForFunction(() => window.__g, null, { timeout: 90000 }); await p.evaluate(() => { __g.pause = true; });
const save = async (n) => { const d = await p.evaluate(() => { __g.draw(); return document.getElementById('c').toDataURL('image/jpeg', 0.92); }); fs.writeFileSync(`shots/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); };
if (what === 'cat' || what === 'all') { // Bewegungsphasen von der Seite, als Bogen je Gangart
  const sheet = await p.evaluate(() => {
    const g = __g, cv = document.createElement('canvas'), W = 480, H = 300; const rows = [['Gehen', { y: 0.35 }], ['Trab', { y: 0.72 }], ['Galopp', { y: 1 }], ['Schleichen', { y: 0.4, sneak: true }], ['Sprung', { y: 0, jump: true }], ['Sitzen', { y: 0 }]]; cv.width = W * 4; cv.height = H * rows.length; const c = cv.getContext('2d'); g.view.r.setPixelRatio(1); g.view.r.setSize(W, H, false); g.view.cam.aspect = W / H;
    rows.forEach(([n, o], r) => { g.cat.reset(); Object.assign(g.cat, { x: 8.2, z: 58, yaw: Math.PI }); g.rig.first = true; g.cam.yaw = Math.PI; const i = { x: 0, y: o.y, jump: false, sneak: !!o.sneak, lx: 0, ly: 0 }; const settle = n === 'Sitzen' ? 6 : n === 'Sprung' ? 0.3 : 2; for (let t = 0; t < settle; t += 1 / 60) g.step(1 / 60, i);
      for (let k = 0; k < 4; k++) { if (n === 'Sprung') { const N = [5, 9, 14, 14][k]; for (let q = 0; q < N; q++) g.step(1 / 60, { ...i, jump: k === 0 && q === 0 }); } else if (k) { const T = n === 'Sitzen' ? 0.6 : (0.27 + 0.25 * g.cat.v) / Math.max(0.1, g.cat.v) / 4; g.step(T / 2, i); g.step(T / 2, i); }
        const a = g.cat, d = n === 'Sitzen' ? [[-0.75, 0], [-0.6, -0.55], [0, -0.8], [0.6, 0.55]][k] : [-0.95, 0]; g.shot([a.x + d[0], 0.36 + (n === 'Sprung' ? 0.1 : 0), a.z + d[1]], [a.x, 0.27 + (n === 'Sprung' ? 0.14 : 0), a.z], 36); c.drawImage(g.view.r.domElement, k * W, r * H, W, H); } c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(`${n} v=${g.cat.v.toFixed(2)}`, 10, r * H + 24); });
    g.view.resize(); return cv.toDataURL('image/jpeg', 0.9);
  }); fs.writeFileSync('shots/katze.jpg', Buffer.from(sheet.split(',')[1], 'base64'));
}
if (what !== 'cat') {
  // Spielansichten über die echte Oberfläche
  const ui = async (n) => { await p.evaluate(() => { __g.pause = true; }); await save('_'); await p.evaluate(() => { __g.draw(); const c = document.getElementById('c'), i = new Image(); i.id = 'snap'; i.src = c.toDataURL(); i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.getElementById('snap')?.remove(); c.after(i); return i.decode(); }); await p.screenshot({ path: `shots/${n}.png` }); };
  await p.evaluate(() => { __g.menu(false); __g.cat.reset(); __g.cam.reset(); for (let i = 0; i < 40; i++) __g.step(1 / 60, { x: 0, y: 0, lx: 0, ly: 0 }); }); await ui('start');
  await p.evaluate(() => { for (let i = 0; i < 70; i++) __g.step(1 / 60, { x: 0, y: 0.7, lx: 0, ly: 0 }); }); await ui('lauf');
  await p.evaluate(() => { __g.input.onCam(); for (let i = 0; i < 64; i++) __g.step(1 / 60, { x: 0, y: 0.4, lx: 0, ly: 0 }); }); await ui('augen');
  await p.evaluate(() => { __g.input.onCam(); }); await p.setViewportSize({ width: 432, height: 960 }); await p.evaluate(() => { __g.view.resize(); __g.cat.reset(); __g.cam.reset(); for (let i = 0; i < 30; i++) __g.step(1 / 60, { x: 0, y: 0.6, lx: 0, ly: 0 }); }); await ui('hochformat');
}
// Messung: rutschen Pfoten in der Standphase? Reicht die IK bis zum Boden?
if (what !== 'game') console.log(await p.evaluate(() => { const g = __g, out = []; for (const y of [0.35, 0.72, 1]) { g.cat.reset(); Object.assign(g.cat, { x: 8.2, z: 58, yaw: Math.PI }); g.rig.first = true; g.cam.yaw = Math.PI; for (let i = 0; i < 100; i++) g.step(1 / 60, { x: 0, y, lx: 0, ly: 0 }); let slip = 0, sum = 0, cnt = 0, gap = 0, prev = g.rig.legs.map(() => null); const names = ['hto', 'fto', 'hto', 'fto']; for (let i = 0; i < 120; i++) { g.step(1 / 60, { x: 0, y, lx: 0, ly: 0 }); g.rig.group.updateMatrixWorld(true); g.rig.legs.forEach((l, k) => { const bone = g.rig.bones[g.rig.mesh.skeleton.bones.findIndex((_, q) => q === g.names[names[k] + l.name])], e = bone.matrixWorld.elements; const w = [e[12], e[13], e[14]]; if (!l.swing) { gap = Math.max(gap, Math.abs(w[1] - l.pos.y - 0.013)); if (prev[k]) { const q = Math.hypot(w[0] - prev[k][0], w[2] - prev[k][2]); slip = Math.max(slip, q); sum += q; cnt++; } prev[k] = w; } else prev[k] = null; }); } out.push(`v=${g.cat.v.toFixed(2)} Gleiten/Bild Mittel ${((sum / cnt) * 1000).toFixed(1)} max ${(slip * 1000).toFixed(1)} mm, Abheben max ${(gap * 1000).toFixed(1)} mm`); } return out.join('\n'); }));
await b.close();
