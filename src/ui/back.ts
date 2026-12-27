/** Zurück-Taste (Android) und Wischen vom Rand: im Fotomodus und auf Menüseiten eine Ebene zurück, im Spiel öffnet sich das Menü, im Hauptmenü verlässt sie wie gewohnt das Spiel.
 *  Dafür liegt immer genau ein eigener Schritt im Verlauf, solange nicht das Hauptmenü zu sehen ist. Im Rahmen des privaten Links bleibt alles aus. */
const $ = (id: string) => document.getElementById(id)!;
export function initBack(act: { /** Vorschau oder Fotomodus schließen; true = war offen */ photo: () => boolean; menu: () => void; busy: () => boolean }) {
  try { if (window.top !== window || (window as any).claude) return; } catch { return; }
  let set = !!history.state?.katze; const home = () => !$('menu').hidden && !$('pgMain').hidden && $('photo').hidden;
  const arm = () => { if (set || home() || !$('load').hidden) return; set = true; try { history.pushState({ katze: 1 }, ''); } catch { /* gesperrt */ } };
  const see = new MutationObserver(arm); for (const e of [$('menu'), $('photo'), $('load'), ...document.querySelectorAll('#menu>section')]) see.observe(e, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('popstate', (e) => { if (e.state?.katze) { set = true; return; } const was = set; set = false; if (home()) { if (was) history.back(); return; } /* der eigene Schritt ist weg: eine Ebene zurück oder weiter hinaus */ if (!act.busy() && !act.photo()) act.menu(); arm(); });
}
