import { hyp } from '../util';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Progress } from './progress';
import { NOOKS, NookId } from '../world/courts';
import { relief } from '../world/relief';
import { Key, onLang, t } from '../i18n';
const $ = (id: string) => document.getElementById(id)!;
/** Fundstücke in Höfen und Nebengassen: gefunden, sobald die Katze davor steht; Text dazu im Sammelbuch. Stand in katze.erfolg (nooks) */
export class Nooks {
  private slow = 0; private glint = 0; private shown = ''; cheer = (_big: boolean) => {};
  constructor(private prog: Progress) { onLang(() => this.draw()); this.draw(); }
  has(id: string) { return this.prog.s.nooks.includes(id); }
  /** Punkte für die kleine Karte: gefundene immer, versteckte erst in der Nähe als Fragezeichen */
  marks(x: number, z: number) { return NOOKS.filter((n) => this.has(n.id) || hyp(n.x - x, n.z - z) < 55).map((n) => ({ x: n.x, z: n.z, ask: !this.has(n.id) })); }
  find(id: NookId) { if (this.has(id)) return; const s = this.prog.s.nooks; s.push(id); this.shown = id; this.prog.add(20, `${t('nookNew')} ${t(`q_${id}` as Key)} ${s.length}/${NOOKS.length}`); this.cheer(s.length === NOOKS.length); if (s.length === NOOKS.length) this.prog.add(200, t('nookAll')); this.draw(); }
  update(dt: number, cat: Cat, life: Life) { if ((this.slow -= dt) > 0) return; this.slow = 0.25; this.glint -= 0.25; for (const n of NOOKS) { const s = Math.sin(n.a), c = Math.cos(n.a), d = hyp(n.x + s * 0.5 - cat.x, n.z + c * 0.5 - cat.z); if (d > 24 || this.has(n.id)) continue; const y = relief.h(n.x, n.z); if (this.glint < 0) { this.glint = 1.6; life.fx.burst('star', 2, n.x + s * 0.5, y + 0.9, n.z + c * 0.5, { c: [1, 0.86, 0.4], s: 0.07, v: 0.25, T: 1.2 }); } if (d < 1.7 && Math.abs(cat.y - y) < 1.5) this.find(n.id); } }
  draw() { $('nNooks').textContent = `${this.prog.s.nooks.length} / ${NOOKS.length}`; const x = $('nookText'); x.hidden = !this.shown || !this.has(this.shown); if (!x.hidden) x.textContent = t(`z_${this.shown}` as Key); $('kNooks').replaceChildren(...NOOKS.map((n) => { const on = this.has(n.id), e = document.createElement(on ? 'button' : 'span'); e.textContent = on ? t(`q_${n.id}` as Key) : '?'; if (on) { e.setAttribute('aria-pressed', String(this.shown === n.id)); e.onclick = () => { this.shown = this.shown === n.id ? '' : n.id; this.draw(); }; } return e; })); }
}
