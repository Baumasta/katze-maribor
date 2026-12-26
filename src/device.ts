import { load, save } from './store';
/** Gerät einschätzen: Obergrenze und Startstufe der Automatik nach Arbeitsspeicher (iPhone/iPad nennen ihn nicht), dazu ein Absturzmerker: Endet das Spiel, ohne dass die Seite geschlossen oder versteckt wurde, hat meist der Speicher nicht gereicht; dann läuft es beim nächsten Mal eine Stufe sparsamer. */
const n = navigator as any, ua = n.userAgent as string, mem: number | undefined = n.deviceMemory, HOLD = 7 * 864e5;
export const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1);
class Device {
  private less = 0; /** beim letzten Mal abgestürzt */ crashed = false; private base = mem !== undefined ? (mem <= 1 ? 0 : mem <= 2 ? 1 : mem <= 4 ? 2 : 3) : ios ? 2 : 3;
  constructor() { const s = load<unknown>('sparsam', null) as number[] | null; if (Array.isArray(s) && Date.now() - s[1] < HOLD) this.less = Math.max(0, Math.min(3, Math.round(+s[0] || 0))); const l = load<unknown>('lebt', 0); if (typeof l === 'number' && l > 0 && Date.now() - l < 120000) { this.crashed = true; this.save(this.less + 1); } save('lebt', 0); }
  private save(v: number) { this.less = Math.min(3, v); save('sparsam', [this.less, Date.now()]); }
  /** höchste Stufe der Automatik */ get max() { return Math.max(0, this.base - this.less); }
  /** Stufe beim allerersten Start */ get first() { return Math.min(this.base < 3 ? 1 : 2, this.max); }
  /** Farbfotos in voller Größe */ get big() { return this.max > 2 && (mem ?? 4) >= 6; }
  /** Grafik ging während des Spiels verloren */ drop() { this.save(this.less + 1); }
  /** Stufe selbst gewählt: nicht mehr bremsen */ free() { this.less = 0; save('sparsam', [0, 0]); }
  /** Lebenszeichen, solange gespielt wird */ beat(on: boolean) { save('lebt', on ? Date.now() : 0); }
}
export const device = new Device();
