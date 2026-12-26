import { E, setE } from './env';
import { load, save } from '../store';
/** Jahreszeit nach Datum oder gewählt; E[14] = Frühling, Herbst, Winter (0 oder 1) für alle Pflanzen und den Rasen */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'; export type Year = 'auto' | Season;
export const YEARS: Year[] = ['auto', 'spring', 'summer', 'autumn', 'winter'], BY: Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
class Seasons {
  mode: Year = (() => { const v = load<Year>('jahreszeit', 'auto'); return YEARS.includes(v) ? v : 'auto'; })(); now: Season = 'summer'; /** wer sich nach der Jahreszeit richtet */ on: (() => void)[] = [];
  constructor() { this.apply(); setInterval(() => { if (this.mode === 'auto' && BY[new Date().getMonth()] !== this.now) this.apply(); }, 60000); }
  set(m: Year) { this.mode = YEARS.includes(m) ? m : 'auto'; save('jahreszeit', this.mode); this.apply(); }
  apply() { this.now = this.mode === 'auto' ? BY[new Date().getMonth()] : this.mode; setE(14, +(this.now === 'spring'), +(this.now === 'autumn'), +(this.now === 'winter'), 0); void E; for (const f of this.on) f(); }
}
export const season = new Seasons();
