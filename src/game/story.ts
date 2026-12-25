import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Progress } from './progress';
import { Kitten } from '../life/kitten';
import { TOWN } from '../life/cats';
import { Key, onLang, t } from '../i18n';
import { load, save } from '../store';
import { wrapPi } from '../util';
/** Kleine Geschichte: das Kätzchen Bučka ist weg. Acht Stationen, dann läuft es mit nach Hause. Frei erfunden. */
type Stop = { x: number; z: number; /** Name der Katze, Spur, Halsband oder das Kätzchen selbst */ k: string };
export const STOPS: Stop[] = [
  { x: 8.4, z: -16.6, k: 'Mimi' }, { x: -15, z: -58.6, k: 'Maks' }, { x: -141.4, z: -6, k: 'trail' }, { x: -152, z: 30, k: 'Bela' }, { x: -232, z: 38, k: 'collar' }, { x: -478.5, z: 684, k: 'Lisa' }, { x: -549, z: 771, k: 'Felix' }, { x: -597, z: 794, k: 'kitten' },
];
const N = STOPS.length, $ = (id: string) => document.getElementById(id)!;
interface Save { /** läuft, angehalten oder nicht begonnen */ on: boolean; step: number; done: number }
export class Story {
  s: Save; group = new THREE.Group(); kit: Kitten | null = null; private spots: ({ x: number; z: number } | null)[] = STOPS.map(() => null); private lx = 0; private lz = 0; private prop: THREE.Object3D | null = null; private propOf = -1; private spark = 0; private call = 2; private talk = 0; private from = { x: 0, z: 0 }; private hud = ''; private bye = false; private slow = 0; private hold = 0;
  /** von main.ts belegt */ cheer = (_big: boolean) => {}; show = () => {};
  constructor(private city: City, private cat: Cat, private life: Life, private prog: Progress, private camYaw: () => number, private cam: THREE.Camera) {
    const o = load<Partial<Save>>('geschichte', {}) ?? {}, st = typeof o.step === 'number' && o.step >= 0 && o.step <= N ? Math.floor(o.step) : 0; this.s = { on: o.on === true, step: st, done: typeof o.done === 'number' && o.done > 0 ? Math.floor(o.done) : 0 };
    $('sQuit').onclick = () => { this.pause(); this.prog.note(t('sPaused')); }; $('sOk').onclick = () => this.close(); $('sGo').onclick = () => { if (this.s.on) this.show(); else { this.s.on = true; this.keep(); this.show(); } }; $('sNew').onclick = () => { this.drop(); this.draw(); }; onLang(() => { this.hud = ''; this.draw(); }); this.draw();
  }
  get busy() { return this.s.step > 0 || this.s.on; }
  private keep() { save('geschichte', this.s); this.draw(); }
  private pause() { this.s.on = false; this.close(); this.keep(); }
  /** ganz abbrechen: wieder am Anfang */
  drop() { this.s.on = false; this.s.step = 0; this.bye = false; this.close(); this.life.cats.cast = null; this.kit?.off(); this.clear(); this.keep(); }
  draw() { const s = this.s, run = s.on || s.step > 0; $('sState').textContent = run ? t('sAt').replace('{n}', String(Math.min(N, s.step + 1))).replace('{m}', String(N)) : s.done ? t('sDone') : ''; $('sGoal').textContent = run ? this.goal() : t('sIntro'); $('sGo').textContent = t(s.on || s.step ? 'sCont' : 'start'); $('sNew').hidden = !run; }
  private goal() { return t(`sg${this.s.step}` as Key); }
  /** freie Stelle nahe der gewünschten; erst wenn die Kachel steht */
  spot(i: number) { return (this.spots[i] ??= this.city.ringAt(STOPS[i].x, STOPS[i].z) ? this.life.cats.near(STOPS[i].x, STOPS[i].z) : null) ?? STOPS[i]; }
  private tell(who: string, key: Key) { $('sWho').textContent = who; $('sText').textContent = t(key); $('tale').hidden = false; this.talk = 14; this.from = { x: this.cat.x, z: this.cat.z }; }
  private close() { $('tale').hidden = true; this.talk = 0; }
  private clear() { if (this.prop) { this.group.remove(this.prop); this.prop.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); }); this.prop = null; } this.propOf = -1; }
  /** Kontexttaste: zuhören, schnuppern, das Kätzchen anstupsen */
  context(): { t: Key; run: () => void } | null {
    const s = this.s, c = this.cat; if (s.step >= N || (!s.on && s.step) || c.y > this.city.col.ground(c.x, c.z) + 0.4) return null; const p = this.spot(s.step), k = STOPS[s.step].k, d = Math.hypot(p.x - c.x, p.z - c.z); if (d > 1.7) return null;
    if (k === 'kitten') return { t: 'sNudge', run: () => this.next() }; return { t: k === 'trail' || k === 'collar' ? 'sSniff' : 'sListen', run: () => this.next() };
  }
  private next() {
    const s = this.s, i = s.step, k = STOPS[i].k, c = this.cat, p = this.spot(i), cat = TOWN.some((q) => q.name === k); c.act(cat || k === 'kitten' ? 'nose' : 'tap'); c.align = { x: c.x, z: c.z, yaw: Math.atan2(p.x - c.x, p.z - c.z) }; s.on = true; s.step++; if (cat) { this.life.sound('chirrup', p.x, p.z, 1); this.prog.meet(k); } else this.life.sound(k === 'kitten' ? 'meow' : 'chirrup', p.x, p.z, 1.6);
    this.life.fx.burst(k === 'kitten' ? 'heart' : 'star', 8, p.x, this.city.col.ground(p.x, p.z) + 0.4, p.z, { c: k === 'kitten' ? [0.95, 0.35, 0.45] : [1, 0.8, 0.3], s: 0.08, v: 0.6, T: 1.2 }); this.cheer(k === 'kitten'); this.tell(k === 'trail' ? t('sTrail') : k === 'collar' ? t('sCollar') : k === 'kitten' ? 'Bučka' : k, `st${i}` as Key); if (k === 'kitten') { this.kit!.dress(true); this.kit!.put(this.kit!.x, this.kit!.z, this.kit!.yaw, 'follow'); } this.prog.add(15); this.keep();
  }
  private end() { const s = this.s; s.on = false; s.step = 0; s.done++; this.bye = true; const m = this.spot(0), a = Math.atan2(this.cat.x - m.x, this.cat.z - m.z) + 1.3; this.kit!.go(m.x + Math.sin(a) * 0.42, m.z + Math.cos(a) * 0.42, a + Math.PI); this.life.fx.burst('heart', 16, m.x, this.city.col.ground(m.x, m.z) + 0.4, m.z, { c: [0.95, 0.35, 0.45], s: 0.1, v: 0.7, r: 0.4, T: 1.8 }); this.cheer(true); this.tell('Mimi', 'stEnd'); this.prog.find('kitten'); this.prog.add(200); this.keep(); }
  private props(i: number) {
    this.clear(); this.propOf = i; const p = this.spot(i), C = this.city.col, y = (x: number, z: number) => C.ground(x, z), nx = STOPS[i + 1];
    if (STOPS[i].k === 'trail') { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d')!; x.fillStyle = '#fff'; for (const [a, b, r, q] of [[16, 21, 6.5, 5.5], [6.5, 13.5, 3.2, 4], [12.5, 7, 3.2, 4.2], [19.5, 7, 3.2, 4.2], [25.5, 13.5, 3.2, 4]]) { x.beginPath(); x.ellipse(a, b, r, q, 0, 0, 7); x.fill(); } const g = new THREE.PlaneGeometry(0.06, 0.06).rotateX(-Math.PI / 2).rotateY(Math.PI), m = new THREE.MeshLambertMaterial({ alphaMap: new THREE.CanvasTexture(cv), color: '#6a3c1c', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); m.defines = { NOSNOW: '' }; const o = new THREE.InstancedMesh(g, m, 60), w = Math.atan2(nx.x - p.x, nx.z - p.z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let n = 0; for (let k = 0; k < 60; k++) { const u = -1.5 + k * 0.13, b = Math.sin(k * 0.22) * 0.25, e = b + (k % 2 ? 0.04 : -0.04), X = p.x + Math.sin(w) * u + Math.cos(w) * e, Z = p.z + Math.cos(w) * u - Math.sin(w) * e; if (C.support(X, Z, y(X, Z) + 1) > y(X, Z) + 0.03) continue; o.setMatrixAt(n++, M.compose(new THREE.Vector3(X, y(X, Z) + 0.012, Z), Q.setFromAxisAngle(U, w + Math.cos(k * 0.22) * 0.35), one)); } o.count = n; o.frustumCulled = false; this.prop = o; }
    else if (STOPS[i].k === 'collar') { const o = new THREE.Group(), a = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 28).rotateX(Math.PI / 2 - 0.25), new THREE.MeshLambertMaterial({ color: '#2f6fc0' })), b = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), new THREE.MeshLambertMaterial({ color: '#e8b52a', emissive: '#5a3c00' })); b.position.set(0.047, 0.012, 0); a.castShadow = b.castShadow = true; o.add(a, b); o.position.set(p.x, y(p.x, p.z) + 0.022, p.z); this.prop = o; }
    if (this.prop) this.group.add(this.prop);
  }
  /** cast = erzählende Katze an ihrem Platz */
  update(dt: number, off: boolean, q: number) {
    const s = this.s, c = this.cat, K = this.life.cats, hud = $('hunt'); this.group.visible = !off; if (this.kit && this.kit.st !== 'off') this.life.traffic.pet = off ? null : this.kit; else this.life.traffic.pet = null;
    if (this.talk > 0 && ((this.talk -= dt) <= 0 || Math.hypot(c.x - this.from.x, c.z - this.from.z) > 14)) this.close();
    const live = s.on || (!s.step && !s.done), i = s.step; if (off) { K.cast = null; if (!hud.hidden) hud.hidden = true; return; }
    // Wer sitzt wo: die nächste Station, die Vorgängerin bleibt sitzen, bis man weg ist; am Ende wartet Mimi
    if ((this.slow -= dt) < 0) { this.slow = 0.5; const want = this.bye || (s.on && i === N) ? 0 : live && i < N && TOWN.some((w) => w.name === STOPS[i].k) ? i : -1; const near = (n: number, r: number) => { const p = STOPS[n]; return Math.hypot(p.x - c.x, p.z - c.z) < r; }; const now = K.cast ? STOPS.findIndex((p) => p.k === K.cast!.name) : -1; if (now >= 0 && now !== want && near(now, 32)) { /* bleibt noch */ } else if (want >= 0 && near(want, 66)) { if (now !== want || !this.spots[want]) { const p = this.spot(want); K.cast = { name: STOPS[want].k, x: p.x, z: p.z }; } } else K.cast = null; if (this.bye && !near(0, 40)) { this.bye = false; this.kit?.off(); }
      const thing = live && i < N && (STOPS[i].k === 'trail' || STOPS[i].k === 'collar') && near(i, 70) && this.city.ringAt(STOPS[i].x, STOPS[i].z); if (thing && this.propOf !== i) this.props(i); else if (!thing && this.propOf >= 0 && !near(this.propOf, 20)) this.clear();
      // Kätzchen: Versteck an der letzten Station, danach immer bei der Katze
      const need = s.on && i >= N - 1; if (need && !this.kit && near(N - 1, 90) || (s.on && i === N && !this.kit)) { this.kit = new Kitten(this.city.col, (x, z) => this.life.cats.near(x, z)); this.group.add(this.kit.group); } const k = this.kit; if (k && !this.bye) { if (!need) k.off(); else if (i === N - 1 && k.st !== 'hide' && this.city.ringAt(STOPS[N - 1].x, STOPS[N - 1].z)) { const p = this.spot(N - 1); k.dress(false); k.put(p.x, p.z, 1, 'hide'); } else if (i === N && k.st === 'off') { k.dress(true); k.beside(c); } } }
    const k = this.kit, walk = c.mode === 'ground' && !c.aloft && c.swim < 0.1 && c.y < this.city.col.ground(c.x, c.z) + 0.35; if (k && k.st !== 'off') { if (k.st === 'follow' && Math.hypot(c.x - this.lx, c.z - this.lz) > 20) k.beside(c); k.update(dt, c, walk, this.cam, q); } this.lx = c.x; this.lz = c.z;
    if (!live) { if (!hud.hidden) hud.hidden = true; return; }
    const home = i === N, p = home ? this.spot(0) : this.spot(i), d = Math.hypot(p.x - c.x, p.z - c.z), kind = home ? '' : STOPS[i].k;
    if (this.propOf === i && (this.spark -= dt) < 0) { this.spark = 0.45; this.life.fx.emit('star', p.x + (Math.random() - 0.5) * 0.3, this.city.col.ground(p.x, p.z) + 0.06, p.z + (Math.random() - 0.5) * 0.3, { c: [1, 0.85, 0.4], s: 0.05, T: 1.4, v: [0, 0.28, 0] }); }
    if ((this.call -= dt) < 0) { this.call = 3 + Math.random() * 2; if (kind === 'kitten' && d < 45) { this.life.sound('meow', p.x, p.z, 1.75); k?.rig.meow(); } else if (home && k && Math.random() < 0.25) { this.life.sound('meow', k.x, k.z, 1.75); k.rig.meow(); } else if (kind && kind !== 'trail' && kind !== 'collar' && d < 16 && d > 2) this.life.sound('meow', p.x, p.z, 1.05); }
    if (home && k && d < 3.2 && Math.hypot(k.x - c.x, k.z - c.z) < 3) { this.end(); return; }
    // Anzeige oben: Ziel, Richtung, Entfernung
    if (!s.on) { if (!hud.hidden) hud.hidden = true; return; } if (hud.hidden) { hud.hidden = false; this.hud = ''; } const listen = kind === 'kitten' && d < 24, a = $('sArrow'); if (a.hidden !== listen) a.hidden = listen; if (!listen) a.style.transform = `rotate(${wrapPi(this.camYaw() - Math.atan2(p.x - c.x, p.z - c.z))}rad)`;
    const line = listen ? '♪' : `${d > 100 ? Math.round(d / 10) * 10 : Math.round(d)} m`, txt = line + i; if (txt !== this.hud) { this.hud = txt; $('sDist').textContent = line; $('sHint').textContent = listen ? t('sHear') : this.goal(); }
  }
}
