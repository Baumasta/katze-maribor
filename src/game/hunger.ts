import type { Cat } from '../cat/cat';
import type { City } from '../world/city';
import { GATES } from '../world/doors';
import { load, save } from '../store';
import { onLang, t } from '../i18n';
import { clamp, hyp, smooth, wrapPi } from '../util';
import { Way } from './path';
const $ = (id: string) => document.getElementById(id)!;
/** Spielzeit in s, bis der Napf leer ist */ const FULL = 660, /** höchstens so oft meldet sich der Hunger mit dem Schild */ AGAIN = 240;
/** Fütternapf: sinkt langsam, ist er leer, zeigt die Katze Hunger und ein Schild den Weg nach Hause. Keine Strafe: Hunger ändert nichts am Können der Katze.
 *  Antippen des Napfs öffnet und schließt das Schild jederzeit. Stand in katze.napf */
export class Hunger {
  v = 1; /** Ziel für die kleine Karte, solange das Schild offen ist */ aim: { x: number; z: number } | null = null; /** heim bringen, Töne, Katze miaut */ go = () => {}; sound = (_k: 'meow' | 'belly') => {};
  private open = false; private kept = false; private left = 0; private d0 = 0; private next = 0; private sign = 12; private look = 0; private slow = 0; private path: Way | null = null; private shown = ''; private icon = -1;
  constructor(private city: City, private cat: Cat, private camYaw: () => number, private eye: { x: number; y: number; z: number }) {
    const s = load<unknown>('napf', null) as { v?: unknown } | null; if (s && typeof s.v === 'number' && isFinite(s.v)) this.v = clamp(s.v, 0, 1);
    $('bBowl').onclick = () => { this.open = !this.open; this.kept = this.open; this.slow = 0; if (this.open) this.next = AGAIN; }; $('hGo').onclick = () => { this.shut(); this.go(); }; onLang(() => { this.shown = ''; this.slow = 0; this.icon = -1; });
  }
  get hungry() { return this.v <= 0; }
  store() { save('napf', { v: Math.round(this.v * 1000) / 1000 }); }
  fill() { this.v = 1; this.next = 0; this.sign = 12; this.shut(); this.store(); }
  private shut() { this.open = this.kept = false; this.aim = null; if (!$('home').hidden) $('home').hidden = true; }
  /** run = freies Spiel (kein Minispiel, keine Geschichte, keine Einführung); inside = in einem Raum */
  update(dt: number, run: boolean, inside: boolean) {
    const c = this.cat, b = $('bBowl'); if (b.hidden === run) b.hidden = !run; if (!run) { if (this.open) this.shut(); this.rest(); return; }
    if (!inside && this.v > 0) this.v = Math.max(0, this.v - dt / FULL);
    const k = Math.round(this.v * 20); if (k !== this.icon) { this.icon = k; b.style.setProperty('--f', String(1 - k / 20)); b.classList.toggle('hungry', this.hungry); b.setAttribute('aria-label', `${t('bowl')}: ${t(this.hungry ? 'bowl0' : k > 9 ? 'bowl2' : 'bowl1')}`); }
    if (inside) { if (this.open) this.shut(); this.rest(); return; }
    if (this.hungry) { if ((this.next -= dt) <= 0) { this.next = AGAIN; if (!this.open) { this.open = true; this.kept = false; this.left = 30; this.d0 = 1e9; } this.sign = Math.min(this.sign, 0.6); } this.show(dt); }
    if (!this.open) { if (this.aim) this.shut(); return; }
    const G = GATES[0], X = G.x + Math.sin(G.n) * 1.3, Z = G.z + Math.cos(G.n) * 1.3, d = hyp(X - c.x, Z - c.z); if (this.d0 > 1e8) this.d0 = d;
    /* wer Richtung Heimat läuft, behält das Schild; sonst verschwindet es von selbst */ if (!this.kept && (this.left -= dt) < 0) { if (d < this.d0 - 8) { this.d0 = d; this.left = 30; } else { this.shut(); return; } }
    const to = d < 2.6 ? null : (this.path ??= new Way(this.city)).next(dt, c, X, Z), q = to ?? (d < 2.6 ? { x: G.x, z: G.z } : { x: X, z: Z }); this.aim = { x: G.x, z: G.z };
    $('hArrow').style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(q.x - c.x, q.z - c.z))}rad)`; if ((this.slow -= dt) > 0) return; this.slow = 0.25;
    const m = Math.round(Math.max(d, to?.m && to.m < 1e5 ? to.m : 0)), txt = `${m}|${this.hungry}`; if (txt !== this.shown) { this.shown = txt; $('hText').textContent = t(this.hungry ? 'hungry' : 'homeward'); $('hDist').textContent = d < 4 ? t('hDoor') : this.hungry ? `${t('hungry2')} ${m} m` : `${m} m`; $('hGo').hidden = d < 12; } if ($('home').hidden) $('home').hidden = false;
  }
  private face = false; private rest() { this.look = 0; if (this.face) { this.face = false; this.cat.actor.face = null; } }
  /** man sieht und hört der Katze den Hunger an: Blick herauf, leises Miau, Bauchknurren */
  private show(dt: number) {
    const c = this.cat, calm = c.v < 0.1 && c.mode === 'ground' && !c.actor.k && !c.aloft && c.swim < 0.1; if ((this.sign -= dt) < 0) { this.sign = 50 + Math.random() * 45; if (calm) { this.look = 2.8; c.rig.meow(); this.sound('meow'); } else this.sound('belly'); const b = $('bBowl'); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
    if (this.look <= 0) return; const was = this.look; this.look -= dt; if (was > 1.2 && this.look <= 1.2) this.sound('belly'); if (!calm || this.look <= 0) return this.rest(); const e = c.rig.eye, dx = this.eye.x - e.x, dz = this.eye.z - e.z, k = smooth(2.8, 2.3, this.look) * smooth(0, 0.5, this.look); this.face = c.actor.on = true; c.actor.face = { y: clamp(wrapPi(Math.atan2(dx, dz) - c.yaw), -1.1, 1.1) * k, p: (clamp(Math.atan2(this.eye.y - e.y, hyp(dx, dz)), -0.2, 0.5) + 0.12) * k };
  }
}
