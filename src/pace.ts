/** Bildrate halten: 60 Bilder je Sekunde (greift unter 58 ein, unter 51 sofort). Eine Leiter aus Auflösung und Schonung (nahe Details, Schatten) gilt auf JEDER Stufe,
 *  auch auf einer fest gewählten; nur bei „Automatisch“ sinkt danach auch die Stufe. Hinauf geht es sprossenweise nach ruhigem Lauf, jeder misslungene Versuch
 *  führt genau auf die vorige Sprosse zurück und verdoppelt die Wartezeit, daher kein Pendeln. Ohne Browser prüfbar: scripts/pruef-automatik.mjs */
export const SLOW = 1000 / 58, MAX = 3; const HARD = 19.6;
/** Sprossen: Auflösung im Verhältnis zum Höchstwert der Stufe, Schonung 0–3 (render.ts: EASE) */
export const STEPS: [number, number][] = [[1, 0], [0.94, 0], [0.88, 0], [0.88, 1], [0.81, 1], [0.81, 2], [0.75, 2], [0.69, 3], [0.62, 3]]; const LAST = STEPS.length - 1, SOFT = 3;
export class Pace {
  /** Sprosse */ i = 0; get k() { return STEPS[this.i][0]; } get e() { return STEPS[this.i][1]; }
  /** gleitende Bildzeit */ private flow = 16; get tight() { return this.flow > 18.2; }
  private ms: number[] = []; private sum = 0; private skip = 1; private slow = 0; private calm = 0; private since = 0; private wait = [0, 30, 30, 40].map((s) => s * 1000); private kwait = 8000; private up = false; private rise = false; private last = 0; private dud = 0; private from = -1; private rest = 0; private first = 0; private pause = 120000;
  /** Probe ganz unten: einmal volle Auflösung; ändert sich nichts, ist die Anzeige gedeckelt */ private probe = 0; private low = 0; /** Ruhezeit bis zur nächsten Probe */ private ask = 0;
  /** überlange Bilder hintereinander und ihre Dauer: einzelne sind Störungen, vier am Stück ein zu schwaches Gerät */ private long = 0; private held = 0;
  /** eigene Grafikkarte: rascher wieder hinauf, Ladehänger am Anfang zählen nicht */ strong = false; private age = 0;
  /** Obergrenze nach Gerät (device.ts) */ max = MAX; q: number; auto: boolean; constructor(q = 2, auto = true) { this.q = q; this.auto = auto; }
  /** Stufe von außen gewählt oder gewechselt */
  set(q: number) { this.q = q; this.i = 0; this.last = 0; this.probe = 0; this.clear(); }
  private clear() { this.ms.length = this.sum = 0; this.skip = 2; this.slow = this.calm = this.since = 0; this.up = false; }
  private go(i: number) { i = Math.max(0, Math.min(LAST, i)); if (i === this.i) return false; this.i = i; this.skip = 1; this.slow = 0; return true; }
  /** Bildzeit melden; liefert true, wenn sich Stufe, Auflösung oder Schonung geändert hat */
  add(dt: number): boolean {
    if (dt > 250) { this.ms.length = this.sum = 0; if (dt > 5000) { this.long = this.held = 0; return false; } /* Handy war weg */ this.held += dt; if (++this.long < (this.strong ? 12 : 4) || this.held < 1100) return false;
      this.long = -4; /* Umbau abwarten */ this.held = 0; if (this.auto && this.q > 0) { this.wait[this.q] = Math.max(this.wait[this.q], 300000); this.q = Math.max(0, this.q - 2); this.i = this.q ? 0 : SOFT; this.clear(); return true; } return this.go(LAST); }
    if (this.long > 0) this.long = this.held = 0; else if (this.long < 0) this.long++; this.ms.push(dt); this.sum += dt; this.flow += (Math.min(dt, 60) - this.flow) * 0.12; const n = this.ms.length; if (n < 24 && (this.sum < 400 || n < 8)) return false;
    /* Mittel ohne Ausreißer: der Schattenlauf macht manche Bilder länger, der mittlere Wert allein sieht das nicht */
    const len = this.sum, o = this.ms.sort((a, b) => a - b), c = Math.floor(n * 0.1), f = Math.max(o[n >> 1], o.slice(c, n - c).reduce((a, b) => a + b, 0) / (n - 2 * c)); this.sum = 0; this.ms.length = 0; if (this.skip > 0) { this.skip--; return false; } this.since += len; this.age += len; if (this.rest > 0) { this.rest -= len; return false; }
    if (this.probe) { this.probe = 0; if (f < this.low * 1.1) { this.last = 0; const q = this.from; this.from = -1; if (this.auto && q > this.q) { this.q = q; this.clear(); } this.ask = 0; this.rest = this.pause; this.pause = Math.min(this.pause * 3, 1800000); return true; } this.ask = 900000; return this.go(LAST); }
    if (f > SLOW) { this.calm = 0; const need = this.strong && this.age < 15000 ? 12 : f > HARD ? 2 : 4; if (++this.slow < need) return false; this.slow = 0;
      if (this.up) { this.up = false; this.kwait = Math.min(this.kwait * 2, this.strong ? 60000 : 240000); return this.go(this.i + 1); }
      if (this.auto && this.q > 0) {
        // Anzeige gedeckelt (Stromsparen, 30-Hz-Betrieb)? Dann hilft weniger Arbeit nicht: zurück zur Ausgangsstufe und zwei Minuten Ruhe
        if (this.last && f > this.last * 0.96) { if (++this.dud >= 3) { const q = this.from, same = f > this.first * 0.95; this.dud = 0; if (same) { this.last = 0; this.from = -1; this.i = 0; this.clear(); this.rest = this.pause; this.pause = Math.min(this.pause * 3, 1800000); if (q >= 0) this.q = q; return true; } } } else this.dud = 0;
        if (!this.last) { this.from = this.q; this.first = f; } this.last = f;
        if (this.i < SOFT && f < 22) return this.go(this.i + 1);
        if (this.rise && this.since < 90000) this.wait[this.q] = Math.min(this.wait[this.q] * (this.strong ? 5 : 6), this.strong ? 600000 : 900000); this.rise = false; this.q--; this.i = 0; this.clear(); return true; }
      if (this.i < LAST) return this.go(this.i + (f > 25 ? 4 : f > 20.5 ? 3 : f > 18.3 ? 2 : 1));
      this.ask -= 20000; if (f > 30 && this.ask <= 0) { this.low = f; this.probe = 1; return this.go(0); } this.rest = 20000; return false; }
    this.slow = 0; this.last = this.dud = 0; this.calm += len; const air = f < 12.5 ? 0.4 : 1;
    if (this.up && this.calm > 5000) this.up = false; // Versuch gelungen
    if (this.i) { if (this.calm < this.kwait * air) return false; this.calm = 0; this.up = true; return this.go(this.i - 1); }
    if (this.auto && this.q < this.max && this.calm > this.wait[this.q + 1] * (this.strong ? 0.4 : air)) { this.q++; this.i = 0; this.clear(); this.skip = 9; /* Umbau der Stadt abwarten */ this.rise = true; return true; }
    return false;
  }
}
