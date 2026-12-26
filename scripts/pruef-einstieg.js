// Einführung Schritt für Schritt durchspielen, kleine Karte: Ziel, Orte, Abschalten.
async (g, H) => {
  const out = [], $ = (i) => document.getElementById(i), cat = g.cat, m = (o = {}) => ({ x: 0, y: 0, jump: false, sneak: false, lx: 0, ly: 0, ...o }); g.menu(false); await H.go(7.7, -13.2, 0.68);
  const tick = (n, o) => { for (let i = 0; i < n; i++) { const q = typeof o === 'function' ? o(i) : m(o); g.step(1 / 60, q); g.intro.update(1 / 60, q); } }, pic = (n) => { g.cam.update(0.02); g.draw(); g.mmap.last = ''; g.mmap.update(1); };
  const to = (x, z, r) => () => { const a = Math.atan2(x - cat.x, z - cat.z) - g.cam.yaw, d = Math.hypot(x - cat.x, z - cat.z); return d < r ? m() : m({ x: -Math.sin(a) * 0.6, y: Math.cos(a) * 0.6 }); };
  g.intro.start(); const at = () => g.intro.i; out.push('Start ' + at()); tick(200, { y: 0.6 }); tick(80, {}); out.push('nach Laufen ' + at()); tick(40, { lx: 0.03 }); tick(80, {}); out.push('nach Umsehen ' + at()); tick(1, { jump: true }); tick(140, {}); out.push('nach Springen ' + at());
  tick(40, {}); const q = g.intro.to; out.push(`Baum ${q ? Math.hypot(q.x - cat.x, q.z - cat.z).toFixed(1) + ' m' : 'keiner'}, Text „${$('tText').textContent}“ ${$('tDist').textContent}`); pic();
  if (q) { cat.place(q.x + 0.75, q.z, -Math.PI / 2); tick(20, {}); tick(1, { climb: true }); tick(150, {}); } out.push('nach Klettern ' + at() + ' oben ' + cat.aloft); cat.place(7.7, -13.2, 2.25); tick(60, {}); const k = g.intro.to; out.push('Katze ' + (k ? Math.hypot(k.x - cat.x, k.z - cat.z).toFixed(1) + ' m' : 'keine'));
  if (k) { cat.place(k.x + 0.7, k.z, -Math.PI / 2); for (let i = 0; i < 40; i++) { tick(1, {}); g.offer(1 / 60); } if (!$('bAct').hidden) { out.push('Knopf ' + $('bAct').textContent); g.input.onAct(); } tick(120, {}); } out.push('nach Begrüßen ' + at() + ' Feld weg ' + $('tip').hidden);
  g.intro.start(); $('tSkip').click(); out.push('übersprungen ' + (at() === -1)); g.intro.start(); $('tNext').click(); out.push('Weiter -> ' + at()); g.intro.stop();
  g.story.start?.(); g.quests.s.spot = [0, 2]; pic(); out.push('Karte an ' + !$('mmap').hidden); $('oMap').click(); out.push('Karte aus ' + $('mmap').hidden); $('oMap').click(); H.out.push(...out);
}
