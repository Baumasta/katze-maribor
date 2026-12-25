import * as THREE from 'three';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import { PondLife } from './pond';
/** Alles, was sich außer der Katze bewegt; simuliert nur in ihrem Umkreis */
export class Life {
  group = new THREE.Group(); ponds: PondLife[];
  constructor(city: City, _cam: THREE.PerspectiveCamera) { this.ponds = city.col.ponds.map((p) => new PondLife(p, city.spray)); this.group.add(...this.ponds.map((p) => p.group)); }
  update(dt: number, cat: Cat, q: number) { for (const p of this.ponds) { p.density = [0.5, 0.8, 1][q]; p.update(dt, cat.x, cat.z, cat.y, cat.v, cat.swim); } }
}
