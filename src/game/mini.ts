import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Progress } from './progress';
import { Key, lang, onLang, t } from '../i18n';
import { clamp, wrapPi } from '../util';
import { cleanName } from '../cat/look';
import type { Stray } from '../life/cats';
/** Drei freiwillige Minispiele: Mäusejagd (60 s), Dachlauf durch Ringe, Verstecken. Bestwerte in progress.ts. */
export type Game = 'mice' | 'roof' | 'hide' | /** mit einer anderen Katze, ohne Menüseite */ 'tag' | 'race';
export const GAMES: Game[] = ['mice', 'roof', 'hide'];
/** Dachlauf über Lent: Ringmitten x, z (Höhe = Dach) */
const RINGS = [[-500, 694], [-500, 701], [-507, 694], [-514, 701], [-521, 701], [-521, 694], [-528, 687], [-535, 687], [-542, 694], [-549, 701], [-556, 694], [-563, 701], [-563, 708], [-556, 708], [-549, 715], [-556, 722], [-563, 722]];
const SPOT = { x: -150, z: 60, yaw: 0.6 }, WAIT = 3.2, $ = (id: string) => document.getElementById(id)!;
export const fmt = (g: Game, v: number) => (g === 'mice' ? t('nMice').replace('{n}', String(v)) : `${v.toFixed(1).replace('.', lang === 'en' ? '.' : ',')} s`);
export class MiniGames {
  on: Game | null = null; group = new THREE.Group(); private ready = 0; time = 0; score = 0; private step = 0; private base: [number, number, number][] = []; private rings: THREE.Mesh[] = []; private at = { x: 0, z: 0 }; private call = 0; private back = { x: 0, z: 0, yaw: 0 }; private last: { g: Game; v: number; best: boolean } | null = null; private seen = 0;
  /** von main.ts belegt */ go = async (_x: number, _z: number, _yaw: number, _y?: number) => {}; show = (_page: string) => {}; play = () => {}; bell = (_big: boolean) => {}; meow = (_x: number, _z: number) => {};
  constructor(private city: City, private cat: Cat, private life: Life, private prog: Progress, private camYaw: () => number, private name: () => string) {
    for (let i = 0; i < 2; i++) { const m = new THREE.MeshBasicMaterial({ color: i ? '#c98a2a' : '#ffc53a', transparent: true, opacity: i ? 0.4 : 0.95, depthWrite: !i }); m.defines = { GLOWS: '', NOSNOW: '' }; const r = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 36), m); r.visible = false; this.rings.push(r); this.group.add(r); }
    const list = () => { $('miniList').replaceChildren(...GAMES.map((g) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'), r = document.createElement('span'), p = document.createElement('button'), v = this.prog.s.mini[g] ?? 0; b.textContent = t(`g_${g}` as Key); r.textContent = v ? `${t('best')}: ${fmt(g, v)}` : ''; s.textContent = t(`gt_${g}` as Key); p.textContent = t('start'); p.className = 'opt'; p.onclick = () => void this.start(g); li.append(b, r, s, p); if (v) { const q = document.createElement('button'); q.className = 'opt'; q.textContent = t('share'); q.onclick = () => void this.share(g, v, q); li.append(q); } return li; })); }; this.list = list; onLang(() => { list(); this.result(); });
    $('mQuit').onclick = () => { const d = !!this.mate; this.stop(); if (!d) this.show('pgMini'); }; $('bAgain').onclick = () => { if (this.last) void this.start(this.last.g); }; $('bShare').onclick = () => { if (this.last) void this.share(this.last.g, this.last.v, $('bShare')); }; $('bOn').onclick = () => this.play();
  }
  list: () => void; private mate: Stray | null = null; private route: number[] = []; /** Vorsprung nach einem Fang in s */ private apart = 0;
  /** Fangen (dreimal erwischen) oder Wettlauf mit einer befreundeten Katze, gleich an Ort und Stelle */
  duel(g: 'tag' | 'race', s: Stray) {
    this.stop(); const K = this.life.cats; if (g === 'race') { const r = K.route(s.x, s.z); if (!r) { this.prog.note(t('noRoute')); return; } this.route = r; const n = r.length; this.base = [[s.x, 0, s.z], [r[n - 2], this.city.col.ground(r[n - 2], r[n - 1]), r[n - 1]]]; }
    this.on = g; this.mate = s; this.ready = WAIT; this.time = g === 'tag' ? 45 : 0; this.step = g === 'race' ? 1 : 0; this.score = 0; this.apart = 1.5; this.life.toys.quiet = true; this.seen = -1; K.run(s, [], 0); $('mini').hidden = false; this.hud();
  }
  private duelEnd(win: boolean) {
    const g = this.on as 'tag' | 'race', s = this.mate!, n = this.life.cats.name(s); this.stop(); this.life.fx.burst('heart', win ? 9 : 4, s.x, s.y + 0.4, s.z, { c: [0.95, 0.35, 0.45], s: 0.09, v: 0.5, T: 1.3 }); this.bell(win); this.meow(s.x, s.z); this.prog.find(g);
    this.prog.add(win ? 30 : 10, t(g === 'race' ? (win ? 'raceWon' : 'raceLost') : win ? 'tagWon' : 'tagLost').replace('{n}', n));
  }
  private duelStep(dt: number) {
    const s = this.mate!, c = this.cat, K = this.life.cats, ar = $('mArrow'), d = Math.hypot(s.x - c.x, s.z - c.z); if (!s.on || d > 60) { this.stop(); return; } let ax = s.x, az = s.z;
    if (this.on === 'tag') {
      this.time -= dt; if (this.time <= 0) { this.duelEnd(false); return; } if ((this.call -= dt) < 0 || (s.path.length && Math.hypot(s.path[0] - s.x, s.path[1] - s.z) < 0.6)) { this.call = 1.6 + Math.random(); K.run(s, d < 7 ? K.dodge(s, c) : [], 4.6 + this.score * 0.3); } this.apart -= dt;
      if (this.apart < 0 && d < 0.62 && Math.abs(c.y - s.y) < 0.5) { this.apart = 2; this.score++; this.life.fx.burst('star', 8, s.x, s.y + 0.35, s.z, { c: [1, 0.8, 0.25], s: 0.09, v: 0.9, r: 0.3, T: 0.8 }); this.bell(false); this.meow(s.x, s.z); if (this.score >= 3) { this.duelEnd(true); return; } K.run(s, K.dodge(s, c), 8.5); this.call = 1.3; }
    } else { this.time += dt; const p = this.base[1]; ax = p[0]; az = p[2]; this.ringAt(); if (Math.hypot(c.x - ax, c.z - az) < 0.95) { this.duelEnd(true); return; } if (Math.hypot(s.x - ax, s.z - az) < 0.75) { this.duelEnd(false); return; } }
    ar.hidden = false; ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(ax - c.x, az - c.z))}rad)`; this.hud();
  }
  async start(g: Game) {
    this.stop(); const c = this.cat; this.back = { x: c.x, z: c.z, yaw: c.yaw };
    if (g === 'mice') { await this.go(SPOT.x, SPOT.z, SPOT.yaw); this.life.mice.clear(); this.life.mice.rush = true; }
    if (g === 'roof') { const [a, b] = RINGS as [number[], number[]], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), C = this.city.col; await this.go(a[0] + Math.sin(yaw) * -0.2, a[1] - Math.cos(yaw) * 0.2, yaw, 400); this.base = RINGS.map(([x, z]) => [x, C.support(x, z, 400, 0.05), z]); }
    if (g === 'hide') { if (c.y > this.city.col.terrain(c.x, c.z) + 1 || c.inWater) await this.go(SPOT.x, SPOT.z, SPOT.yaw); else this.play(); }
    this.on = g; this.ready = WAIT; this.time = g === 'mice' ? 60 : 0; this.score = 0; this.step = g === 'roof' ? 1 : 0; this.life.toys.quiet = true; this.seen = -1; $('mini').hidden = false; if (g === 'hide') this.hide(); this.hud();
  }
  stop() { if (!this.on) return; this.on = null; this.life.mice.rush = false; this.life.toys.quiet = false; this.life.cats.hideout = null; if (this.mate) { this.life.cats.stop(this.mate); this.mate = null; } $('mArrow').hidden = true; for (const r of this.rings) r.visible = false; $('mini').hidden = true; }
  caught() { if (this.on === 'mice' && this.ready <= 0 && this.time > 0) this.score++; }
  private finish(v: number) {
    const g = this.on!, old = this.prog.s.mini[g] ?? 0, best = v > 0 && (!old || (g === 'mice' ? v > old : v < old)); this.stop(); if (best) this.prog.s.mini[g] = v; this.prog.add(g === 'mice' ? v * 5 : 60); this.last = { g, v, best }; this.list(); this.result(); this.bell(best); this.show('pgDone');
  }
  private result() { const l = this.last; if (!l) return; $('dGame').textContent = t(`g_${l.g}` as Key); $('dVal').textContent = fmt(l.g, l.v); $('dBest').textContent = l.best ? t('newBest') : `${t('best')}: ${fmt(l.g, this.prog.s.mini[l.g] ?? 0)}`; $('bShare').textContent = t('share'); }
  async share(g: Game, v: number, b: HTMLElement) {
    const who = cleanName(this.name()), text = t('shareText').replace('{g}', () => t(`g_${g}` as Key)).replace('{v}', () => fmt(g, v)).replace('{n}', () => (who ? who : t('title'))), url = window.top === window && /^https:/.test(location.href) ? location.origin + location.pathname : undefined, say = (k: Key) => { b.textContent = t(k); setTimeout(() => (b.textContent = t('share')), 2500); };
    try { if (navigator.share) { await navigator.share({ title: t('title'), text, url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + (url ? ' ' + url : '')); say('copied'); } catch { say('noShare'); }
  }
  /** Versteck suchen: zu Fuß oder mit einem Sprung erreichbar, 11–26 m entfernt, von hier aus nicht zu sehen */
  private hide() {
    const C = this.city.col, c = this.cat, S = 0.5, N = 56, Y = new Map<number, number>(), key = (i: number, j: number) => i * 512 + j, Q: [number, number][] = [[0, 0]]; Y.set(0, C.terrain(c.x, c.z) + 0.12); const cand: { x: number; z: number; s: number }[] = [];
    for (let n = 0; n < Q.length && n < 9000; n++) { const [i, j] = Q[n], y = Y.get(key(i, j))!; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + u, b = j + v, k = key(a, b); if (Math.abs(a) > N || Math.abs(b) > N || Y.has(k)) continue; const x = c.x + a * S, z = c.z + b * S, g = C.terrain(x, z); if (C.shore(x, z) >= 0 || C.road.has(x, z) || C.deck(x, z) !== null) { Y.set(k, -999); continue; } const h = C.support(x, z, y + 1.1, 0.12); if (Math.abs(h - y) > 1.1 || C.solid(x, h + 0.16, z, 0.1)) continue; Y.set(k, h); Q.push([a, b]); const d = Math.hypot(a, b) * S; if (d < 11 || d > 26 || h > g + 0.2) continue; let near = 0; for (let w = 0; w < 8; w++) if (C.solid(x + Math.sin(w * 0.785) * 0.55, h + 0.22, z + Math.cos(w * 0.785) * 0.55, 0.05)) near++; if (!near || near > 6) continue; let vis = 0; for (const o of [0.25, 0.9]) { let block = false; for (let q = 0.6; q < d - 0.4; q += 0.3) { const f = q / d; if (C.solid(c.x + (x - c.x) * f, c.y + o + (h + 0.2 - c.y - o) * f, c.z + (z - c.z) * f, 0.02)) { block = true; break; } } if (!block) vis++; } cand.push({ x, z, s: near + (vis ? -vis * 4 : 3) + Math.random() * 3 }); } }
    cand.sort((a, b) => b.s - a.s); const p = cand[0] ?? { x: c.x + Math.sin(c.yaw + 2.5) * 12, z: c.z + Math.cos(c.yaw + 2.5) * 12 }; this.at = { x: p.x, z: p.z }; this.life.cats.hideout = { x: p.x, z: p.z }; this.call = 2.5;
  }
  private hud() { if (this.mate) { const g = this.on as 'tag' | 'race', w = this.life.cats.name(this.mate), k = this.ready > 0 ? Math.ceil(this.ready) : 0; $('mText').textContent = k ? (k > 3 ? t(g === 'tag' ? 'aPlay' : 'aRace') : String(k)) : g === 'tag' ? `${Math.max(0, Math.ceil(this.time))} s · ${this.score}/3` : `${this.time.toFixed(1)} s`; $('mHint').textContent = t(g === 'tag' ? 'tagHint' : 'raceHint').replace('{n}', w); return; }
    const g = this.on!, n = this.ready > 0 ? Math.ceil(this.ready) : 0; if (n) { $('mText').textContent = n > 3 ? t(`g_${g}` as Key) : String(n); $('mHint').textContent = t(`gh_${g}` as Key); return; }
    $('mText').textContent = g === 'mice' ? `${Math.max(0, Math.ceil(this.time))} s · ${fmt(g, this.score)}` : g === 'roof' ? `${this.time.toFixed(1)} s · ${this.step}/${RINGS.length}` : `${this.time.toFixed(1)} s · ${this.step + 1}/3`; }
  update(dt: number) {
    if (!this.on) return; const c = this.cat, C = this.city.col, ar = $('mArrow'); if (this.ready > 0) { const o = Math.ceil(this.ready); this.ready -= dt; if (Math.ceil(this.ready) !== o) this.bell(false); if (this.on === 'roof' || this.on === 'race') this.ringAt(); this.hud(); ar.hidden = true; if (this.ready <= 0) { if (this.mate) { if (this.on === 'race') this.life.cats.run(this.mate, this.route, 5.2 + Math.random() * 0.95); this.call = 0; } else $('mHint').textContent = ''; } return; }
    if (this.mate) { this.duelStep(dt); return; }
    if (this.on === 'mice') { this.time -= dt; if (this.time <= 0) { this.finish(this.score); return; } }
    else if (this.on === 'roof') {
      this.time += dt; const [x, y, z] = this.base[this.step], d = Math.hypot(x - c.x, z - c.z); if (d < 0.95 && Math.abs(c.y - y) < 1.5) { this.life.fx.burst('star', 12, x, y + 0.45, z, { c: [1, 0.8, 0.25], s: 0.1, v: 1.1, r: 0.4, T: 0.9 }); this.bell(false); if (++this.step >= RINGS.length) { this.finish(Math.round(this.time * 10) / 10); return; } }
      const p = this.base[this.step - 1]; if (c.y < Math.min(p[1], this.base[this.step][1]) - 3.2 || c.y < C.terrain(c.x, c.z) + 3 || c.aloft) { const q = this.base[this.step], w = Math.atan2(q[0] - p[0], q[2] - p[2]); c.place(p[0], p[2], w, p[1] + 0.3); this.time += 2; $('mHint').textContent = t('fell'); this.seen = this.time + 2; this.reset(); }
      if (this.seen > 0 && this.time > this.seen) { this.seen = -1; $('mHint').textContent = ''; } this.ringAt(); const q = this.base[this.step]; ar.hidden = false; ar.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(q[0] - c.x, q[2] - c.z))}rad)`; }
    else { this.time += dt; const s = this.life.cats.hidden, x = s?.x ?? this.at.x, z = s?.z ?? this.at.z, d = Math.hypot(x - c.x, z - c.z), far = d > 60; if (far) { this.stop(); return; } if ((this.call -= dt) < 0) { this.call = 5.5; this.meow(x, z); if (d < 22) this.life.fx.emit('note', x, C.ground(x, z) + 0.5, z, { c: [1, 0.85, 0.4], s: 0.16, T: 2.4, v: [0, 0.55, 0] }); } const w = clamp(1 - (d - 1.5) / 20); $('mHint').textContent = t(d < 4 ? 'hot' : d < 9 ? 'warm' : d < 15 ? 'mild' : 'cold'); $('mHint').style.color = `hsl(${210 - 200 * w} 75% 78%)`;
      if (s && d < 1.1) { this.life.fx.burst('heart', 7, x, C.ground(x, z) + 0.4, z, { c: [0.95, 0.35, 0.45], s: 0.09, v: 0.5, T: 1.3 }); this.bell(false); this.meow(x, z); if (++this.step >= 3) { $('mHint').style.color = ''; this.finish(Math.round(this.time * 10) / 10); return; } this.hide(); } }
    this.hud();
  }
  reset = () => {};
  private ringAt() { for (let k = 0; k < 2; k++) { const i = this.step + k, r = this.rings[k], q = this.base[i]; r.visible = !!q && this.step + k > 0; if (!q) continue; const p = this.base[i - 1]; r.position.set(q[0], q[1] + 0.5, q[2]); r.rotation.set(0, Math.atan2(q[0] - p[0], q[2] - p[2]), 0); } }
}
/** Kurze Anleitung beim ersten Start: höchstens drei Tipps, jederzeit überspringbar */
export function tips(done: () => void) { const T: Key[] = matchMedia('(pointer:coarse)').matches ? ['tip1', 'tip2', 'tip3'] : ['tipPc', 'tip2', 'tip3']; let i = 0; const show = () => { $('tText').textContent = t(T[i]); $('tNo').textContent = `${i + 1}/${T.length}`; $('tNext').textContent = t(i < T.length - 1 ? 'next' : 'gotIt'); $('tSkip').hidden = i === T.length - 1; }, end = () => { $('tip').hidden = true; done(); }; $('tip').hidden = false; $('tNext').onclick = () => { if (++i >= T.length) end(); else show(); }; $('tSkip').onclick = end; show(); return end; }
