import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Progress } from './progress';
import { Key, lang, onLang, t } from '../i18n';
import { clamp, wrapPi, hyp } from '../util';
import { cleanName } from '../cat/look';
import type { Stray } from '../life/cats';
/** Drei freiwillige Minispiele: Mäusejagd (60 s), Dachlauf durch Ringe, Verstecken. Bestwerte in progress.ts. */
export type Game = 'mice' | 'roof' | 'hide' | 'old' | 'bridge' | 'birds' | /** je Jahreszeit */ 'snow' | 'leafs' | 'fly' | /** mit einer anderen Katze, ohne Menüseite */ 'tag' | 'race';
/** Jagd der Jahreszeit: Winter Schneebälle, Herbst Laubhaufen, sonst Schmetterlinge */
const hunt = (): Game => (season.now === 'winter' ? 'snow' : season.now === 'autumn' ? 'leafs' : 'fly');
export const games = (): Game[] => ['mice', 'roof', 'old', 'hide', hunt(), 'bridge', 'birds']; const COUNT = new Set<Game>(['mice', 'snow', 'leafs', 'fly']), RUN = (g: Game | null) => (g === 'old' ? OLD : RINGS);
/** Dachlauf über Lent: Ringmitten x, z (Höhe = Dach) */
import { OLD, RINGS } from '../world/roofs';
import { season } from '../world/season';
import { Hunt } from './hunt';
import { Watch } from './watch';
import type { Deck } from '../world/bridges';
import { CURB } from '../collision';
const SPOT = { x: -150, z: 60, yaw: 0.6 }, /** Wiese im Park, weit weg von Straßen */ LAWN = { x: -204, z: 18, yaw: 2 }, WAIT = 3.2, $ = (id: string) => document.getElementById(id)!;
export const fmt = (g: Game, v: number) => (COUNT.has(g) ? t(g === 'mice' ? 'nMice' : 'nHits').replace('{n}', String(v)) : `${v.toFixed(1).replace('.', lang === 'en' ? '.' : ',')} s`);
export class MiniGames {
  on: Game | null = null; group = new THREE.Group(); private ready = 0; time = 0; score = 0; private step = 0; private base: [number, number, number][] = []; private rings: THREE.Mesh[] = []; private at = { x: 0, z: 0 }; private call = 0;  private last: { g: Game; v: number; best: boolean } | null = null; private seen = 0;
  /** von main.ts belegt */ go = async (_x: number, _z: number, _yaw: number, _y?: number) => {}; show = (_page: string) => {}; play = () => {}; bell = (_big: boolean) => {}; meow = (_x: number, _z: number) => {};
  constructor(private city: City, private cat: Cat, private life: Life, private prog: Progress, private camYaw: () => number, private name: () => string) {
    for (let i = 0; i < 2; i++) { const m = new THREE.MeshBasicMaterial({ color: i ? '#c98a2a' : '#ffc53a', transparent: true, opacity: i ? 0.4 : 0.95, depthWrite: !i }); m.defines = { GLOWS: '', NOSNOW: '' }; const r = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 36), m); r.visible = false; this.rings.push(r); this.group.add(r); }
    const list = () => { $('miniList').replaceChildren(...games().map((g) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'), r = document.createElement('span'), p = document.createElement('button'), v = this.prog.s.mini[g] ?? 0; b.textContent = t(`g_${g}` as Key); r.textContent = v ? `${t('best')}: ${fmt(g, v)}` : ''; s.textContent = t(`gt_${g}` as Key); p.textContent = t('start'); p.className = 'opt'; p.onclick = () => void this.start(g); li.append(b, r, s, p); if (v) { const q = document.createElement('button'); q.className = 'opt'; q.textContent = t('share'); q.onclick = () => void this.share(g, v, q); li.append(q); } return li; })); }; this.list = list; onLang(() => { list(); this.result(); }); season.on.push(() => { if (this.on === 'snow' || this.on === 'leafs' || this.on === 'fly') this.stop(); list(); }); this.hunt = new Hunt(city, cat, life); this.watch = new Watch(city, cat, life, camYaw); this.group.add(this.hunt.group);
    $('mQuit').onclick = () => { const d = !!this.mate; if (this.on && this.ready <= 0) this.kinder(this.on, 1); this.stop(); if (!d) this.show('pgMini'); }; $('bAgain').onclick = () => { if (this.last) void this.start(this.last.g); }; $('bShare').onclick = () => { if (this.last) void this.share(this.last.g, this.last.v, $('bShare')); }; $('bOn').onclick = () => this.play();
  }
  /** Kinderspiel: je Spiel 0–3, steigt unbemerkt nach jedem Fehlversuch oder Sturz (nur für diese Sitzung) */ private ease: Partial<Record<Game, number>> = {};
  /** Mäusejagd: Stand und Zeit seit dem letzten Fang */ private got = 0; private idle = 0;
  private soft(g = this.on!) { return Math.min(3, this.ease[g] ?? 0); } private kinder(g: Game, k: number) { this.ease[g] = Math.min(3, (this.ease[g] ?? 0) + k); }
  private hunt: Hunt; private watch: Watch; /** Balancieren: Geländer der Alten Brücke */ private beam: { d: Deck; o: number; s0: number; s1: number } | null = null; /** Verstecken: ab dieser Spielzeit hilft der Pfeil */ private look = 0; private lean = 0; private leanV = 0; private save = 0; /** Laufrichtung auf dem Geländer, sonst null */ yaw: number | null = null;
  /** Eingabe beim Balancieren: vor = gehen, seitlich = Gewicht verlagern */
  take<M extends { x: number; y: number; jump: boolean; climb?: boolean; sneak: boolean }>(m: M, dt: number): M {
    if (this.on !== 'bridge' || !this.beam) { this.yaw = null; return m; } const { d, o } = this.beam, c = this.cat, off = -(c.x - d.d.a[0]) * d.dz + (c.z - d.d.a[1]) * d.dx - o; this.yaw = d.ang + clamp(off * 5, -0.5, 0.5); if (this.ready > 0) return { ...m, x: 0, y: 0, jump: false, climb: false };
    const go = clamp(m.y, 0, 1), T = this.time, k = this.soft(), wind = (Math.sin(T * 0.9) * 0.55 + Math.sin(T * 2.3 + 1) * 0.5) * (0.55 + c.v * 0.3) * (1 - k * 0.2); /* sie richtet sich von selbst auf; nur langes Lehnen zur Seite kippt */ this.leanV += (this.lean * (-1.3 - k * 0.5) + (c.v > 0.25 ? wind : 0) + clamp(m.x, -1, 1) * 1.7) * dt; this.leanV *= Math.exp(-1.7 * dt); this.lean += this.leanV * dt; c.rig.wob = clamp(this.lean, -1, 1); return { ...m, x: 0, y: go > 0.1 ? 0.3 + go * 0.36 : 0, jump: false, climb: false, sneak: false };
  }
  private beamStep(dt: number) {
    const { d, o, s0, s1 } = this.beam!, c = this.cat, s = (c.x - d.d.a[0]) * d.dx + (c.z - d.d.a[1]) * d.dz, rail = d.top(s) + CURB + 1.05; this.time += dt; this.score = clamp((s - s0) / (s1 - s0)); if (s > this.save + 10) { this.save += 10; this.bell(false); } ($('mBar').firstElementChild as HTMLElement).style.left = `${50 + clamp(this.lean, -1, 1) * 46}%`;
    if (s >= s1) { this.finish(Math.round(this.time * 10) / 10); return true; }
    if (Math.abs(this.lean) > 1 || c.y < rail - 0.5 || c.inWater) { const [x, z] = d.pos(this.save, o); c.place(x, z, d.ang, d.top(this.save) + CURB + 1.3); this.lean = this.leanV = 0; this.time += 0.5; this.kinder('bridge', 0.5); this.seen = this.time + 2; $('mHint').textContent = t('tipped'); this.reset(); }
    if (this.seen > 0 && this.time > this.seen) { this.seen = -1; $('mHint').textContent = ''; } return false;
  }
  /** Schnee für die Schneeballjagd (Wetter) */ whiten = () => {};
  list: () => void; private mate: Stray | null = null; private route: number[] = []; /** Vorsprung nach einem Fang in s */ private apart = 0;
  /** Fangen (dreimal erwischen) oder Wettlauf mit einer befreundeten Katze, gleich an Ort und Stelle */
  duel(g: 'tag' | 'race', s: Stray) {
    this.stop(); const K = this.life.cats; if (g === 'race') { const r = K.route(s.x, s.z); if (!r) { this.prog.note(t('noRoute')); return; } this.route = r; const n = r.length; this.base = [[s.x, 0, s.z], [r[n - 2], this.city.col.ground(r[n - 2], r[n - 1]), r[n - 1]]]; }
    this.on = g; this.mate = s; this.ready = WAIT; this.time = g === 'tag' ? 75 + this.soft(g) * 15 : 0; this.pp = 0; this.held = 0; this.step = g === 'race' ? 1 : 0; this.score = 0; this.apart = 1.5; this.life.toys.quiet = true; this.seen = -1; K.run(s, [], 0); $('mini').hidden = false; this.hud();
  }
  /** Wettlauf: Wegpunkt für den Pfeil; wie lange die andere Katze schon gewartet hat */ private pp = 0; private held = 0;
  private duelEnd(win: boolean) {
    const g = this.on as 'tag' | 'race', s = this.mate!, n = this.life.cats.name(s); if (!win) this.kinder(g, 1); this.stop(); this.life.fx.burst('heart', win ? 9 : 6, s.x, s.y + 0.4, s.z, { c: [0.95, 0.35, 0.45], s: 0.09, v: 0.5, T: 1.3 }); this.bell(true); this.meow(s.x, s.z); this.prog.find(g);
    this.prog.add(win ? 30 : 20, t(g === 'race' ? (win ? 'raceWon' : 'raceLost') : win ? 'tagWon' : 'tagLost').replace('{n}', n));
  }
  private duelStep(dt: number) {
    const s = this.mate!, c = this.cat, K = this.life.cats, ar = $('mArrow'), d = hyp(s.x - c.x, s.z - c.z); if (!s.on || d > 60) { this.stop(); return; } let ax = s.x, az = s.z;
    if (this.on === 'tag') {
      this.time -= dt; if (this.time <= 0) { this.duelEnd(false); return; } if ((this.call -= dt) < 0) { this.call = 2.4 + Math.random() + this.soft() * 0.5; K.run(s, d < 5 ? K.dodge(s, c) : [], 2.3 - this.soft() * 0.35); } this.apart -= dt;
      if (this.apart < 0 && d < 1 + this.soft() * 0.15 && Math.abs(c.y - s.y) < 0.8) { this.apart = 1.5; this.score++; this.life.fx.burst('star', 8, s.x, s.y + 0.35, s.z, { c: [1, 0.8, 0.25], s: 0.09, v: 0.9, r: 0.3, T: 0.8 }); this.bell(false); this.meow(s.x, s.z); if (this.score >= 3) { this.duelEnd(true); return; } K.run(s, K.dodge(s, c), 4.5); this.call = 1.3; }
    } else { this.time += dt; const p = this.base[1]; ax = p[0]; az = p[2]; this.ringAt(); const me = hyp(c.x - ax, c.z - az), he = hyp(s.x - ax, s.z - az); if (me < 1.6) { this.duelEnd(true); return; }
      /* die andere Katze läuft gemächlich und wartet, wenn sie voraus ist (zusammen höchstens 40 s) */ const lead = me - he, k = this.soft(); if (lead > 2 && this.held < 40) { this.held += dt; s.pace = he < 5 ? 0 : 0.5; } else s.pace = lead > 0 ? 1.7 - k * 0.2 : 2.9 - k * 0.3;
      /* Pfeil den freien Weg entlang, nicht quer durch Häuser */ const R = this.route, n = R.length; for (let i = n - 2; i > this.pp; i -= 2) if (hyp(R[i] - c.x, R[i + 1] - c.z) < 2.2) { this.pp = i; break; } while (this.pp < n - 2 && hyp(R[this.pp] - c.x, R[this.pp + 1] - c.z) < 1.8) this.pp += 2; ax = R[this.pp]; az = R[this.pp + 1]; if (he < 0.75) { this.duelEnd(false); return; } }
    ar.hidden = false; ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(ax - c.x, az - c.z))}rad)`; this.hud();
  }
  async start(g: Game) {
    this.stop(); const c = this.cat; 
    if (g === 'mice') { await this.go(SPOT.x, SPOT.z, SPOT.yaw); this.life.mice.clear(); this.life.mice.rush = true; }
    if (g === 'roof' || g === 'old') { const W = RUN(g), [a, b] = W as [number[], number[]], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), C = this.city.col; await this.go(a[0] + Math.sin(yaw) * -0.2, a[1] - Math.cos(yaw) * 0.2, yaw, 400); this.base = W.map(([x, z]) => [x, C.support(x, z, 400, 0.05), z]); }
    if (g === 'hide') { if (this.city.col.room || c.y > this.city.col.terrain(c.x, c.z) + 1 || c.inWater) /* im Haus, oben oder im Wasser: zum Park */ await this.go(SPOT.x, SPOT.z, SPOT.yaw); else this.play(); }
    if (g === 'snow' || g === 'leafs' || g === 'fly' || g === 'birds') { await this.go(LAWN.x, LAWN.z, LAWN.yaw); if (g === 'snow') this.whiten(); }
    if (g === 'bridge') { const p = this.city.col.decks.find((q) => (q as Deck).d.k === 'stari') as Deck, o = p.d.half - 0.12, s0 = p.len * 0.27 + 2, [x, z] = p.pos(s0, o); await this.go(x, z, p.ang, p.top(s0) + CURB + 1.4); this.beam = { d: p, o, s0, s1: p.len * 0.71 }; this.save = s0; this.lean = this.leanV = 0; $('mBar').hidden = false; }
    this.on = g; if (g === 'snow' || g === 'leafs' || g === 'fly') this.hunt.soft = this.soft(g), this.hunt.begin(g, () => { if (this.ready <= 0) { this.score++; this.bell(false); } }); this.got = 0; this.idle = 0; this.life.mice.soft = g === 'mice' ? this.soft(g) : 0; this.watch.soft = this.soft(g); if (g === 'birds') this.watch.begin(() => this.bell(false)); this.ready = WAIT; this.time = g === 'mice' ? 180 : COUNT.has(g) ? 90 : 0; this.score = 0; this.step = g === 'roof' || g === 'old' ? 1 : 0; this.life.toys.quiet = true; this.seen = -1; $('mini').hidden = false; if (g === 'hide') this.hide(); this.hud();
  }
  stop() { if (!this.on) return; this.on = null; this.hunt.end(); this.watch.end(); this.beam = null; this.yaw = null; this.cat.rig.wob = 0; $('mBar').hidden = true; this.life.mice.rush = false; this.life.mice.soft = 0; this.cat.guide = null; this.life.toys.quiet = false; this.life.cats.hideout = null; if (this.mate) { this.life.cats.stop(this.mate); this.mate = null; } $('mArrow').hidden = true; for (const r of this.rings) r.visible = false; $('mini').hidden = true; }
  caught() { if (this.on === 'mice' && this.ready <= 0 && this.time > 0) this.score++; }
  private finish(v: number) {
    const g = this.on!; if (COUNT.has(g) && v < (g === 'mice' ? 4 : 6)) this.kinder(g, 1); const old = this.prog.s.mini[g] ?? 0, best = v > 0 && (!old || (COUNT.has(g) ? v > old : v < old)); this.stop(); if (best) this.prog.s.mini[g] = v; this.prog.add(COUNT.has(g) ? v * 5 : 60); this.last = { g, v, best }; this.list(); this.result(); this.bell(true); this.show('pgDone');
  }
  private result() { const l = this.last; if (!l) return; $('dGame').textContent = t(`g_${l.g}` as Key); $('dVal').textContent = fmt(l.g, l.v); $('dBest').textContent = `${t(l.v ? 'praise' : 'praise0')} ${l.best ? t('newBest') : l.v ? `${t('best')}: ${fmt(l.g, this.prog.s.mini[l.g] ?? 0)}` : ''}`; $('bShare').textContent = t('share'); }
  async share(g: Game, v: number, b: HTMLElement) {
    const who = cleanName(this.name()), text = t('shareText').replace('{g}', () => t(`g_${g}` as Key)).replace('{v}', () => fmt(g, v)).replace('{n}', () => (who ? who : t('title'))), url = window.top === window && /^https:/.test(location.href) ? location.origin + location.pathname : undefined, say = (k: Key) => { b.textContent = t(k); setTimeout(() => (b.textContent = t('share')), 2500); };
    try { if (navigator.share) { await navigator.share({ title: t('title'), text, url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + (url ? ' ' + url : '')); say('copied'); } catch { say('noShare'); }
  }
  /** Versteck suchen: zu Fuß oder mit einem Sprung erreichbar, 11–26 m entfernt, von hier aus nicht zu sehen */
  private hide() { this.look = this.time + 14 - this.soft('hide') * 4;
    const C = this.city.col, c = this.cat, S = 0.5, N = 56, Y = new Map<number, number>(), key = (i: number, j: number) => i * 512 + j, Q: [number, number][] = [[0, 0]]; Y.set(0, C.terrain(c.x, c.z) + 0.12); const cand: { x: number; z: number; s: number }[] = [];
    for (let n = 0; n < Q.length && n < 9000; n++) { const [i, j] = Q[n], y = Y.get(key(i, j))!; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + u, b = j + v, k = key(a, b); if (Math.abs(a) > N || Math.abs(b) > N || Y.has(k)) continue; const x = c.x + a * S, z = c.z + b * S, g = C.terrain(x, z); if (C.shore(x, z) >= 0 || C.road.has(x, z) || C.deck(x, z) !== null) { Y.set(k, -999); continue; } const h = C.support(x, z, y + 1.1, 0.12); if (Math.abs(h - y) > 1.1 || C.solid(x, h + 0.16, z, 0.1)) continue; Y.set(k, h); Q.push([a, b]); const d = hyp(a, b) * S; if (d < 8 || d > 19 || h > g + 0.2) continue; let near = 0; for (let w = 0; w < 8; w++) if (C.solid(x + Math.sin(w * 0.785) * 0.55, h + 0.22, z + Math.cos(w * 0.785) * 0.55, 0.05)) near++; if (!near || near > 6) continue; let vis = 0; for (const o of [0.25, 0.9]) { let block = false; for (let q = 0.6; q < d - 0.4; q += 0.3) { const f = q / d; if (C.solid(c.x + (x - c.x) * f, c.y + o + (h + 0.2 - c.y - o) * f, c.z + (z - c.z) * f, 0.02)) { block = true; break; } } if (!block) vis++; } cand.push({ x, z, s: near + (vis ? -vis * 4 : 3) + Math.random() * 3 }); } }
    cand.sort((a, b) => b.s - a.s); const p = cand[0] ?? { x: c.x + Math.sin(c.yaw + 2.5) * 12, z: c.z + Math.cos(c.yaw + 2.5) * 12 }; this.at = { x: p.x, z: p.z }; this.life.cats.hideout = { x: p.x, z: p.z }; this.call = 2.5;
  }
  private hud() { if (this.mate) { const g = this.on as 'tag' | 'race', w = this.life.cats.name(this.mate), k = this.ready > 0 ? Math.ceil(this.ready) : 0; $('mText').textContent = k ? (k > 3 ? t(g === 'tag' ? 'aPlay' : 'aRace') : String(k)) : g === 'tag' ? `${Math.max(0, Math.ceil(this.time))} s · ${this.score}/3` : `${this.time.toFixed(1)} s`; $('mHint').textContent = t(g === 'tag' ? 'tagHint' : 'raceHint').replace('{n}', w); return; }
    const g = this.on!, n = this.ready > 0 ? Math.ceil(this.ready) : 0; if (n) { $('mText').textContent = n > 3 ? t(`g_${g}` as Key) : String(n); $('mHint').textContent = t(`gh_${g}` as Key); return; }
    $('mText').textContent = g === 'mice' ? `${Math.max(0, Math.ceil(this.time))} s · ${fmt(g, this.score)}` : COUNT.has(g) ? `${Math.max(0, Math.ceil(this.time))} s · ${this.score}` : g === 'roof' || g === 'old' ? `${this.time.toFixed(1)} s · ${this.step}/${RUN(g).length}` : g === 'bridge' ? `${this.time.toFixed(1)} s · ${Math.round(this.score * 100)} %` : g === 'birds' ? `${this.time.toFixed(1)} s · ${this.watch.done}/5` : `${this.time.toFixed(1)} s · ${this.step + 1}/3`; }
  update(dt: number) {
    if (!this.on) return; const c = this.cat, C = this.city.col, ar = $('mArrow'); if (this.ready > 0) { const o = Math.ceil(this.ready); this.ready -= dt; if (Math.ceil(this.ready) !== o) this.bell(false); if (this.on === 'roof' || this.on === 'old' || this.on === 'race') this.ringAt(); this.hud(); ar.hidden = true; if (this.ready <= 0) { if (this.mate) { if (this.on === 'race') this.life.cats.run(this.mate, this.route, 2.9); this.call = 0; } else $('mHint').textContent = ''; } return; }
    if (this.mate) { this.duelStep(dt); return; }
    if (this.on === 'mice') { this.time -= dt; if (this.score > this.got) { this.got = this.score; this.idle = 0; } /* wer lange keine fängt, bekommt es gleich leichter */ if ((this.idle += dt) > 15) { this.idle = 0; this.life.mice.soft = Math.min(3, this.life.mice.soft + 1); } if (this.time <= 0) { this.finish(this.score); return; } const q = this.life.mice.held ? null : this.life.mice.near(c.x, c.z); ar.hidden = !q; if (q) ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(q.x - c.x, q.z - c.z))}rad)`; }
    else if (this.on === 'snow' || this.on === 'leafs' || this.on === 'fly') { this.time -= dt; if (this.time <= 0) { this.finish(this.score); return; } this.hunt.update(dt); const q = this.hunt.next; ar.hidden = !q; if (q) ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(q.x - c.x, q.z - c.z))}rad)`; if (hyp(c.x - LAWN.x, c.z - LAWN.z) > 150) { this.stop(); return; } }
    else if (this.on === 'bridge') { if (this.beamStep(dt)) return; }
    else if (this.on === 'birds') { this.time += dt; this.watch.update(dt); $('mHint').textContent = this.watch.say; const q = this.watch.next; ar.hidden = !q; if (q) ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(q.x - c.x, q.z - c.z))}rad)`; if (this.watch.done >= 5) { this.finish(Math.round(this.time * 10) / 10); return; } }
    else if (this.on === 'roof' || this.on === 'old') {
      this.time += dt; const [x, y, z] = this.base[this.step], d = hyp(x - c.x, z - c.z); c.guide = { x, y, z, t: 0.3, hold: true }; if (d < 1.35 && Math.abs(c.y - y) < 1.8) { this.life.fx.burst('star', 12, x, y + 0.45, z, { c: [1, 0.8, 0.25], s: 0.1, v: 1.1, r: 0.4, T: 0.9 }); this.bell(false); if (++this.step >= RUN(this.on).length) { this.finish(Math.round(this.time * 10) / 10); return; } }
      const p = this.base[this.step - 1]; if (c.y < Math.min(p[1], this.base[this.step][1]) - 3.2 || c.y < C.terrain(c.x, c.z) + 3 || c.aloft) { const q = this.base[this.step], w = Math.atan2(q[0] - p[0], q[2] - p[2]); c.place(p[0], p[2], w, p[1] + 0.3); this.time += 0.5; $('mHint').textContent = t('fell'); this.seen = this.time + 2; this.reset(); }
      if (this.seen > 0 && this.time > this.seen) { this.seen = -1; $('mHint').textContent = ''; } this.ringAt(); const q = this.base[this.step]; ar.hidden = false; ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(q[0] - c.x, q[2] - c.z))}rad)`; }
    else { this.time += dt; const s = this.life.cats.hidden, x = s?.x ?? this.at.x, z = s?.z ?? this.at.z, d = hyp(x - c.x, z - c.z), far = d > 60; if (far) { this.stop(); return; } if ((this.call -= dt) < 0) { this.call = 3.8; this.meow(x, z); this.kinder('hide', 0.02); if (d < 22) this.life.fx.emit('note', x, C.ground(x, z) + 0.5, z, { c: [1, 0.85, 0.4], s: 0.16, T: 2.4, v: [0, 0.55, 0] }); } const w = clamp(1 - (d - 1.5) / 20); $('mHint').textContent = t(d < 4 ? 'hot' : d < 9 ? 'warm' : d < 15 ? 'mild' : 'cold'); $('mHint').style.color = `hsl(${210 - 200 * w} 75% 78%)`;
      /* nach einer Weile zeigt der Pfeil hin */ ar.hidden = this.time < this.look; if (!ar.hidden) ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(x - c.x, z - c.z))}rad)`;
      if (s && d < 1.8) { ar.hidden = true; this.life.fx.burst('heart', 7, x, C.ground(x, z) + 0.4, z, { c: [0.95, 0.35, 0.45], s: 0.09, v: 0.5, T: 1.3 }); this.bell(false); this.meow(x, z); if (++this.step >= 3) { $('mHint').style.color = ''; this.finish(Math.round(this.time * 10) / 10); return; } this.hide(); } }
    this.hud();
  }
  reset = () => {};
  private ringAt() { for (let k = 0; k < 2; k++) { const i = this.step + k, r = this.rings[k], q = this.base[i]; r.visible = !!q && this.step + k > 0; if (!q) continue; const p = this.base[i - 1]; r.position.set(q[0], q[1] + 0.5, q[2]); r.rotation.set(0, Math.atan2(q[0] - p[0], q[2] - p[2]), 0); } }
}
