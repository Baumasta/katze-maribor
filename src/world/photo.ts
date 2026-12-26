import * as THREE from 'three';
import { L } from './textures';
/** Foto-Oberflächen aus public/material: NAME_color.jpg, NAME_normal.jpg (OpenGL), NAME_rough.jpg. Fehlt eine Datei, bleibt für diese Oberfläche das erzeugte Material. */
export const PHOTOS = ['asphalt_02', 'pavement_03', 'cobblestone_floor_08', 'square_cobblestone', 'plastered_wall', 'grey_plaster_03', 'red_brick_03', 'rock_wall_08', 'bark_brown_02', 'leafy_grass', 'clay_roof_tiles_02', 'roof_09', 'wood_planks_grey', 'sandstone_blocks_08', 'white_rough_plaster'] as const;
export const NP = PHOTOS.length, OLD = 14;
/** Ebene: Foto, Kachelgröße in m, Lage (0 Weltkoordinaten, 1 Koordinaten des Netzes; +2 = zwei Lagen gegen Wiederholung; +4 = nur als Struktur über das gezeichnete Bild), Eigenfarbe des Fotos 0..1, Relief, Glanz */
const USE: [number, number, number, number, number, number, number][] = [
  [L.asphalt, 0, 2.6, 2, 0.1, 0.9, 0.25], [L.redAsphalt, 0, 2.6, 2, 0, 0.9, 0.2], [L.pavers, 1, 1.9, 0, 0.35, 0.8, 0.2], [L.cobble, 2, 1.5, 0, 0.55, 1.5, 0.35], [L.sett, 3, 1.5, 0, 0.5, 1.4, 0.35],
  [L.plaster, 4, 1.8, 2, 0, 0.8, 0], [L.concrete, 5, 2.4, 2, 0.1, 0.8, 0.05], [L.granite, 5, 1.4, 2, 0.3, 0.5, 0.08], [L.rough, 5, 2, 2, 0.1, 1.3, 0], [L.brick, 6, 1.1, 0, 0.45, 1.3, 0.1], [L.rubble, 7, 1.7, 0, 0.35, 1.7, 0.1],
  [L.bark, 8, 1, 1, 0.55, 1.6, 0], [L.grass, 9, 2.4, 2, 0.12, 1.3, 0], [L.tiles, 10, 3.6, 0, 0.3, 1.3, 0.12], [L.tiles2, 11, 2.2, 0, 0.35, 1.4, 0.1], [L.wood, 12, 1, 1, 0.05, 1, 0.08], [L.stone, 13, 2.4, 0, 0.45, 1, 0.05],
  ...[L.histWin, L.histWin2, L.histGF, L.histDoor, L.rustic, L.modWin, L.modWin2, L.modDoor, L.modEntry, L.strip, L.garage, L.shop, L.histPair, L.histShut, L.histShut2].map((l) => [l, 4, 1.8, 6, 0, 0.8, 0] as [number, number, number, number, number, number, number]),
];
const N = Object.keys(L).length, lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));
const arr = (s: number, srgb: boolean, n = 1) => { const t = new THREE.DataArrayTexture(new Uint8Array(s * s * 4 * n).fill(128), s, s, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
/** gemeinsame Werte für das Weltmaterial: uG = Farbausgleich + Foto (-1 = keines), uS = Kachel, Lage, Relief, Glanz */
export const photo = { uC: { value: arr(1, true) }, uN: { value: arr(1, false) }, uG: { value: new Float32Array(N * 4).map((_, i) => (i % 4 === 3 ? -1 : 1)) }, uS: { value: new Float32Array(N * 4) }, uPh: { value: 0 }, /** mittlere Helligkeit je Foto */ uM: { value: new Float32Array(NP).fill(0.2) }, uOld: { value: new THREE.Vector4(1, 1, 1, -1) }, ready: false, bytes: 0, size: 0 };
const pixels = async (url: string, s: number) => { const r = await fetch(url); if (!r.ok || !/^image/.test(r.headers.get('content-type') ?? 'image/')) throw new Error(url); const b = await r.blob(); photo.bytes += b.size; const im = await createImageBitmap(b, { resizeWidth: s, resizeHeight: s, resizeQuality: 'high', imageOrientation: 'flipY' }), c = new OffscreenCanvas(s, s), x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, s, s); im.close(); return x.getImageData(0, 0, s, s).data; };
const mean = (d: Uint8ClampedArray | Uint8Array, from: number, n: number, tint = false) => { const m = [0, 0, 0]; let k = 0; for (let i = from; i < from + n * 4; i += 52) { if (tint && d[i + 3] < 200) continue; m[0] += LIN[d[i]]; m[1] += LIN[d[i + 1]]; m[2] += LIN[d[i + 2]]; k++; } return m.map((v) => v / Math.max(1, k)); };
let job: Promise<void> | null = null;
/** Nachladen nach dem Start; Ebene für Ebene, damit kein Bild lange dauert. size = Farbe in px (512 oder 1024) */
export function loadPhotos(tex: THREE.DataArrayTexture, size: number, aniso: number, up: (t: THREE.Texture) => void, base = './material/') {
  if (job && photo.size >= size) return job; photo.size = size; const again = photo.ready;
  return (job = (async () => {
    const color = arr(size, true, NP), relief = again ? photo.uN.value : arr(512, false, NP), means: (number[] | null)[] = PHOTOS.map(() => null), C = color.image.data as Uint8Array, R = relief.image.data as Uint8Array, wait = () => new Promise((q) => setTimeout(q, 12)); let next = 0;
    const one = async () => { while (next < NP) { const k = next++, n = PHOTOS[k]; try {
      const c = await pixels(`${base}${n}_color.jpg`, size), nr = again ? null : await pixels(`${base}${n}_normal.jpg`, 512).catch(() => null), ro = again ? null : await pixels(`${base}${n}_rough.jpg`, 512).catch(() => null);
      C.set(c, k * size * size * 4); means[k] = mean(c, 0, size * size); await wait();
      if (!again) { const o = k * 512 * 512 * 4, f = size / 512, L0 = means[k]!, M = 0.3 * L0[0] + 0.59 * L0[1] + 0.11 * L0[2]; for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4, j = (y * f * size + x * f) * 4, v = 0.3 * LIN[c[j]] + 0.59 * LIN[c[j + 1]] + 0.11 * LIN[c[j + 2]]; R[o + i] = nr ? nr[i] : 128; R[o + i + 1] = nr ? nr[i + 1] : 128; R[o + i + 2] = ro ? ro[i] : 220; R[o + i + 3] = Math.min(255, 255 * Math.min(1, 0.35 + 0.72 * (v / M))); } }
    } catch { /* Datei fehlt: erzeugtes Material bleibt */ } await wait(); } };
    await Promise.all([one(), one(), one()]); if (!means.some(Boolean)) return;
    const D = tex.image.data as Uint8Array, S2 = 512 * 512; means.forEach((m, i) => m && (photo.uM.value[i] = Math.max(0.01, (m[0] + m[1] + m[2]) / 3))); for (const [l, p, m, kind, own, bump, gloss] of USE) { const a = means[p]; if (!a) continue; const b = kind & 4 ? [1, 1, 1] : mean(D, l * S2 * 4, S2), y = (q: number[]) => 0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2], g = a.map((v, i) => (kind & 4 ? 1 / v : (b[i] * (1 - own) + v * (y(b) / y(a)) * own) / v)); if (l === L.grass) { g[0] *= 0.86; g[1] *= 1.04; g[2] *= 0.8; } photo.uG.value.set([g[0], g[1], g[2], p], l * 4); photo.uS.value.set([1 / m, kind, bump, gloss], l * 4); }
    { const w = means[OLD]; if (w) photo.uOld.value.set(1 / w[0], 1 / w[1], 1 / w[2], OLD); }
    for (const t of [color, relief]) { t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(t === relief ? 3 : 8, aniso); if (t === relief && again) continue; for (let k = 0; k < NP; k++) { t.addLayerUpdate(k); t.needsUpdate = true; up(t); await wait(); } (t.image as any).data = null; } // Ebene für Ebene hochladen, dann Arbeitsspeicher frei
    const old = photo.uC.value; photo.uC.value = color; photo.uN.value = relief; old.dispose(); photo.ready = true;
  })());
}
/** nach Verlust des Grafikkontexts: Fotos vergessen, look() lädt sie neu */
export function forgetPhotos() { job = null; photo.ready = false; photo.size = 0; photo.uPh.value = 0; photo.uC.value = arr(1, true); photo.uN.value = arr(1, false); for (let i = 3; i < photo.uG.value.length; i += 4) photo.uG.value[i] = -1; photo.uOld.value.w = -1; }
