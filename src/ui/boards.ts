import { hyp } from '../util';
import type { Cat } from '../cat/cat';
import type { Progress } from '../game/progress';
import { BOARDS } from '../world/landfine';
import { Key, onLang, t } from '../i18n';
import { load, save, shared } from '../store';
const $ = (id: string) => document.getElementById(id)!;
/** Infotafeln bei den Wahrzeichen: lesen über die Kontexttaste, nachlesen im Sammelbuch. Gelesenes steht in katze.tafeln */
export class Boards {
  private stored() { const v = load<unknown>('tafeln', []); return Array.isArray(v) ? BOARDS.map((b) => b.id).filter((i) => v.includes(i)) : []; }
  read: string[] = this.stored(); private open = ''; private shown = '';
  constructor(private cat: Cat, private prog: Progress) { shared('tafeln', () => { this.read = this.stored(); this.draw(); }); onLang(() => { this.draw(); if (this.open) this.text(this.open); }); }
  /** Tafel in Reichweite */ private at() { const c = this.cat; return BOARDS.find((b) => hyp(b.x - c.x, b.z - c.z) < 1.7 && Math.abs(b.x - c.x) < 1.7); }
  context(): { t: Key; run: () => void } | null { const b = this.open ? undefined : this.at(); return b ? { t: 'aRead', run: () => this.show(b.id) } : null; }
  private text(id: string) { $('sWho').textContent = t(`v_${id}` as Key); $('sText').textContent = t(`x_${id}` as Key); }
  show(id: string) { this.open = id; this.text(id); $('sOk').dataset.t = 'shut'; $('sOk').textContent = t('shut'); $('tale').hidden = false; $('tale').classList.add('board'); if (!this.read.includes(id)) { this.read.push(id); save('tafeln', this.read); this.prog.add(10, `${t('boardNew')} ${this.read.length}/${BOARDS.length}`); this.draw(); } }
  close() { if (!this.open) return; this.open = ''; $('tale').hidden = true; $('tale').classList.remove('board'); }
  update() { if (!this.open) return; const b = BOARDS.find((q) => q.id === this.open)!; if ($('tale').hidden || hyp(b.x - this.cat.x, b.z - this.cat.z) > 3.2) this.close(); }
  reset() { this.read = []; save('tafeln', []); this.draw(); }
  draw() { $('nBoards').textContent = `${this.read.length} / ${BOARDS.length}`; const x = $('boardText'); x.hidden = !this.shown || !this.read.includes(this.shown); if (!x.hidden) x.textContent = t(`x_${this.shown}` as Key); $('kBoards').replaceChildren(...BOARDS.map((b) => { const on = this.read.includes(b.id), e = document.createElement(on ? 'button' : 'span'); e.textContent = on ? t(`v_${b.id}` as Key) : '?'; if (on) { e.setAttribute('aria-pressed', String(this.shown === b.id)); e.onclick = () => { this.shown = this.shown === b.id ? '' : b.id; this.draw(); }; } return e; })); }
}
