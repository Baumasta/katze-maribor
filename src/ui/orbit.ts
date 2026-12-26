import * as THREE from 'three';
import type { Collision } from '../collision';
import { clamp, wrapPi } from '../util';
/** Kamera, die um die Katze kreist: für die Seite „Katze“ und den Fotomodus. Ein Finger dreht, zwei Finger zoomen und verschieben. */
export class Orbit {
  on = false; yaw = 0; pitch = -0.12; dist = 0.9; h = 0.17; private ox = 0; private oy = 0; private oz = 0; private P = new Map<number, { x: number; y: number }>(); min = 0.45; max = 7; onDrag = () => {}; /** Verschieben weg von der Katze in m */ reach = 2;
  constructor(private el: HTMLElement[], private col: Collision) {
    for (const e of el) { e.addEventListener('pointerdown', (q) => { if (!this.on || q.target !== e) return; e.setPointerCapture(q.pointerId); this.P.set(q.pointerId, { x: q.clientX, y: q.clientY }); this.onDrag(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(n, (q) => this.P.delete((q as PointerEvent).pointerId)); e.addEventListener('pointermove', (q) => this.move(q)); e.addEventListener('wheel', (q) => { if (this.on) { q.preventDefault(); this.zoom(Math.exp(q.deltaY * 0.0012)); } }, { passive: false }); }
  }
  start(yaw: number, dist: number, h: number, pitch = -0.12) { this.on = true; this.yaw = yaw; this.dist = dist; this.h = h; this.pitch = pitch; this.ox = this.oy = this.oz = 0; this.P.clear(); }
  stop() { this.on = false; this.P.clear(); }
  zoom(f: number) { this.dist = clamp(this.dist * f, this.min, this.max); }
  private move(e: PointerEvent) {
    const p = this.P.get(e.pointerId); if (!this.on || !p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (this.P.size === 1) { this.yaw = wrapPi(this.yaw - dx * 0.0065); this.pitch = clamp(this.pitch - dy * 0.005, -1.35, 0.7); p.x = e.clientX; p.y = e.clientY; return; }
    const o = [...this.P.values()].find((q) => q !== p)!, a = Math.hypot(p.x - o.x, p.y - o.y); p.x = e.clientX; p.y = e.clientY; const b = Math.hypot(p.x - o.x, p.y - o.y); if (a > 8 && b > 8) this.zoom(a / b); const k = (this.dist * 0.5) / innerHeight, L = this.reach; this.ox = clamp(this.ox + Math.cos(this.yaw) * dx * k, -L, L); this.oz = clamp(this.oz - Math.sin(this.yaw) * dx * k, -L, L); this.oy = clamp(this.oy + dy * k, -0.3, L);
  }
  /** Kamera setzen; bleibt vor Wänden und über dem Boden */
  apply(cam: THREE.PerspectiveCamera, x: number, y: number, z: number, fov: number) {
    const cp = Math.cos(this.pitch), D = [Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp], X = x + this.ox, Y = y + this.h + this.oy, Z = z + this.oz; let d = 0.2; while (d < this.dist && !this.col.solid(X - D[0] * (d + 0.05), Y - D[1] * (d + 0.05), Z - D[2] * (d + 0.05), 0.05)) d += 0.05; d = Math.min(d, this.dist);
    cam.position.set(X - D[0] * d, Y - D[1] * d, Z - D[2] * d); cam.lookAt(X, Y, Z); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } return d;
  }
  /** freie Blickrichtung nahe der gewünschten suchen */
  clear(x: number, y: number, z: number, want: number, d: number) { for (let i = 0; i < 16; i++) { const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35; let ok = true; for (let q = 0.2; q <= d; q += 0.1) if (this.col.solid(x - Math.sin(a) * q, y + 0.17 + 0.12 * q, z - Math.cos(a) * q, 0.06)) { ok = false; break; } if (ok) return a; } return want; }
}
