export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Bildratenunabhängige Annäherung, k = Schnelligkeit pro Sekunde */
/** gedämpfte Feder ohne Überschwingen: beginnt und endet weich */
export const soft = (m: { low: number; lv?: number }, to: number, w: number, dt: number) => { const v = m.lv ?? 0, h = Math.min(dt, 0.05); m.lv = v + (w * w * (to - m.low) - 2 * w * v) * h; m.low = Math.max(0, Math.min(1, m.low + m.lv * h)); if (to < 0.01 && m.low < 0.004) m.low = m.lv = 0; };
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrapPi = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
/** Länge; Math.hypot legt je Aufruf Speicher an und ist vielfach langsamer */
export const hyp = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
export const fract = (v: number) => v - Math.floor(v);
export function rng(seed: number) { let s = seed | 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash2 = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
