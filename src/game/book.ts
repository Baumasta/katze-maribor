import { hyp } from '../util';
import type { Cat } from '../cat/cat';
import type { Life } from '../life/life';
import type { Progress } from './progress';
import type { Quests } from './quests';
import { COAT, COLLAR, Look } from '../cat/look';
import { MICE } from '../life/mice';
import { TOWN } from '../life/cats';
import { BAND } from '../life/town';
import { Key, onLang, t } from '../i18n';
import { TRICKS } from './tricks';
/** Sammelbuch: entdeckte Orte, Katzen, Tiere, Tricks; Belohnungen zum Anziehen */
export const BEASTS = [...MICE, 'fish', 'dove', 'duck', 'swan', 'dog', 'heron', 'squirrel', 'hedgehog', 'bat', 'duckling', 'owl'] as const; export type Beast = (typeof BEASTS)[number];
/** Orte über die acht aus den Aufgaben hinaus */
export const EXTRA = ['school', 'band', 'attic', 'cafe', 'home'] as const; export type Extra = (typeof EXTRA)[number];
type Sum = { place: number; cat: number; beast: number; trick: number; paw: number; tales: number; night: number; all: number };
interface Gift { /** c = Halsband, f = Fell */ k: 'c' | 'f'; id: string; of: keyof Sum; n: number }
export const GIFTS: Gift[] = [{ k: 'c', id: 'bell', of: 'place', n: 5 }, { k: 'c', id: 'bow', of: 'cat', n: 5 }, { k: 'c', id: 'scarf', of: 'trick', n: 8 }, { k: 'c', id: 'fish', of: 'tales', n: 1 }, { k: 'c', id: 'gold', of: 'paw', n: 24 }, { k: 'c', id: 'moon', of: 'night', n: 1 }, { k: 'f', id: 'silver', of: 'beast', n: 5 }, { k: 'f', id: 'siam', of: 'cat', n: 10 }, { k: 'f', id: 'leo', of: 'beast', n: 9 }, { k: 'f', id: 'star', of: 'all', n: 10 }];
const $ = (id: string) => document.getElementById(id)!, IN = new Set(GIFTS.map((g) => g.k + g.id));
export class Book {
  private slow = 1; private wait = 2; /** von main.ts belegt */ note = (_s: string) => {}; cheer = (_big: boolean) => {}; wear = (_l: Partial<Look>) => {}; changed = () => {};
  constructor(private prog: Progress, private quests: Quests, private told: () => number[]) { onLang(() => this.draw()); }
  /** Fell oder Halsband verfügbar? Die einfachen immer */
  has(k: 'c' | 'f', id: string) { return !IN.has(k + id) || this.prog.s.gifts.includes(k + id); }
  beasts(): string[] { const s = this.prog.s; return BEASTS.filter((b) => s.beasts.includes(b) || (s.mice as Record<string, number>)[b] > 0 || (b === 'fish' && this.quests.s.fish > 0) || (b === 'dove' && this.quests.s.dove > 0)); }
  places(): string[] { return EXTRA.filter((p) => this.prog.s.places.includes(p) || (p === 'school' && this.prog.s.finds.includes('school'))); }
  get sum(): Sum { const s = this.prog.s, a = { place: this.quests.s.spot.length + this.places().length, cat: s.cats.length, beast: this.beasts().length, trick: s.tricks.length, paw: this.quests.s.paw.length, tales: this.told()[0] > 0 ? 1 : 0, night: this.told()[1] > 0 ? 1 : 0, all: 0 }; a.all = s.gifts.filter((g) => g !== 'fstar').length + (s.finds.includes('kitten') ? 1 : 0); return a; }
  see(b: Beast) { if (this.prog.s.beasts.includes(b)) return; const was = this.beasts().includes(b); this.prog.s.beasts.push(b); if (was) this.prog.keep(); else { this.prog.add(10, `${t('newBeast')} ${t(('a_' + b) as Key)}`); this.cheer(false); } }
  visit(p: Extra) { if (this.places().includes(p)) return; this.prog.s.places.push(p); this.prog.add(20, `${t('found')} ${t(('l_' + p) as Key)}`); this.cheer(false); }
  update(dt: number, cat: Cat, life: Life, inside: boolean) {
    if ((this.slow -= dt) > 0) return; this.slow = 0.7; if (!inside) { const near = (o: { x: number; z: number }, r: number) => hyp(o.x - cat.x, o.z - cat.z) < r;
      for (const p of life.ponds) for (const d of p.ducks) if (near(d, 5)) this.see(d.kind === 2 ? 'swan' : 'duck'); for (const p of life.ponds) if (p.fish.some((f) => near(f, 1.6))) this.see('fish'); if (life.people.dogs.list.some((d) => near(d, 6))) this.see('dog'); const W = life.wild; if (W.squirrels.some((s) => near(s, 6) && Math.abs(s.y - cat.y) < 7)) this.see('squirrel'); if (W.hogs.some((h) => near(h, 2.2))) this.see('hedgehog'); if (W.bats.some((b) => near(b, 8) && b.y - cat.y < 9)) this.see('bat'); if (life.ponds.some((p) => p.chicks(cat.x, cat.z, 6))) this.see('duckling'); if (life.town.band && near(BAND, 12)) this.visit('band'); }
    if (inside && life.wild.hang.some(([x, y, z]) => hyp(x - cat.x, z - cat.z) < 2.6 && y - cat.y < 3.2)) this.see('bat'); if ((this.wait -= 0.7) > 0) return; const S = this.sum, g = GIFTS.find((q) => !this.prog.s.gifts.includes(q.k + q.id) && S[q.of] >= q.n); if (g) { this.wait = 4; this.prog.s.gifts.push(g.k + g.id); this.prog.keep(); this.note(`${t('newGift')} ${this.name(g)}`); this.cheer(true); this.changed(); }
  }
  private name(g: Gift) { return `${t(g.k === 'c' ? 'collar' : 'coat')} „${t(((g.k === 'c' ? 'b_' : 'f_') + g.id) as Key)}“`.replace(/[„“]/g, (c) => ({ de: c, en: c === '„' ? '“' : '”', sl: c === '„' ? '»' : '«' })[document.documentElement.lang as 'de'] ?? c); }
  /** Bedingung in Worten */
  why(k: 'c' | 'f', id: string) { const g = GIFTS.find((q) => q.k === k && q.id === id); return g ? t(('w_' + g.of) as Key).replace('{n}', String(g.n)) : ''; }
  draw() {
    const S = this.sum, P = this.prog.s, tag = (on: boolean, s: string) => { const e = document.createElement('span'); e.className = on ? 'on' : ''; e.textContent = on ? '✓ ' + s : '?'; return e; }, sp = this.quests.marks.spots, B = this.beasts(), L = this.places();
    $('kPlaces').replaceChildren(...sp.map((s) => tag(s.on, t(s.id))), ...EXTRA.map((p) => tag(L.includes(p), t(('l_' + p) as Key)))); $('kBeasts').replaceChildren(...BEASTS.map((b) => tag(B.includes(b), t(((MICE as readonly string[]).includes(b) ? 'm_' + b : 'a_' + b) as Key)))); $('kTricks').replaceChildren(...TRICKS.map((q) => tag(P.tricks.includes(q), t(('k_' + q) as Key))));
    const N: [string, number, number][] = [['nPlaces', S.place, sp.length + EXTRA.length], ['nCats', S.cat, TOWN.length], ['nBeasts', S.beast, BEASTS.length], ['nTricks', S.trick, TRICKS.length]]; for (const [id, a, b] of N) $(id).textContent = `${a} / ${b}`;
    $('gifts').replaceChildren(...GIFTS.map((g) => { const on = P.gifts.includes(g.k + g.id), b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span'), n = document.createElement('b'), h = document.createElement('small'); i.style.background = on ? (g.k === 'c' ? (COLLAR as Record<string, string>)[g.id] : (COAT as Record<string, { chip: string }>)[g.id].chip) : 'rgba(0,0,0,.12)'; n.textContent = this.name(g); h.textContent = on ? t('putOn') : `${this.why(g.k, g.id)} (${Math.min(S[g.of], g.n)}/${g.n})`; s.append(n, h); b.append(i, s); b.disabled = !on; b.className = on ? 'on' : ''; b.onclick = () => this.wear(g.k === 'c' ? { collar: g.id as Look['collar'] } : { coat: g.id as Look['coat'] }); return b; }));
  }
}
