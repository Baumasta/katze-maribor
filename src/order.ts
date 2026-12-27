import * as THREE from 'three';
/** Reihenfolge der undurchsichtigen Netze: von vorne nach hinten, Laub und Fell (gelochte Oberflächen) nach allem Festen.
 *  Die Stadtnetze haben ihren Ursprung alle im Nullpunkt; three.js ordnet nach dem Ursprung und kennt daher ihre Entfernung nicht:
 *  Häuser hinter der ersten Zeile wurden voll gerechnet und danach übermalt. Am Bild ändert sich nichts. */
type Item = { id: number; object: THREE.Object3D; geometry: THREE.BufferGeometry; material: THREE.Material; groupOrder: number; renderOrder: number; n?: number; o?: THREE.Object3D; d: number; c: number };
let frame = 0; const eye = new THREE.Vector3(), s = new THREE.Sphere(), box = new THREE.Box3();
export function look(cam: THREE.Camera) { frame++; eye.setFromMatrixPosition(cam.matrixWorld); }
function rate(i: Item) {
  i.n = frame; i.o = i.object; const m = i.object as THREE.InstancedMesh, b = m.boundingSphere ?? (i.geometry.boundingSphere || null); i.c = i.material.alphaTest > 0 || i.material.alphaToCoverage ? 1 : 0;
  if ((m as any).isSkinnedMesh) { i.d = 0; return; } if (b && b.radius > 300) { i.d = 1000; return; } // Katze zuerst, Fernsicht zuletzt
  if (!m.frustumCulled || !b || b.radius < 0) { i.d = m.frustumCulled ? 0 : 60; return; }
  const g = i.geometry; if (!g.boundingBox && !m.isInstancedMesh && g.attributes.position?.array?.length) g.computeBoundingBox(); // vor der Freigabe der Punkte (geo.ts)
  if (g.boundingBox && !m.isInstancedMesh) { const d = box.copy(g.boundingBox).applyMatrix4(m.matrixWorld).distanceToPoint(eye); i.d = d < 30 ? b.radius * 0.05 : d; return; } // rundherum: Kleines (Feinteile, Markierungen) vor dem, was es verdeckt
  s.copy(b).applyMatrix4(m.matrixWorld); i.d = Math.max(0, s.center.distanceTo(eye) - s.radius) + s.radius * 0.05;
}
export function nearFirst(p: any, q: any) {
  const a = p as Item, b = q as Item; if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder; if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  if (a.n !== frame || a.o !== a.object) rate(a); if (b.n !== frame || b.o !== b.object) rate(b); return a.c - b.c || a.d - b.d || a.material.id - b.material.id || a.id - b.id;
}
/** three.js rechnet beim ersten Zeichnen jeder Katze und jedes Instanzfelds eine Hüllkugel über alle Punkte aus (bis 11 ms, Ruckler beim Auftauchen). Netze ohne Sichtprüfung brauchen sie nicht */
for (const P of [THREE.SkinnedMesh.prototype, THREE.InstancedMesh.prototype] as { computeBoundingSphere(): void }[]) { const f = P.computeBoundingSphere; P.computeBoundingSphere = function (this: THREE.InstancedMesh) { if (this.frustumCulled) f.call(this); else this.boundingSphere = new THREE.Sphere(); }; }
