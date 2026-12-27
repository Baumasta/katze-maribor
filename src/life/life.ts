import { hyp } from '../util';
import { COLD, Swarm } from './swarm';
import { season } from '../world/season';
import { Piles } from './piles';
import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import { PondLife } from './pond';
import { RiverLife } from './river';
import { Doves, People, type Seat } from './people';
import { Strays } from './cats';
import { Traffic } from './traffic';
import { Fx } from './fx';
import { Mice } from './mice';
import { Env, Toys } from './toys';
import { Pupils } from './pupils';
import { Wild } from './wild';
import { drivers, rush, Town, walkers } from './town';
import { CURB } from '../collision';
/** Höchstzahlen je Grafikstufe: Fußgänger, Autos, Busse, Räder, Tauben */
const COUNT = [[9, 5, 1, 2, 8], [18, 9, 1, 4, 15], [30, 13, 2, 6, 25], [36, 15, 3, 7, 30]];
/** Hunde und andere Katzen je Grafikstufe */
const PETS = [[1, 1], [2, 2], [3, 3], [4, 3]];
/** Alles, was sich außer der Katze bewegt; simuliert nur in ihrem Umkreis */
export class Life {
  fx = new Fx(); piles!: Piles; mice: Mice; toys: Toys; env: Env = { night: 0, rain: 0, snow: 0 }; group = new THREE.Group(); ponds: PondLife[]; traffic: Traffic; people: People; doves: Doves; pupils: Pupils; hour = 13; /** Schonung 0–3 (render.ts) */ ease = 0; uC = COLD; river: RiverLife | null = null; cats: Strays; town: Town; wild: Wild; /** Tierlaute und Begrüßung, von main.ts belegt */ sound = (_k: 'meow' | 'chirrup' | 'bark' | 'scold' | 'snuffle' | 'hiss' | 'hoot', _x: number, _z: number, _p: number) => {}; hello = (_name: string) => {}; private lx = 0; private lz = 0;
  constructor(private city: City, private cam: THREE.PerspectiveCamera) {
    this.mice = new Mice(city, this.fx); this.toys = new Toys(city, this.fx); this.piles = new Piles(city, this.toys); this.group.add(this.piles.group, this.toys.group, this.mice.group, this.fx.points); this.cats = new Strays(city.col, (k, x, z, p) => this.sound(k, x, z, p), (n) => this.hello(n)); this.ponds = city.col.ponds.map((p) => new PondLife(p, city.spray)); const net = city.base.net; this.traffic = new Traffic(net, city.base.box, city.mat, city.col); this.people = new People(net, city.col); this.doves = new Doves(net, city.col); this.pupils = new Pupils(city.col, this.people); this.group.add(this.pupils.group); this.town = new Town(city, this.people); this.group.add(this.town.group); this.wild = new Wild(city); this.wild.sound = (k, x, z) => this.sound(k, x, z, 1); this.group.add(this.wild.group); const rv = city.col.ponds.find((p) => p.y < -5); if (rv) { this.river = new RiverLife(rv, city.col, city.mat); this.group.add(this.river.group); } this.group.add(...this.ponds.map((p) => p.group), this.traffic.group, this.people.group, this.doves.sw.mesh, this.cats.group); this.people.woof = (x, z, s) => this.sound('bark', x, z, s);
  }
  private kidsAt(cat: Cat) { for (const m of this.pupils.kids) if (hyp(m.x - cat.x, m.z - cat.z) < 3) this.city.col.moving(m.x, m.z, 0.12, 0.12, m.yaw, m.y - CURB, m.y + 2, 3); }
  private stroke(dt: number, cat: Cat) { const P = this.people, A = cat.actor; P.calm = cat.v < 0.05 && cat.mode === 'ground' && !cat.aloft && !cat.nest && cat.swim < 0.1 && !cat.sneaking && !this.mice.held && (!A.k || A.k === 'pet' || A.k === 'groom' || A.k === 'tFive' || A.k === 'tPaw') && cat.y < this.city.col.ground(cat.x, cat.z) + 0.1 ? P.calm + dt : 0; const on = !!P.hand && P.calm > 0; if (on && A.k !== 'pet' && !A.lock) cat.act('pet'); if (!on && A.k === 'pet') A.start(null); cat.purr = on; if (on) { this.toys.find('pet'); if ((this.beat -= dt) < 0) { this.beat = 0.38; this.fx.emit('heart', cat.x + (Math.random() - 0.5) * 0.25, cat.vis + 0.34, cat.z + (Math.random() - 0.5) * 0.25, { c: [0.93, 0.25, 0.36], s: 0.075, T: 1.5, v: [(Math.random() - 0.5) * 0.12, 0.24, (Math.random() - 0.5) * 0.12] }); } } }
  private beat = 0; private look = 0; private keen = 4; private prey: { x: number; y: number; z: number } | null = null; private at = { x: 0, y: 0, z: 0 };
  /** Mäuse und Vögel in der Nähe ziehen den Blick der Katze an; Suche fünfmal je Sekunde */
  private attend(dt: number, cat: Cat) { if ((this.look -= dt) < 0) { this.look = 0.2; let b = 1e9; const p0 = this.prey; this.prey = null; const f = (o: { x: number; y: number; z: number }, r: number, w: number) => { const d = hyp(o.x - cat.x, o.z - cat.z); if (d > r || d < 0.25 || Math.abs(o.y - cat.y) > 6) return; const c = d * w * (o === p0 ? 0.7 : 1); if (c < b) { b = c; this.prey = o; } }; for (const m of this.mice.list) if (!m.away) f(m, 9, 0.6); if (!this.inside) { for (const o of this.doves.list) f(o, 12, 1); for (const p of this.ponds) for (const o of p.ducks) f({ x: o.x, y: p.pond.y, z: o.z }, 10, 1.4); for (const o of this.wild.squirrels) f(o, 13, 0.55); for (const o of this.wild.hogs) f(o, 5, 0.8); for (const o of this.wild.bats) f(o, 9, 0.9); } } const p = this.prey; if (p) { this.at.x = p.x; this.at.y = p.y + 0.08; this.at.z = p.z; } /* 3 bis 7 s Neugier, dann Pause */ if ((this.keen -= dt) < -3) this.keen = 3 + Math.random() * 4; else if (!p && this.keen > 0) this.keen = 4; cat.watch = p && this.keen > 0 ? this.at : null; }
  /** Katze ist in einem Innenraum: draußen ruht alles, nur Mäuse, Spielsachen und Zeichen laufen */ inside = false;
  /** Gäste in einem kleinen Innenraum, null = Schule */ private guests: Seat[] | null = null; showGuests(s: Seat[]) { this.guests = s; }
  setInside(on: boolean, holes: [number, number, number, boolean][] | null = null, guests: Seat[] | null = null) { this.inside = on; this.guests = on ? guests : null; for (const g of this.group.children) if (g !== this.toys.group && g !== this.wild.group && g !== this.mice.group && g !== this.fx.points && (g !== this.pupils.group || guests) && (g !== this.people.group || !guests)) g.visible = !on; if (guests || !on) { this.people.men.length = 0; this.people.seats = []; this.people.warm = true; } this.pupils.setInside(on && !guests); this.wild.clear(); if (!on) this.wild.hang = []; this.mice.clear(); this.mice.fixed = on ? holes : null; this.toys.setInside(on); }
  /** Andrang je nach Tageszeit und Wetter */ crowd = 1;
  update(dt: number, cat: Cat, q: number) {
    COLD.value = this.guests ? 0 : this.env.snow > 0.12 || season.now === 'winter' ? 1 : 0; Swarm.eye.x = cat.x; Swarm.eye.z = cat.z; Swarm.eye.r = [19, 26, 32, 36][q];
    this.cats.sunny = this.env.night < 0.25 && this.env.rain < 0.1 && this.env.snow < 0.1;
    this.attend(dt, cat);
    if (this.inside) { this.wild.updateInside(); this.city.col.dyn.length = 0; this.people.hand = null; if (this.guests) { this.people.seats = this.guests; this.people.fine = q > 0; this.people.most = 6; this.people.nah = 12; this.people.update(dt, cat, this.cam, 0, 0, []); for (const m of this.people.men) if (hyp(m.x - cat.x, m.z - cat.z) < 3) this.city.col.moving(m.x, m.z, 0.15, 0.15, m.yaw, m.y - 0.12, m.y + (m.up ? 1.7 : 1.1), 3); } else { this.pupils.update(dt, cat, 10, 0, 0, [5, 7, 9, 10][q]); this.kidsAt(cat); } this.stroke(dt, cat); this.lx = cat.x; this.lz = cat.z; this.mice.update(dt, cat, q); this.fx.update(dt); this.toys.update(dt, cat, q, this.env, 0); return; }
    const k = this.crowd, c = COUNT[q].map((v, i) => Math.round(v * (i === 2 ? (this.hour > 5 && this.hour < 23 ? 1 : 0) : i === 1 ? drivers(this.hour) * (0.7 + 0.3 * k) : i === 3 ? Math.min(1, k * walkers(this.hour)) : i === 0 ? Math.min(1.1, k * walkers(this.hour) * (this.town.band ? 1.5 : 1)) : k))), vx = dt > 0 ? (cat.x - this.lx) / dt : 0, vz = dt > 0 ? (cat.z - this.lz) / dt : 0, jump = hyp(cat.x - this.lx, cat.z - this.lz) > 2.5; this.lx = cat.x; this.lz = cat.z;
    for (const p of this.ponds) { p.density = [0.5, 0.8, 1, 1][q]; p.group.position.y = p.pond.y; p.update(dt, cat.x, cat.z, cat.y - p.pond.y, cat.v, cat.swim); if (p.hiss) { this.sound('hiss', p.hiss.x, p.hiss.z, 1); p.hiss = null; } }
    this.river?.update(dt, cat.x, cat.z); this.town.update(dt, cat, this.hour, this.env, q); { const r = rush(this.hour); this.people.haste = 1 + 0.18 * r; this.people.kidsOut = this.hour > 6.7 && this.hour < 8 && hyp(cat.x + 24, cat.z + 34) < 170; this.people.most = (q > 2 ? 9 : 6) - Math.round(this.ease * 1.4); } this.people.fine = q > 0; this.people.nah = (q > 2 ? 17 : 12) * (1 - 0.12 * this.ease); this.people.update(dt, cat, this.cam, c[0], PETS[q][0], this.traffic.movers); this.pupils.update(dt, cat, this.hour, this.env.night, Math.max(this.env.rain, this.env.snow * 0.3), [9, 15, 22, 24][q]); if (jump) { this.cats.refresh(); if (hyp(vx, vz) * dt > 25) { this.mice.clear(); this.wild.clear(); } } this.wild.update(dt, cat, q, this.env.night, Math.max(this.env.rain, this.env.snow)); this.mice.update(dt, cat, q); this.fx.update(dt); this.cats.update(dt, cat, this.cam, PETS[q][1], q); this.traffic.fine = q > 0; this.traffic.update(dt, { x: cat.x, z: cat.z, y: cat.y, vx: jump ? 0 : vx, vz: jump ? 0 : vz, free: !cat.aloft }, this.people.road, this.cam, [c[1], c[2], c[3]]); this.doves.update(dt, cat, c[4]);
    // bewegliche Hindernisse für die Katze
    const col = this.city.col; col.dyn.length = 0; for (const m of this.traffic.movers) if (hyp(m.x - cat.x, m.z - cat.z) < m.hl + 4) { if (m.kind === 4) col.moving(m.x, m.z, 0.12, m.hl - 0.05, m.yaw, m.y, m.y + 1.75, 3); else col.moving(m.x, m.z, m.hw * 0.95, m.hl - 0.04, m.yaw, m.y + 0.1, m.y + (m.kind === 3 ? 3.1 : m.top)); }
    for (const d of this.people.dogs.list) if (hyp(d.x - cat.x, d.z - cat.z) < 3) col.moving(d.x, d.z, 0.11 * d.s, 0.3 * d.s, d.yaw, d.y - CURB, d.y + 2, 3);
    for (const h of this.wild.hogs) if (hyp(h.x - cat.x, h.z - cat.z) < 3) col.moving(h.x, h.z, 0.075, 0.095, h.yaw, h.y - CURB, h.y + 0.13, 3);
    for (const m of this.people.men) if (!m.sit && hyp(m.x - cat.x, m.z - cat.z) < 3) col.moving(m.x, m.z, 0.15, 0.15, m.yaw, m.y - CURB, m.y + 2.6, 3);
    this.kidsAt(cat);
    this.stroke(dt, cat); this.toys.update(dt, cat, q, this.env, 0); this.piles.update(dt, cat, this.env.snow > 0.4);
  }
}
