import { Key, onLang, t } from '../i18n';
import { catchUp, load, save, shared } from '../store';
import { TOWN } from '../life/cats';
import { MICE, MouseKind, MOUSE_PTS } from '../life/mice';
/** Punkte, Fang-Serie, Entdeckungen und Katzen-Titel (localStorage) */
export const RANKS: [Key, number][] = [['r0', 0], ['r1', 60], ['r2', 180], ['r3', 400], ['r4', 800], ['r5', 1400], ['r6', 2300], ['r7', 3600], ['r8', 5400], ['r9', 8000]];
export const FINDS = ['ball', 'yarn', 'box', 'pot', 'laser', 'fly', 'glow', 'nip', 'scratch', 'wallow', 'groom', 'pet', 'treat', 'alarm', 'bell', 'school', 'piano', 'guitar', 'chalk', 'snack', 'window', 'friend', 'shycat', 'tag', 'race', 'kitten', 'thief', 'leaf', 'star', 'storm', 'rainbow'] as const; export type Find = (typeof FINDS)[number];
interface State { pts: number; mice: Partial<Record<MouseKind, number>>; best: number; finds: Find[]; mini: Record<string, number>; tricks: string[]; /** Namen der bekannten Katzen */ cats: string[]; /** Sammelbuch: gesehene Tiere, Orte, freigeschaltete Belohnungen */ beasts: string[]; places: string[]; gifts: string[]; /** Fundstücke in den Höfen */ nooks: string[] }
const $ = (id: string) => document.getElementById(id)!, num = (v: unknown) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0);
/** kurze Wörter aus dem Speicher, sonst nichts */
const words = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((q): q is string => typeof q === 'string' && /^[a-z]{1,10}$/.test(q)))].slice(0, 60) : []);
export class Progress {
  s: State; streak = 0; private left = 0; note = (_s: string) => {}; /** Sammelbuch neu zeichnen */ also = () => {}; cheer = (_big: boolean) => {};
  constructor() { this.s = this.read(); shared('erfolg', () => { this.s = this.read(); this.draw(); }); onLang(() => this.draw()); }
  private read(): State { const s = load<Partial<State>>('erfolg', {}) ?? {}, m = (s.mice ?? {}) as any, mi = (s.mini ?? {}) as any; return { pts: num(s.pts), mice: Object.fromEntries(MICE.map((k) => [k, num(m[k])])), best: num(s.best), finds: Array.isArray(s.finds) ? FINDS.filter((f) => s.finds!.includes(f)) : [], mini: Object.fromEntries(Object.keys(mi).filter((k) => /^[a-z]{1,8}$/.test(k)).map((k) => [k, typeof mi[k] === 'number' && mi[k] > 0 ? mi[k] : 0])), tricks: Array.isArray(s.tricks) ? s.tricks.filter((q) => typeof q === 'string').slice(0, 40) : [], cats: Array.isArray(s.cats) ? TOWN.map((c) => c.name).filter((n) => s.cats!.includes(n)) : [], beasts: words(s.beasts), places: words(s.places), gifts: words(s.gifts), nooks: words(s.nooks) }; }
  get rank() { let r = 0; RANKS.forEach(([, n], i) => { if (this.s.pts >= n) r = i; }); return r; }
  get total() { return MICE.reduce((a, k) => a + (this.s.mice[k] ?? 0), 0); }
  keep() { save('erfolg', this.s); this.draw(); }
  /** Punkte gutschreiben; meldet einen neuen Titel */
  add(n: number, txt = '') { catchUp(); const r = this.rank; this.s.pts += n; this.keep(); if (this.rank > r) { this.note(t('newRank').replace('{r}', t(RANKS[this.rank][0]))); this.cheer(true); } else if (txt) this.note(`${txt}  +${n}`); }
  mouse(k: MouseKind) { this.streak = Math.min(this.streak + 1, 99); this.left = 60; const m = Math.min(5, this.streak), n = MOUSE_PTS[k] * m; this.s.mice[k] = (this.s.mice[k] ?? 0) + 1; this.s.best = Math.max(this.s.best, this.streak); const txt = t(('m_' + k) as Key) + (this.streak > 1 ? `  ×${m}` : ''); this.cheer(k === 'gold'); this.add(n, txt); return n; }
  miss() { if (this.streak > 2) this.note(t('streakEnd').replace('{n}', String(this.streak))); this.streak = 0; }
  /** Entdeckung: beim ersten Mal 30 Punkte, danach still */
  find(f: Find) { if (this.s.finds.includes(f)) return false; this.s.finds.push(f); this.add(30, `${t('found')} ${t(('d_' + f) as Key)}`); this.cheer(false); return true; }
  /** andere Katze kennengelernt */
  meet(name: string) { if (this.s.cats.includes(name)) return false; this.s.cats.push(name); this.add(20, `${t('met').replace('{n}', name)} ${this.s.cats.length}/${TOWN.length}`); if (this.s.cats.length === TOWN.length) { this.cheer(true); this.add(200, t('metAll')); } return true; }
  update(dt: number) { if (this.streak && (this.left -= dt) < 0) this.streak = 0; }
  reset() { this.s = { pts: 0, mice: {}, best: 0, finds: [], mini: {}, tricks: [], cats: [], beasts: [], places: [], nooks: [], gifts: this.s.gifts }; this.streak = 0; this.keep(); }
  draw() {
    const s = this.s, r = this.rank, nx = RANKS[r + 1], el = (n: string, c: string, x = '') => { const e = document.createElement(n); e.className = c; e.textContent = x; return e; }, box = $('rank'); const bar = el('i', 'bar'); bar.style.setProperty('--w', (nx ? ((s.pts - RANKS[r][1]) / (nx[1] - RANKS[r][1])) * 100 : 100) + '%');
    box.replaceChildren(el('b', '', t(RANKS[r][0])), el('span', '', `${s.pts} ${t('pts')}`), bar, el('small', '', nx ? t('nextRank').replace('{n}', String(nx[1] - s.pts)) : t('topRank')));
    $('mice').replaceChildren(...MICE.map((k) => { const e = el('span', 'm ' + k, `${t(('m_' + k) as Key)}: ${s.mice[k] ?? 0}`); return e; }), el('span', 'm', `${t('bestStreak')}: ${s.best}`)); $('friends').replaceChildren(...TOWN.map((c) => { const on = s.cats.includes(c.name); return el('span', on ? 'on' : '', on ? `✓ ${c.name} · ${t(('f_' + c.coat) as Key)}` : '?'); })); $('finds').replaceChildren(...FINDS.map((f) => { const on = s.finds.includes(f); return el('span', on ? 'on' : '', on ? '✓ ' + t(('d_' + f) as Key) : '?'); })); this.also();
  }
}
