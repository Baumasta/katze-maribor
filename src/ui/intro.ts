import type { Cat } from '../cat/cat';
import type { Collision } from '../collision';
import type { Life } from '../life/life';
import { Key, onLang, t } from '../i18n';
import { wrapPi } from '../util';
const $ = (id: string) => document.getElementById(id)!;
/** Einführung beim ersten Start: fünf Handgriffe zum Mitmachen. Jeder gilt als geschafft, sobald man ihn tut; „Weiter“ überspringt einen, „Überspringen“ alle */
const STEPS = ['walk', 'look', 'jump', 'climb', 'greet'] as const;
export class Intro {
  /** laufender Schritt, -1 = aus */ i = -1; private n = 0; private ok = 0; private greeted = 0; private slow = 0; private to: { x: number; z: number } | null = null; private pc = false; private gone = 0;
  done = () => {}; cheer = () => {};
  constructor(private cat: Cat, private col: Collision, private life: Life, private camYaw: () => number) { onLang(() => { if (this.i >= 0) this.show(); }); $('tNext').onclick = () => { if (this.i >= 0) this.go(this.i + 1); }; $('tSkip').onclick = () => this.go(9); }
  get on() { return this.i >= 0; }
  start() { this.pc = !matchMedia('(pointer:coarse)').matches; this.go(0); }
  /** Seite wurde verlassen (Schnellreise, Innenraum, Spiel): ohne Bemerkung enden */
  stop() { if (this.i < 0) return; this.i = -1; $('tip').hidden = true; }
  greet() { this.greeted++; }
  private go(i: number) { const end = i >= STEPS.length; this.n = this.ok = this.slow = 0; this.greeted = 0; this.to = null; this.gone = 0; if (end) { this.stop(); this.done(); return; } this.i = i; $('tip').hidden = false; this.show(); }
  private show() { const k = STEPS[this.i]; $('tNo').textContent = `${this.i + 1}/${STEPS.length}`; $('tText').textContent = this.ok ? '✓ ' + t('iOk') : t(((k === 'greet' || !this.pc ? 'i_' : 'j_') + k) as Key); $('tip').classList.toggle('ok', this.ok > 0); $('tWay').hidden = true; $('tNext').textContent = t(this.i < STEPS.length - 1 ? 'next' : 'gotIt'); }
  update(dt: number, m: { lx: number; ly: number; jump: boolean }) {
    if (this.i < 0) return; const c = this.cat; if (this.ok > 0) { if ((this.ok -= dt) <= 0) this.go(this.i + 1); return; }
    const k = STEPS[this.i], was = this.n; if (k === 'walk') this.n += c.v * dt / 1.6; else if (k === 'look') this.n += (Math.abs(m.lx) + Math.abs(m.ly)) / 0.9; else if (k === 'jump') { if (c.mode === 'air' && c.vy > 0.5) this.n += dt / 0.08; } else if (k === 'climb') { if (c.aloft) this.n = 1; } else if (this.greeted) this.n = 1;
    if (this.n >= 1 && was < 1) { this.ok = 1.1; this.show(); this.cheer(); return; }
    // Pfeil zum nächsten Kletterbaum bzw. zur nächsten Katze
    if (k !== 'climb' && k !== 'greet') return; this.gone += dt; if ((this.slow -= dt) < 0) { this.slow = 0.5; if (k === 'climb') { const q = this.col.trunk(c.x, c.z, 34); this.to = q ? { x: q.x, z: q.z } : null; } else { let b = 60; this.to = null; for (const s of this.life.cats.list) { const d = Math.hypot(s.x - c.x, s.z - c.z); if (s.on && !this.life.cats.shy(s) && s.st !== 'nap' && d < b) { b = d; this.to = s; } } } }
    const w = $('tWay'), p = this.to; if (w.hidden !== !p) w.hidden = !p; if (p) { const d = `${Math.round(Math.hypot(p.x - c.x, p.z - c.z))} m`; if ($('tDist').textContent !== d) $('tDist').textContent = d; $('tArrow').style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(p.x - c.x, p.z - c.z))}rad)`; }
  }
}
