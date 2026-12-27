import { load, save } from './store';
/** Gerät einschätzen: Obergrenze und Startstufe der Automatik nach Arbeitsspeicher (iPhone/iPad nennen ihn nicht) und Grafikkarte, dazu ein Absturzmerker.
 *  Das Lebenszeichen steht im Sitzungsspeicher des Tabs: Nur wenn DERSELBE Tab neu lädt, ohne vorher Bescheid gegeben zu haben, war es ein Absturz. Schließen, Neuladen, App-Wechsel, zweiter Tab oder ein beendeter Browser zählen nicht.
 *  Am Handy zählt zusätzlich halb, wenn auch ein neuer Tab ein frisches Lebenszeichen vorfindet (App vom Startbildschirm). Gebremst wird am Handy ab einem, am Computer erst ab zwei Abstürzen an einem Tag. */
const n = navigator as any, ua = n.userAgent as string, mem: number | undefined = n.deviceMemory, HOLD = 7 * 864e5;
export const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1), phone = ios || /Android|Mobile/.test(ua);
const tab = { get: () => { try { return +(sessionStorage.getItem('katze.lebt') ?? 0) || 0; } catch { return 0; } }, set: (v: number) => { try { sessionStorage.setItem('katze.lebt', String(v)); } catch { /* privat */ } } };
class Device {
  private less = 0; /** beim letzten Mal abgestürzt */ crashed = false; private base = mem !== undefined ? (mem <= 1 ? 0 : mem <= 2 ? 1 : mem <= 4 ? 2 : 3) : ios ? 2 : 3;
  /** eigene Grafikkarte erkannt */ strong = false;
  constructor() {
    try { localStorage.removeItem('katze.sparsam'); localStorage.removeItem('katze.lebt'); } catch { /* alte Merker zählten zu viel */ }
    const s = load<unknown>('sparsam2', null) as number[] | null; if (Array.isArray(s) && Date.now() - s[1] < HOLD) this.less = Math.max(0, Math.min(3, Math.round(+s[0] || 0)));
    const now = Date.now(), fresh = (v: unknown) => typeof v === 'number' && v > 0 && now - v < 120000 && now >= v, hit = fresh(tab.get()) ? 1 : phone && fresh(load<unknown>('lebt2', 0)) ? 0.5 : 0;
    if (hit) { const o = load<unknown>('sturz', null) as number[] | null, sum = hit + (Array.isArray(o) && now - o[1] < 864e5 ? +o[0] || 0 : 0), on = sum >= (phone ? 1 : 2); save('sturz', [on ? 0 : sum, now]); if (on) { this.crashed = true; this.save(this.less + 1); } } this.beat(false);
  }
  /** Name der Grafikkarte: eigene Karten und Apple-Chips dürfen gleich hoch beginnen */
  see(name: string) { this.strong = !phone && /NVIDIA|GeForce|RTX|GTX|Quadro|Radeon(?: \(TM\))? (?:RX|Pro|HD 7[789]|R9)|\bArc\b.*\b[AB]\d{3}|Apple M\d/i.test(name) && !/SwiftShader|llvmpipe|Basic Render/i.test(name); if (this.strong) this.base = 3; }
  private save(v: number) { this.less = Math.min(3, v); save('sparsam2', [this.less, Date.now()]); }
  /** höchste Stufe der Automatik */ get max() { return Math.max(0, this.base - this.less); }
  /** Stufe beim allerersten Start */ get first() { return Math.min(this.strong ? 3 : this.base < 3 || (phone && mem === undefined) ? 1 : 2, this.max); }
  /** Farbfotos in voller Größe */ get big() { return this.max > 2 && (mem ?? 4) >= 6; }
  /** Grafik ging während des Spiels verloren */ drop() { this.save(this.less + 1); }
  /** Stufe selbst gewählt: nicht mehr bremsen */ free() { this.less = 0; save('sparsam2', [0, 0]); }
  /** Lebenszeichen, solange gespielt wird */ beat(on: boolean) { const v = on ? Date.now() : 0; tab.set(v); if (phone) save('lebt2', v); }
}
export const device = new Device();
