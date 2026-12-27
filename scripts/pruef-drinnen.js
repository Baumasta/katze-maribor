// In Haus, Café und Schule: Einführung, Verstecken und Geschichte vom Menü aus starten (danach draußen am richtigen Ort bzw. mit Hinweis)
async (g, H) => {
  const $ = (i) => document.getElementById(i), run = async (n) => { for (let i = 0; i < n; i++) { g.step(1 / 60, { x: 0, y: 0, lx: 0, ly: 0 }); if (!(i % 20)) await new Promise((r) => setTimeout(r)); } }, c = g.cat;
  for (const id of (new URLSearchParams(location.search).get('raum') ?? 'haus,cafe,schule').split(',')) {
    const go = async () => { await g.enter(false, id); await run(5); if (!g.inner()) H.out.push('nicht drinnen ' + id); };
    await go(); $('bIntro').click(); await run(30); H.out.push(`${id} Einführung: x ${c.x.toFixed(0)} z ${c.z.toFixed(0)} drinnen ${!!g.inner()} im Gebiet ${Math.abs(c.x) < 700 && !(c.x > 360 && Math.abs(c.z) < 20)}`);
    await go(); document.querySelector('[data-page=pgMini]').click(); [...$('miniList').children].find((l) => /Versteck|Hide|Skriv/.test(l.innerHTML))?.querySelector('button').click(); for (let i = 0; i < 300 && $('mini').hidden; i++) await new Promise((r) => setTimeout(r, 100)); await run(330); H.out.push(`${id} Verstecken: läuft ${!$('mini').hidden} bei ${c.x.toFixed(0)}/${c.z.toFixed(0)}`); $('mQuit').click(); await run(5);
    await go(); $('sGo').click(); await run(3); H.out.push(`${id} Geschichte: „${$('note').textContent}“`); await g.leave(); await run(60); H.out.push(`   draußen Anzeige ${!$('hunt').hidden}`); $('sNew').click(); await run(5);
  }
}
