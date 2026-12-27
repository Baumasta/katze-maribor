import * as THREE from 'three';
import type { View } from '../render';
import type { City } from './city';

/** Aufnahme der Stadt für die Fenster eines Innenraums: Bild und Matrix von der Blickrichtung im Raum zum Bildpunkt */
export interface Look { tex: THREE.Texture; m: THREE.Matrix4 }
/** Blick aus dem Haus: Standort x, z, Höhe über Gelände, Blickwinkel yaw, Drehung vom Raum zur Stadt */
export interface Peek { x: number; z: number; h: number; yaw: number; turn: number; tilt?: number }
export type InnerId = 'haus' | 'cafe' | 'schule';
/** Zugänge zu den kleinen Innenräumen (rooms.ts); n = Richtung aus der Tür hinaus */
export const HATCH = { x: 15.45, z: -18.46 };
export const GATES: { id: 'haus' | 'cafe'; x: number; z: number; n: number; looks: Peek[] }[] = [
  { id: 'haus', x: 13.88, z: -18.43, n: -Math.PI / 2, looks: [{ x: 13.2, z: -18.43, h: 1, yaw: -Math.PI / 2, turn: 0 }, { x: 28.9, z: -19, h: 9, yaw: Math.PI / 2, turn: 0, tilt: -0.06 }, { x: 13.6, z: -18.43, h: 14.2, yaw: -Math.PI / 2, turn: 0, tilt: -0.05 }, { x: 20.8, z: -26, h: 15.6, yaw: Math.PI, turn: 0, tilt: 0.08 }, { x: 13.3, z: -18.43, h: 5, yaw: -Math.PI / 2, turn: 0, tilt: -0.08 }] },
  { id: 'cafe', x: -461.57, z: 701.95, n: 2.905, looks: [{ x: -461.2, z: 700.4, h: 1.3, yaw: 2.905, turn: 2.905 - Math.PI }] }];
/** macht die Aufnahmen; die Stadt muss dafür noch sichtbar sein. Die Texturen gehören dem Aufrufer. */
export function peek(view: View, city: City, list: Peek[], hide: THREE.Object3D[]) {
  const was = hide.map((o) => o.visible); for (const o of hide) o.visible = false; const w = [384, 576, 768, 896][view.q], h = Math.round(w * 0.62), cam = new THREE.PerspectiveCamera(84, w / h, 0.15, view.cam.far), out: Look[] = [], rts: THREE.WebGLRenderTarget[] = [], pm = new THREE.Matrix4(), fr = new THREE.Frustum();
  try { for (const p of list) { const y = city.col.terrain(p.x, p.z) + p.h, t = p.tilt ?? 0; cam.position.set(p.x, y, p.z); cam.lookAt(p.x + Math.sin(p.yaw) * Math.cos(t), y + Math.sin(t), p.z + Math.cos(p.yaw) * Math.cos(t)); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); for (const f of city.fields) f.update(fr, cam.position, [0.5, 0.75, 1, 1.15][view.q]);
    city.sky.position.copy(cam.position); city.hills.position.set(cam.position.x * 0.8, 0, cam.position.z * 0.8); const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: view.q > 1 ? 4 : 0, colorSpace: THREE.SRGBColorSpace }); (rt as any).isXRRenderTarget = true; /* gleiche Farb- und Tonwertrechnung wie am Bildschirm, sonst übersetzt three.js alle Shader ein zweites Mal; rooms.ts (pane) rechnet zurück */ rts.push(rt); view.r.setRenderTarget(rt); view.r.render(view.scene, cam); const vr = cam.matrixWorldInverse.clone().setPosition(0, 0, 0); out.push({ tex: rt.texture, m: cam.projectionMatrix.clone().multiply(vr).multiply(new THREE.Matrix4().makeRotationY(p.turn)) }); } } finally { view.r.setRenderTarget(null); hide.forEach((o, i) => (o.visible = was[i])); }
  return { looks: out, free: () => rts.forEach((r) => r.dispose()) };
}
