import type { City } from '../world/city';
import type { Cat, Move } from '../cat/cat';
import type { Life } from '../life/life';
import type { Progress } from './progress';
import type { ActName } from '../cat/acts';
import { Key, onLang, t } from '../i18n';
import { load, save } from '../store';
import { clamp, damp, wrapPi } from '../util';
/** Tricks: Kreismenü, Freischalten durch Aufgaben, Ablauf der Bewegungen, Kombos mit Punkten und kurzer Zeitlupe */
export const TRICKS = ['beg', 'roll', 'hop', 'paw', 'twist', 'zoom', 'five', 'bal', 'slide', 'flip', 'moon', 'dance'] as const; export type Trick = (typeof TRICKS)[number];
const ICON: Record<Trick, string> = { beg: '🙏', roll: '🔄', hop: '↔️', paw: '🐾', twist: '🌀', zoom: '💨', five: '✋', bal: '⚖️', slide: '🛝', flip: '🤸', moon: '🌙', dance: '🎵' }, PTS: Record<Trick, number> = { beg: 5, roll: 5, hop: 5, paw: 5, twist: 10, zoom: 5, five: 15, bal: 15, slide: 20, flip: 20, moon: 10, dance: 15 }, ACT: Record<Trick, ActName> = { beg: 'tBeg', roll: 'tRoll', hop: 'tHop', paw: 'tPaw', twist: 'tTwist', zoom: 'tRev', five: 'tFive', bal: 'tBal', slide: 'tSlide', flip: 'tFlip', moon: 'tMoon', dance: 'tDance' };
/** Bedingung zum Freischalten; Text dazu: u_<Name> */
const NEED: Record<Trick, (p: Progress) => boolean> = { beg: () => true, roll: () => true, hop: () => true, paw: (p) => p.s.finds.includes('pet'), twist: (p) => p.total >= 3, zoom: (p) => p.s.finds.includes('nip'), five: (p) => p.s.finds.includes('school'), bal: (p) => p.s.finds.length >= 4, slide: (p) => p.s.finds.length >= 8, flip: (p) => p.total >= 10, moon: (p) => p.s.finds.includes('piano'), dance: (p) => p.s.finds.includes('guitar') };
const $ = (id: string) => document.getElementById(id)!;
export class Tricks {
  on: Trick | null = null; open = false; /** Zeitfaktor (Zeitlupe) */ scale = 1; combo = 0; slow = load<boolean>('zeitlupe', true) !== false; private sl = 0; private last: Trick | null = null; private left = 0; private next: Trick | null = null; private T = 0; private was: Cat['mode'] = 'ground'; private flag = false; private way = 0; private vel = 0; private side = 1; private ax = 0; private slip = 0; private check = 0; private hint = ''; private beat = 0; private lost = 0;
  /** von main.ts belegt */ note = (_s: string) => {}; snd = (_k: 'boing' | 'soft' | 'pop' | 'clack' | 'rasp') => {}; music = (_on: boolean) => {}; cheer = (_big: boolean) => {}; look = (_yaw: number) => {};
  constructor(private city: City, private cat: Cat, private life: Life, private prog: Progress) {
    const ring = $('tricks'); $('bTrick').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.show(!this.open); }); ring.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const b = (e.target as HTMLElement).closest<HTMLElement>('[data-trick]'); if (!b) return this.show(false); this.pick(b.dataset.trick as Trick); }); onLang(() => this.draw());
    const o = $('oSlow') as HTMLInputElement; o.checked = this.slow; o.onchange = () => { this.slow = o.checked; save('zeitlupe', this.slow); };
  }
  has(k: Trick) { return this.prog.s.tricks.includes(k) || NEED[k](this.prog); }
  show(on: boolean) { this.open = on; this.hint = ''; $('tricks').hidden = !on; $('bTrick').classList.toggle('on', on); $('bTrick').setAttribute('aria-expanded', String(on)); if (on) this.draw(); }
  private pick(k: Trick) { if (!this.has(k)) { this.hint = `${t(('k_' + k) as Key)}: ${t(('u_' + k) as Key)}`; this.draw(); return; } this.show(false); this.start(k); }
  private draw() {
    const n = TRICKS.length, r = $('tricks').firstElementChild as HTMLElement; r.replaceChildren(...TRICKS.map((k, i) => { const b = document.createElement('button'), a = (i / n) * Math.PI * 2 - Math.PI / 2, on = this.has(k), e = document.createElement('i'), s = document.createElement('span'); b.dataset.trick = k; b.tabIndex = -1; b.className = on ? '' : 'lock'; b.style.setProperty('--x', Math.cos(a).toFixed(4)); b.style.setProperty('--y', Math.sin(a).toFixed(4)); e.textContent = on ? ICON[k] : '🔒'; s.textContent = t(('k_' + k) as Key); b.append(e, s); return b; }));
    const p = document.createElement('p'); p.textContent = this.hint || `${t('tricks')}\n${TRICKS.filter((k) => this.has(k)).length} / ${n}`; r.append(p);
  }
  /** Trick beginnen; läuft noch einer, wird er vorgemerkt */
  start(k: Trick): boolean {
    const c = this.cat, C = this.city.col; if (this.on || c.actor.lock) { this.next = k; return false; } if (c.mode !== 'ground' || c.onTree || c.swim > 0.1 || c.inWater || c.nest || c.shake > 0) { if (c.mode === 'air' || c.mode === 'land') { this.next = k; this.lost = 1.2; } else this.note(t('tNot')); return false; }
    this.flag = false; this.way = 0; this.T = 0; this.vel = 0; this.side = Math.random() < 0.5 ? 1 : -1; let al: Cat['align'] = null;
    if (k === 'flip') { const w = this.wall(); if (!w) { this.note(t('tWall')); return false; } al = w; }
    if (k === 'bal' || k === 'slide') { const a = this.axis(k === 'slide'); if (a === null) { this.note(t('tRail')); return false; } this.ax = a; if (k === 'slide' && !this.ahead(0.5)) { this.note(t('tRail')); return false; } }
    if (k === 'five' && !this.life.inside && !this.life.people.call(c)) { this.note(t('tMan')); return false; } if (k === 'five' && this.life.inside) { this.note(t('tMan')); return false; }
    if (!c.act(ACT[k])) return false; if (al) c.align = al; this.on = k; if (k === 'dance') this.music(true); return true;
  }
  /** Wand vor der Katze: Platz davor mit Blick zur Wand */
  private wall() { const c = this.cat, C = this.city.col; for (let a = 0; a <= 1.2; a += 0.2) for (const s of [1, -1]) { const w = c.yaw + a * s, x = Math.sin(w), z = Math.cos(w); for (let d = 0.2; d < 1.05; d += 0.05) { const X = c.x + x * d, Z = c.z + z * d; if (!C.solid(X, c.y + 0.42, Z, 0.03)) continue; if (!C.solid(X + x * 0.06, c.y + 0.8, Z + z * 0.06, 0.03)) break; const p = { x: X - x * 0.08, z: Z - z * 0.08 }, q = { ...p }; if (!C.push(q, 0.3, c.y + 0.4, 0.05, 0.3)) break; const n = Math.atan2(q.x - p.x, q.z - p.z), g = 0.56, ax = p.x + Math.sin(n) * g, az = p.z + Math.cos(n) * g, b = { x: ax + Math.sin(n) * 0.75, z: az + Math.cos(n) * 0.75 }; if (C.push(b, 0.14, c.y, 0.24) || Math.abs(C.support(ax, az, c.y + 0.3, 0.05) - c.y) > 0.12) break; return { x: ax, z: az, yaw: wrapPi(n + Math.PI) }; } } return null; }
  /** Zaun oder Geländer unter den Pfoten: Richtung, beim Rutschen bevorzugt bergab */
  private axis(down: boolean, near = 9, from = this.cat.yaw) { const c = this.cat, C = this.city.col; if (C.rail(c.x, c.z, c.y - 0.06, c.y + 0.06) === null) return null; let b: number | null = null, bv = -1e9; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, off = Math.abs(wrapPi(a - from)); if (off > near) continue; let n = 0, h = c.y; for (const d of [0.12, 0.25, 0.4, 0.55]) { const r = C.rail(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, h - 0.24, h + 0.24); if (r === null) break; h = r; n++; } if (n < 2) continue; const v = n - off * 0.25 + (down ? (c.y - h) * 12 : 0); if (v > bv) { bv = v; b = a; } } return b; }
  private ahead(d: number) { const c = this.cat; return this.city.col.rail(c.x + Math.sin(this.ax) * d, c.z + Math.cos(this.ax) * d, c.y - 0.4, c.y + 0.3) !== null; }
  /** auf dem Geländer entlang: Schritt ds, in der Mitte halten; false = Ende */
  private along(ds: number) {
    const c = this.cat, C = this.city.col, look = 0.1; let sx = Math.sin(this.ax), sz = Math.cos(this.ax); const at = (o: number, f: number) => C.rail(c.x + sx * f + sz * o, c.z + sz * f - sx * o, c.y - 0.3, c.y + 0.25); let a = 9, b = -9, h: number | null = null; for (let o = -0.1; o <= 0.101; o += 0.02) { const r = at(o, look); if (r !== null) { a = Math.min(a, o); b = Math.max(b, o); h = r; } }
    if (h === null) { const n = this.axis(false, 1.75, this.ax); if (n === null || Math.abs(wrapPi(n - this.ax)) < 0.1) return false; this.ax = n; sx = Math.sin(n); sz = Math.cos(n); a = b = 0; }
    const m = clamp((a + b) / 2, -0.03, 0.03); if (Math.abs(m) > 0.004 && this.on) this.ax = wrapPi(this.ax + m * 0.6); c.x += sx * ds + sz * m * 0.3; c.z += sz * ds - sx * m * 0.3; const y = C.rail(c.x, c.z, c.y - 0.3, c.y + 0.25); if (this.on === 'slide') { let s = 0, n = 0; for (let f = -0.24; f <= 0.241; f += 0.06) { const r = C.rail(c.x + sx * f, c.z + sz * f, c.y - 0.45, c.y + 0.45), q = C.rail(c.x - sx * f, c.z - sz * f, c.y - 0.45, c.y + 0.45); if (r !== null && q !== null) { s += r; n++; } } if (n) c.y = damp(c.y, s / n, 40, 1 / 60); } else if (y !== null) c.y = y; c.yaw = wrapPi(c.yaw + wrapPi(this.ax - c.yaw) * 0.25); this.way += ds; return true;
  }
  /** Eingaben anpassen, solange ein Trick die Katze führt */
  move<M extends Move>(m: M): M { if (this.on === 'bal') return { ...m, x: 0, y: this.T > 0.4 ? 0.3 : 0, jump: false, climb: false, sneak: false }; if (this.on === 'moon') return { ...m, x: 0, y: 0.38, jump: false, climb: false, sneak: false }; return m; }
  /** Laufrichtung statt der Kamera, solange der Trick führt */
  get yaw() { return this.on === 'bal' ? this.ax : this.on === 'moon' ? this.cat.yaw : null; }
  private stop = { x: 0, z: 0, y: 0 };
  /** vor der Bewegung der Katze; m = Eingabe des Spielers */
  before(dt: number, m: Move) {
    const c = this.cat, k = this.on, A = c.actor; if (!k) return; this.T += dt; const T = this.T, fx = this.life.fx, sx = Math.sin(c.yaw), cz = Math.cos(c.yaw), dust = (n: number) => fx.burst('dust', n, c.x, c.vis + 0.03, c.z, { c: [0.78, 0.74, 0.66], s: 0.16, v: 0.5, r: 0.16, T: 0.7, a: 0.45 });
    if (k === 'flip') { if (T > 0.2 && !this.flag && c.mode === 'ground') { this.flag = true; c.hop(3.0, 1.9); this.vel = 1; } else if (this.vel === 1 && T > 0.39) { this.vel = 2; c.vy = 3.35; c.airV = c.v = -1.35; this.snd('soft'); fx.burst('dust', 6, c.x + sx * 0.25, c.y + 0.35, c.z + cz * 0.25, { c: [0.8, 0.77, 0.7], s: 0.12, v: 0.3, T: 0.5, a: 0.5 }); this.lag(0.5); } }
    else if (k === 'twist') { if (T > 0.2 && !this.flag) { this.flag = true; c.hop(3.35, clamp(c.v, 0, 1.4)); this.lag(0.45); } }
    else if (k === 'hop') { const p = (T - 0.25) / 0.36, h = p > 0 && p < 5 ? Math.abs(Math.sin(p * Math.PI)) : 0; if (h > 0) c.shift(cz * this.side * 0.85 * h * dt, -sx * this.side * 0.85 * h * dt); if (p > 0 && p < 5.05 && Math.floor(p) !== this.way) { this.way = Math.floor(p); this.snd('soft'); if (this.way === 3) this.side *= -1; } }
    else if (k === 'roll') { if (T > 0.15 && T < 1.2) c.shift(-cz * 0.52 * dt, sx * 0.52 * dt); if (T > 0.6 && !this.flag) { this.flag = true; this.snd('soft'); dust(5); } }
    else if (k === 'zoom') { if (T > 0.7 && !this.flag) { this.flag = true; c.zoom = 9; dust(16); this.snd('rasp'); } else if (!this.flag && (this.beat -= dt) < 0) { this.beat = 0.09; dust(1); } }
    else if (k === 'five') { const w = this.life.people.guest; if (w) c.yaw = wrapPi(c.yaw + clamp(wrapPi(Math.atan2(w.x - c.x, w.z - c.z) - c.yaw), -4 * dt, 4 * dt)); if (A.k === 'tFive' && this.life.people.hand && T > 0.5) { A.start('tClap'); this.flag = true; this.T = 0; this.snd('pop'); fx.burst('star', 12, c.x + sx * 0.22, c.vis + 0.45, c.z + cz * 0.22, { c: [1, 0.82, 0.3], s: 0.1, v: 0.9, r: 0.08, T: 0.9 }); } }
    else if (k === 'bal') { if (Math.hypot(m.x, m.y) > 0.2 && T > 0.5 && m.y < -0.3) return this.done(this.way > 1.2); if (m.jump) { const w = this.way; A.start(null); c.hop(2.4, 1.2); return this.done(w > 1.2); } }
    else if (k === 'slide') { c.held = true; if (T > 0.25) { const h0 = c.y; this.vel = damp(this.vel, clamp(1.9 + this.slip * 2.2, 1.2, 3.4), 2.5, dt); if (m.jump || !this.along(this.vel * dt)) { A.start(null); c.hop(2.3, Math.max(1.4, this.vel * 0.8)); return this.done(this.way > 0.8); } if (dt > 0) this.slip = damp(this.slip, (h0 - c.y) / dt / Math.max(0.5, this.vel), 9, dt); A.tilt = -Math.atan(clamp(this.slip, -0.8, 0.8)); if ((this.beat -= dt) < 0) { this.beat = 0.07; fx.emit('spark', c.x - sx * 0.12, c.vis + 0.02, c.z - cz * 0.12, { c: [1, 0.85, 0.4], s: 0.05, T: 0.4, v: [(Math.random() - 0.5) * 0.4, 0.4, (Math.random() - 0.5) * 0.4], g: 2 }); } } }
    else if (k === 'dance') { if ((this.beat -= dt) < 0) { this.beat = 0.5; fx.emit('note', c.x + (Math.random() - 0.5) * 0.5, c.vis + 0.35, c.z + (Math.random() - 0.5) * 0.5, { c: ([[0.95, 0.4, 0.5], [0.4, 0.65, 1], [1, 0.8, 0.3], [0.5, 0.85, 0.5]] as [number, number, number][])[Math.floor(Math.random() * 4)], s: 0.11, T: 1.4, v: [0, 0.35, 0] }); } }
    this.stop.x = c.x; this.stop.z = c.z; this.stop.y = c.y;
  }
  /** nach der Bewegung der Katze */
  after(dt: number) {
    const c = this.cat, A = c.actor, k = this.on;
    if (k === 'moon' && A.k === 'tMoon') { const dx = c.x - this.stop.x, dz = c.z - this.stop.z; if (!c.shift(-2.3 * dx, -2.3 * dz)) this.lost += dt; }
    if (k === 'bal' && A.k === 'tBal') { const s = Math.hypot(c.x - this.stop.x, c.z - this.stop.z); c.x = this.stop.x; c.z = this.stop.z; c.y = this.stop.y; if (c.mode !== 'ground') c.mode = 'ground'; if (!this.along(s)) { A.start(null); c.hop(2.2, 1.3); this.done(this.way > 1.2); return; } if (this.way > 6) { this.done(true); return; } }
    if ((k === 'flip' || k === 'twist') && this.flag && this.was === 'air' && c.mode === 'land') { c.v = 0; this.snd('soft'); this.life.fx.burst('dust', 8, c.x, c.y + 0.03, c.z, { c: [0.78, 0.74, 0.66], s: 0.15, v: 0.4, r: 0.14, T: 0.6, a: 0.45 }); } this.was = c.mode;
    if (k && !A.k && this.on) { const ok = k === 'five' || k === 'flip' || k === 'zoom' ? this.flag : k === 'slide' || k === 'bal' ? this.way > 1 : this.T > 0.8; if (c.mode !== 'air') this.done(ok); }
    if (!this.on && this.next && !A.lock) { if (c.mode === 'ground') { const n = this.next; this.next = null; this.start(n); } else if ((this.lost -= dt) < -3) this.next = null; }
    if (this.combo && !this.on && (this.left -= dt) < 0) { this.combo = 0; this.last = null; $('combo').hidden = true; }
    if (this.sl > 0) this.sl -= dt; this.scale = damp(this.scale, this.sl > 0 ? 0.32 : 1, 14, dt);
    if ((this.check -= dt) < 0) { this.check = 1.5; for (const q of TRICKS) if (!this.prog.s.tricks.includes(q) && NEED[q](this.prog)) { this.prog.s.tricks.push(q); this.prog.keep(); if (!['beg', 'roll', 'hop'].includes(q)) { this.note(`${t('newTrick')} ${t(('k_' + q) as Key)}`); this.cheer(false); break; } } }
  }
  /** kurze Zeitlupe, nur in einer laufenden Kombo */
  private lag(s: number) { if (this.slow && this.combo >= 1) this.sl = s * 0.5; }
  private done(ok: boolean) {
    const k = this.on!, c = this.cat; this.on = null; c.held = false; this.vel = this.slip = 0; if (k === 'dance') this.music(false); if (c.actor.k === ACT[k]) c.actor.start(null); this.life.people.call(null); if (!ok) return; const same = this.last === k; this.combo = same ? 1 : Math.min(this.combo + 1, 9); this.last = k; this.left = 6; const x = Math.min(5, this.combo), n = Math.round((PTS[k] * x) / (same ? 2 : 1)); this.prog.add(Math.max(1, n), t(('k_' + k) as Key) + (x > 1 ? `  ×${x}` : '')); $('combo').hidden = this.combo < 2; $('combo').textContent = `${t('combo')} ×${x}`; if (this.combo >= 2) { this.cheer(this.combo >= 4); this.life.fx.burst('star', 5 + 2 * x, c.x, c.vis + 0.3, c.z, { c: [1, 0.8, 0.25], s: 0.09, v: 0.9, r: 0.2, T: 0.9 }); }
  }
  /** abbrechen (Menü, Schnellreise, Fotomodus) */
  reset() { if (this.on) { const c = this.cat; if (this.on === 'dance') this.music(false); if (c.actor.k === ACT[this.on]) c.actor.start(null); c.held = false; this.on = null; } this.next = null; this.sl = 0; this.scale = 1; this.life.people.call(null); if (this.open) this.show(false); }
}
