import { hyp } from '../util';
import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Audio } from '../audio';
import { Body } from '../life/swarm';
import { LEVEL } from '../world/water';
import { Key, lang, onLang, t } from '../i18n';
import { load, save, shared } from '../store';
/** Freiwillige Aufgaben ohne Zeitdruck: Fische, Tauben, goldene Pfoten, Orte, Aussicht. Alles zählt nebenbei mit. */
const PAWS: [number, number, number?][] = [ // x, z, Höhe über Boden; Lagen geprüft: von der Straße aus zu Fuß erreichbar
  [9.3, -14.6, 0.74], [11.3, -25.3], [-89.8, -54.8], [-381.3, -36.8], [-257.8, -164.3], [-329.8, -291.8], [126.3, -188.3], [133.8, -355.3], [69.3, -540.3], [-400.8, -1023.3], [-905.8, -619.8], [-142.8, 422.3],
  [-239.8, 299.3], [-497.8, 486.3], [-620.8, 544.8], [-283.3, 739.8], [-239.3, 797.8], [-622.8, 753.8], [-781.8, 749.3], [-780.3, 665.3], [-434.6, 860], [-472.4, 866], [-461.3, 960.8], [226.3, 242.3]];
const SPOTS: { id: Key; x: number; z: number; r: number }[] = [{ id: 'pPyramid', x: 55, z: -495, r: 32 }, { id: 'sVine', x: -567, z: 766, r: 13 }, { id: 'pSquare', x: -478, z: 675, r: 26 }, { id: 'pPonds', x: -270, z: -680, r: 45 }, { id: 'pPark', x: -200, z: 0, r: 60 }, { id: 'sDom', x: -502, z: 498, r: 34 }, { id: 'sCastle', x: -218, z: 315, r: 40 }, { id: 'sBridge', x: -434.6, z: 857, r: 30 }];
const GOAL = { fish: 10, dove: 8, paw: PAWS.length, spot: SPOTS.length, high: 1, tall: 10 }, IDS = ['fish', 'dove', 'paw', 'spot', 'tall', 'high'] as const; type Id = (typeof IDS)[number];
const TXT: Record<Id, [Key, Key]> = { fish: ['gFish', 'gFishH'], dove: ['gDove', 'gDoveH'], paw: ['gPaw', 'gPawH'], spot: ['gSpot', 'gSpotH'], high: ['gHigh', 'gHighH'], tall: ['gTall', 'gTallH'] };
interface State { fish: number; dove: number; paw: number[]; spot: number[]; high: number; tall: number }
const $ = (id: string) => document.getElementById(id)!, zero = (): State => ({ fish: 0, dove: 0, paw: [], spot: [], high: 0, tall: 0 });
export class Quests {
  s: State; group = new THREE.Group(); private paws: THREE.Mesh[] = []; private time = 0; private slow = 0; private noteT = 0; private doves = 0; private armed = 0; canCatch = false; private spark = 0; private alt = false; private altT = '';
  constructor(private city: City, private life: Life, private audio: Audio) {
    this.s = this.read(); shared('ziele', () => { this.s = this.read(); this.list(); });
    const b = new Body().set(0); b.ball([0, -0.03, 0], [0.062, 0.05, 0.022], 14, 8); for (const [x, y, q] of [[-0.066, 0.022, 0.023], [-0.024, 0.056, 0.026], [0.024, 0.056, 0.026], [0.066, 0.022, 0.023]]) b.ball([x, y, 0], [q, q * 1.25, 0.018], 10, 7); const g = b.build(), m = new THREE.MeshPhongMaterial({ color: '#f2b32a', emissive: '#8a5200', specular: '#fff3c4', shininess: 60 }); m.defines = { GLOWS: '' };
    PAWS.forEach(([x, , h = 0], i) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.visible = false; o.position.set(x, h, PAWS[i][1]); this.paws.push(o); this.group.add(o); });
    $('bReset').onclick = () => { if (this.armed <= 0) { this.armed = 4; $('bReset').textContent = t('gSure'); setTimeout(() => { this.armed = 0; $('bReset').textContent = t('gReset'); }, 4000); } else { this.armed = 0; this.s = zero(); this.keep(); this.onReset(); $('bReset').textContent = t('gDone'); } }; onLang(() => this.list()); this.list();
  }
  private read(): State {
    const s = load<Partial<State>>('ziele', {}), z = zero(), num = (v: unknown, m: number) => (typeof v === 'number' && v > 0 ? Math.min(Math.floor(v), m) : 0), arr = (v: unknown, m: number) => (Array.isArray(v) ? [...new Set(v)].filter((q) => Number.isInteger(q) && q >= 0 && q < m) as number[] : []); return { ...z, fish: num(s.fish, 9999), dove: num(s.dove, 9999), paw: arr(s.paw, PAWS.length), spot: arr(s.spot, SPOTS.length), high: num(s.high, 1), tall: num(s.tall, 10) };
  }
  private n(k: Id) { const v = this.s[k]; return typeof v === 'number' ? v : v.length; }
  private keep() { save('ziele', this.s); this.list(); }
  list() { $('goals').replaceChildren(...IDS.map((k) => { const n = Math.min(this.n(k), GOAL[k]), li = document.createElement('li'), a = document.createElement('b'), c = document.createElement('span'), h = document.createElement('small'), p = document.createElement('i'); li.className = n >= GOAL[k] ? 'done' : ''; a.textContent = t(TXT[k][0]); c.textContent = `${n} / ${GOAL[k]}`; h.textContent = k === 'spot' ? SPOTS.map((s, i) => (this.s.spot.includes(i) ? '✓ ' : '· ') + t(s.id)).join('  ') : t(TXT[k][1]); p.style.setProperty('--w', (n / GOAL[k]) * 100 + '%'); li.append(a, c, p, h); return li; })); }
  /** Meldungen nacheinander: höchstens drei in der Reihe, je rund 2 s, die letzte 3,2 s */ private line: string[] = [];
  note(s: string) { if (this.noteT > 0 && s !== this.said) { const L = this.line; if (L.at(-1) === s) return; if (L.length > 1) L.shift(); L.push(s); this.noteT = Math.min(this.noteT, Math.max(0.05, 2 - (3.2 - this.noteT))); return; } this.said = s; $('note').textContent = s; $('note').style.opacity = '1'; this.noteT = 3.2; }
  private said = '';
  private got(k: Id, txt: string) { const n = this.n(k), full = n === GOAL[k]; this.keep(); if (k === 'paw' && n === 1) navigator.storage?.persist?.().catch(() => {}); /* den Browser bitten, den Spielstand nicht zu löschen (Safari: nach 7 Tagen Pause) */ if (n <= GOAL[k]) this.note(`${txt}  ${n} / ${GOAL[k]}`); if (full) this.note(`${t(TXT[k][0])}: ${t('gFull')}`); this.audio.s?.chime(true, full); }
  /** Taste „Fangen“ */
  grab(cat: Cat) { const p = this.life.ponds.find((q) => q.pond.shore(cat.x, cat.z) > -0.6); if (!p) return; const hit = p.grab(cat.x + Math.sin(cat.yaw) * 0.2, cat.z + Math.cos(cat.yaw) * 0.2); this.city.spray.burst(cat.x + Math.sin(cat.yaw) * 0.3, p.pond.y + LEVEL, cat.z + Math.cos(cat.yaw) * 0.3, 26, 0.9, 1.4); this.audio.s?.splash(0.5); cat.rig.meow(); if (hit) { this.s.fish++; this.got('fish', t('gFishOk')); } else this.note(t('gFishNo')); }
  onReset = () => {};
  found(i: number) { return this.s.paw.includes(i); }
  /** Punkte für die Karte */
  get marks() { return { paws: PAWS.filter((_, i) => this.found(i)), spots: SPOTS.map((s, i) => ({ ...s, on: this.s.spot.includes(i) })) }; }
  update(dt: number, cat: Cat) {
    this.time += dt; if (this.noteT > 0 && (this.noteT -= dt) <= 0) { const s = this.line.shift(); if (s === undefined) $('note').style.opacity = '0'; else { this.noteT = 0; this.said = ''; this.note(s); if (this.line.length) this.noteT = 2; } } const C = this.city.col;
    const near = this.life.ponds.some((p) => p.near < 1.05) && !cat.aloft && cat.mode === 'ground'; if (near !== this.canCatch) $('bCatch').hidden = !(this.canCatch = near);
    const dv = this.life.doves.scared; if (dv > this.doves) { this.s.dove += dv - this.doves; this.doves = dv; this.got('dove', t('gDoveOk')); }
    let close = 1e9, ci = -1; PAWS.forEach(([x, z, h = 0], i) => { const o = this.paws[i], d = hyp(x - cat.x, z - cat.z), on = d < 90 && !this.found(i); o.visible = on; if (!on) return; const y = (C.deck(x, z) ?? C.ground(x, z)) + h; o.position.y = y + 0.22 + Math.sin(this.time * 2 + i) * 0.025; o.rotation.y = this.time * 1.4 + i; o.scale.setScalar(1.15); if (d < 0.42 && Math.abs(cat.y - y) < 0.7) { this.s.paw.push(i); o.visible = false; this.got('paw', t('gPawOk')); } else if (d < close) { close = d; ci = i; } });
    if (ci >= 0 && close < 22 && (this.spark -= dt) < 0) { this.spark = 0.8 + close * 0.14; const a = this.audio.at(PAWS[ci][0], PAWS[ci][1], cat, cat.yaw); this.audio.s?.tone([2093, 2093], 0.25, 0.012 * (1 - close / 24), 0, a.pan); this.audio.s?.tone([3136, 3136], 0.3, 0.009 * (1 - close / 24), 0.09, a.pan); } // leises Glitzern verrät die Nähe
    const hi = cat.aloft ? Math.floor(cat.height + 0.12) : 0; if (hi > this.s.tall && hi <= 10) { this.s.tall = hi; if (hi === 10) this.got('tall', t('gTallOk')); else this.keep(); }
    { const h = cat.height, on = h > 1; if (on !== this.alt) $('alt').hidden = !(this.alt = on); if (on) { const x = h.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m'; if (x !== this.altT) { this.altT = x; $('altN').textContent = x; $('alt').style.setProperty('--h', Math.min(100, h * 10) + '%'); } } }
    if ((this.slow -= dt) > 0) return; this.slow = 0.4; SPOTS.forEach((s, i) => { if (!this.s.spot.includes(i) && hyp(s.x - cat.x, s.z - cat.z) < s.r) { this.s.spot.push(i); this.got('spot', t('gSpotOk') + ' ' + t(s.id)); } }); if (!this.s.high && cat.aloft && cat.y > 90 && cat.height > 1.8) { this.s.high = 1; this.got('high', t('gHighOk')); }
  }
}
