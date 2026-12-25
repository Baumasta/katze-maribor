import * as THREE from 'three';
import map from '../data/map.json';
import { buildTextures, worldMaterial } from './textures';
import { Geo, Tiles } from './geo';
import { buildGround, buildMarks } from './ground';
import { buildBuildings } from './buildings';
import { buildTrees } from './trees';
import { buildCars } from './cars';
import { buildProps, buildWalls } from './props';
import { buildHills, buildSky } from './sky';
import { Grass } from './grass';
import { Collision } from '../collision';
import { Field } from './field';

export interface City { group: THREE.Group; col: Collision; fields: Field[]; sky: THREE.Mesh; hills: THREE.Mesh; grass: Grass; streets: { name: string; p: number[] }[] }
const tick = () => new Promise<void>((r) => setTimeout(r));
export async function buildCity(aniso: number): Promise<City> {
  const m = map as any, group = new THREE.Group(), col = new Collision();
  const tex = buildTextures(aniso), mat = worldMaterial(tex); await tick();
  const ground = new Geo(); buildGround(m, col, ground);
  const gm = new THREE.Mesh(ground.build(), mat); gm.receiveShadow = true; gm.matrixAutoUpdate = false; group.add(gm); await tick();
  const marks = new Tiles(120); buildMarks(m, col, marks);
  const mm = mat.clone(); mm.onBeforeCompile = mat.onBeforeCompile; mm.polygonOffset = true; mm.polygonOffsetFactor = -2; mm.polygonOffsetUnits = -4;
  group.add(...marks.meshes(mm, false));
  const T = new Tiles(70); buildBuildings(m.buildings, col, T); buildWalls(m, col, T); group.add(...T.meshes(mat)); await tick();
  const fields = [...buildTrees(m, col, mat), ...buildCars(m, col, mat), ...buildProps(m, col, mat)]; for (const f of fields) group.add(...f.meshes);
  const sky = buildSky(), hills = buildHills(), grass = new Grass(col); group.add(sky, hills, grass.mesh);
  return { group, col, fields, sky, hills, grass, streets: m.streets.map((s: any[]) => ({ name: s[0], p: s.slice(1) })) };
}
