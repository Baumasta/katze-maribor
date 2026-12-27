/** Automatik: hält 60 Bilder je Sekunde (greift unter 58 ein). Erst sinkt die Auflösung ein wenig, dann (nur bei „Automatisch“) die Stufe.
 *  Wieder hinauf geht es erst nach ruhigem Lauf; jeder misslungene Versuch verdoppelt die Wartezeit dieser Stufe, daher kein Pendeln.
 *  Ohne Browser prüfbar: scripts/pruef-automatik.mjs */
export const SLOW = 1000 / 58, MAX = 3;
export class Pace {
  /** Auflösung im Verhältnis zum Höchstwert der Stufe */ k = 1; private ms: number[] = []; private sum = 0; private skip = 1; private slow = 0; private calm = 0; private since = 0; private wait = [0, 30, 30, 40].map((s) => s * 1000); private kwait = 8000; private kup = false; private rise = false; private last = 0; private dud = 0; private from = -1; private rest = 0; private first = 0; private pause = 120000; /** überlange Bilder hintereinander und ihre Dauer: einzelne sind Störungen, vier am Stück ein zu schwaches Gerät */ private long = 0; private held = 0;
  /** eigene Grafikkarte: rascher wieder hinauf, Ladehänger am Anfang zählen nicht */ strong = false; private age = 0;
  /** Obergrenze nach Gerät (device.ts) */ max = MAX; q: number; auto: boolean; constructor(q = 2, auto = true) { this.q = q; this.auto = auto; }
  /** Stufe von außen gewählt oder gewechselt */
  set(q: number) { this.q = q; this.k = 1; this.clear(); }
  private clear() { this.ms.length = this.sum = 0; this.skip = 1; this.slow = this.calm = this.since = 0; this.kup = false; }
  /** Bildzeit melden; liefert true, wenn sich Stufe oder Auflösung geändert hat */
  add(dt: number): boolean {
    if (dt > 250) { this.ms.length = this.sum = 0; if (dt > 5000) { this.long = this.held = 0; return false; } /* Handy war weg */ this.held += dt; if (++this.long < (this.strong ? 12 : 4) || this.held < 1100) return false;
      this.long = -4; /* Umbau abwarten */ this.held = 0; if (this.auto && this.q > 0) { this.wait[this.q] = Math.max(this.wait[this.q], 300000); this.q = Math.max(0, this.q - 2); this.k = this.q ? 1 : 0.8; const k = this.k; this.clear(); this.k = k; return true; } if (this.k > 0.68) { this.k = 0.67; this.skip = 1; return true; } return false; } if (this.long > 0) this.long = this.held = 0; else if (this.long < 0) this.long++; this.ms.push(dt); this.sum += dt; const n = this.ms.length; if (n < 45 && (this.sum < 900 || n < 12)) return false;
    const len = this.sum, o = this.ms.sort((a, b) => a - b), c = Math.floor(n * 0.1), f = Math.max(o[n >> 1], o.slice(c, n - c).reduce((a, b) => a + b, 0) / (n - 2 * c)); /* Mittel ohne Ausreißer: der Schattenlauf macht jedes zweite Bild länger, der mittlere Wert allein sieht das nicht */ this.sum = 0; this.ms.length = 0; if (this.skip > 0) { this.skip--; return false; } this.since += len; this.age += len; if (this.rest > 0) { this.rest -= len; return false; }
    if (f > SLOW) { this.calm = 0; if (++this.slow < (this.strong && this.age < 15000 ? 5 : 2)) return false; this.slow = 0;
      // Anzeige gedeckelt (Stromsparen, 30-Hz-Betrieb)? Dann hilft weniger Arbeit nicht: zurück zur Ausgangsstufe und zwei Minuten Ruhe
      if (this.last && f > this.last * 0.96) { if (++this.dud >= 3) { const q = this.from, same = f > this.first * 0.95; this.dud = 0; if (same) { this.last = 0; this.from = -1; this.k = 1; this.clear(); this.rest = this.pause; this.pause = Math.min(this.pause * 3, 1800000); if (q >= 0) this.q = q; return true; } } } else this.dud = 0;
      if (!this.last) { this.from = this.q; this.first = f; } this.last = f;
      if (this.kup) { this.kwait = Math.min(this.kwait * 2, this.strong ? 60000 : 240000); this.kup = false; }
      if ((this.k > 0.87 && f < 22) || ((!this.auto || !this.q) && this.k > 0.68)) { this.k = Math.max(0.67, this.k * Math.max(0.86, Math.min(0.94, Math.sqrt(SLOW * 0.92 / f)))); this.skip = 1; return true; }
      if (this.auto && this.q > 0) { if (this.rise && this.since < 90000) this.wait[this.q] = Math.min(this.wait[this.q] * (this.strong ? 5 : 6), this.strong ? 600000 : 900000); this.rise = false; this.q--; this.k = 1; this.clear(); return true; }
      return false; }
    this.slow = 0; this.last = this.dud = 0; this.calm += len; const air = f < 12.5 ? 0.4 : 1;
    if (this.k < 0.995) { if (this.calm < this.kwait * air) return false; this.calm = 0; this.kup = true; this.k = Math.min(1, this.k * 1.06); this.skip = 1; return true; }
    if (this.auto && this.q < this.max && this.calm > this.wait[this.q + 1] * (this.strong ? 0.4 : air)) { this.q++; this.k = 1; this.clear(); this.skip = 4; /* Umbau der Stadt abwarten */ this.rise = true; return true; }
    return false;
  }
}
