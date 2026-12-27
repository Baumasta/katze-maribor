import { hyp } from '../util';
import type { City } from '../world/city';
import type { Cat } from '../cat/cat';
import { inner, paintMap } from './travel';
import { load, save } from '../store';
/** Kleine Karte im Spiel: dreht sich mit der Kamera, Rand = Kompass mit Nordzeiger, Fahne = Ziel der Geschichte (am Rand, wenn weiter weg), Punkte = entdeckte Orte und gefundene Pfoten */
const S = 420, /** Bildpunkte je Meter */ K = 1.6, /** sichtbarer Umkreis in m */ R = 95;
export class MiniMap {
  on = load('minikarte', true); private cv = document.getElementById('mmap') as HTMLCanvasElement; private back: HTMLCanvasElement | null = null; private bx = 1e9; private bz = 0; private slow = 0; private last = ''; private D = 0;
  constructor(private city: City, private cat: Cat, private yaw: () => number, private goal: () => { x: number; z: number } | null, private known: () => { x: number; z: number; paw?: boolean; ask?: boolean }[]) { this.set(this.on); }
  set(v: boolean) { this.on = v; this.cv.hidden = !v; save('minikarte', v); this.last = ''; }
  update(dt: number) {
    if (!this.on || (this.slow -= dt) > 0) return; this.slow = 0.08; const [x, z] = this.cat.x > 2000 ? inner.at : [this.cat.x, this.cat.z], g = this.goal(), y = this.yaw(), id = `${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(2)},${this.cat.yaw.toFixed(1)},${g?.x},${g?.z}`; if (id === this.last) return; this.last = id;
    if (!this.D) { this.D = Math.round((this.cv.clientWidth || 100) * Math.min(2.5, devicePixelRatio || 1)); this.cv.width = this.cv.height = this.D; }
    if (Math.abs(x - this.bx) + Math.abs(z - this.bz) > 34) { this.bx = x; this.bz = z; this.back ??= Object.assign(document.createElement('canvas'), { width: S, height: S }); paintMap(this.city, this.back.getContext('2d')!, x - S / K / 2, z - S / K / 2, K, S, S); }
    const c = this.cv.getContext('2d')!, D = this.D, h = D / 2, r = h - D * 0.075, k = r / R, a = y + Math.PI, si = Math.sin(a), co = Math.cos(a); /** Welt -> Karte, Blickrichtung oben */ const at = (X: number, Z: number): [number, number] => { const u = X - x, v = Z - z; return [h + (u * co - v * si) * k, h + (u * si + v * co) * k]; };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, D, D); c.save(); c.beginPath(); c.arc(h, h, r, 0, 7); c.clip(); c.fillStyle = '#e9e2d2'; c.fillRect(0, 0, D, D); const q = k / K; c.setTransform(co * q, si * q, -si * q, co * q, ...at(this.bx - S / K / 2, this.bz - S / K / 2)); c.drawImage(this.back!, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0);
    const dot = (p: [number, number], s: number, f: string) => { c.beginPath(); c.arc(p[0], p[1], s * D, 0, 7); c.fillStyle = f; c.fill(); c.lineWidth = D * 0.014; c.strokeStyle = '#fff'; c.stroke(); };
    for (const p of this.known()) if (hyp(p.x - x, p.z - z) < R + 6) { const q = at(p.x, p.z); if (!p.ask) { dot(q, p.paw ? 0.022 : 0.042, p.paw ? '#e8a41c' : '#9c4f12'); continue; } dot(q, 0.055, '#2f6b3a'); c.fillStyle = '#fff'; c.font = `700 ${Math.round(D * 0.09)}px system-ui,Roboto,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', q[0], q[1] + D * 0.006); } c.restore();
    c.beginPath(); c.arc(h, h, r, 0, 7); c.lineWidth = D * 0.03; c.strokeStyle = 'rgba(45,38,30,.85)'; c.stroke();
    // Kompass: N in Rot, die übrigen Richtungen als Striche
    for (let i = 0; i < 4; i++) { const A = (i * Math.PI) / 2, dx = Math.sin(A), dz = -Math.cos(A), ux = dx * co - dz * si, uz = dx * si + dz * co; if (i) { c.beginPath(); c.moveTo(h + ux * (r - D * 0.035), h + uz * (r - D * 0.035)); c.lineTo(h + ux * (r + D * 0.02), h + uz * (r + D * 0.02)); c.lineWidth = D * 0.024; c.strokeStyle = '#fff'; c.stroke(); } else { c.beginPath(); c.arc(h + ux * (r - D * 0.005), h + uz * (r - D * 0.005), D * 0.075, 0, 7); c.fillStyle = '#b3271e'; c.fill(); c.fillStyle = '#fff'; c.font = `700 ${Math.round(D * 0.115)}px system-ui,Roboto,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', h + ux * (r - D * 0.005), h + uz * (r - D * 0.005) + D * 0.006); } }
    if (g) { let [X, Y] = at(g.x, g.z); const d = hyp(X - h, Y - h), m = r - D * 0.06, far = d > m; if (far) { X = h + ((X - h) / d) * m; Y = h + ((Y - h) / d) * m; } c.save(); c.translate(X, Y); if (far) c.rotate(Math.atan2(Y - h, X - h) + Math.PI / 2); c.beginPath(); if (far) { c.moveTo(0, -D * 0.075); c.lineTo(D * 0.06, D * 0.05); c.lineTo(-D * 0.06, D * 0.05); } else for (let i = 0; i < 10; i++) { const A = (i * Math.PI) / 5, s = D * (i % 2 ? 0.034 : 0.08); c.lineTo(Math.sin(A) * s, -Math.cos(A) * s); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = D * 0.03; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#c62d7a'; c.fill(); c.restore(); }
    c.save(); c.translate(h, h); c.rotate(y - this.cat.yaw); c.beginPath(); c.moveTo(0, -D * 0.085); c.lineTo(D * 0.058, D * 0.065); c.lineTo(0, D * 0.03); c.lineTo(-D * 0.058, D * 0.065); c.closePath(); c.lineJoin = 'round'; c.lineWidth = D * 0.028; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#1f5fa8'; c.fill(); c.restore();
  }
}
