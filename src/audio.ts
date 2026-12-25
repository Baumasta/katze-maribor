import type { Cat } from './cat/cat';
import type { City } from './world/city';
import type { Life } from './life/life';
import { clamp, smooth } from './util';
import { load, save } from './store';
/** Alle Töne werden hier errechnet (Web Audio), keine Aufnahmen. Klangbausteine laufen auch im OfflineAudioContext (Test). */
type Ctx = BaseAudioContext;
const R = Math.random, rnd = (a: number, b: number) => a + R() * (b - a);
/** Rauschen: 0 weiß, 1 rosa, 2 braun; nahtlos wiederholbar durch Überblendung */
function noise(c: Ctx, kind: number, s: number) {
  const n = Math.floor(c.sampleRate * s), f = Math.floor(n * 0.1), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), t = new Float32Array(n + f); let p0 = 0, p1 = 0, p2 = 0, br = 0;
  for (let i = 0; i < n + f; i++) { const w = R() * 2 - 1; if (kind === 0) t[i] = w * 0.6; else if (kind === 1) { p0 = 0.99765 * p0 + w * 0.099; p1 = 0.963 * p1 + w * 0.2965; p2 = 0.57 * p2 + w * 1.0527; t[i] = (p0 + p1 + p2 + w * 0.1848) * 0.13; } else { br = (br + 0.02 * w) / 1.02; t[i] = br * 3.2; } }
  for (let i = 0; i < n; i++) d[i] = i < f ? t[i] * (i / f) + t[n + i] * (1 - i / f) : t[i]; return b;
}
/** Schnurren: 26 tiefe Stöße je Sekunde, im Wechsel von Ein- und Ausatmen */
function purr(c: Ctx) {
  const T = 2.77, n = Math.floor(c.sampleRate * T), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l1 = 0, l2 = 0; const N = 72; // Stöße je Schleife
  for (let i = 0; i < n; i++) { const u = i / n, k = u * N, f = k - Math.floor(k), inh = u < 0.46, a = inh ? Math.sin((u / 0.46) * Math.PI) ** 0.5 * 0.7 : Math.sin(((u - 0.46) / 0.54) * Math.PI) ** 0.5, w = R() * 2 - 1, q = inh ? 0.2 : 0.13; l1 += (w - l1) * q; l2 += (l1 - l2) * q; d[i] = a * Math.exp(-f * 5) * (l2 * 3.4 + 0.35 * Math.sin(f * 6.283 * (inh ? 3.4 : 2.6))); }
  return b;
}
export class Sounds {
  out: GainNode; private white: AudioBuffer; pink: AudioBuffer; brown: AudioBuffer; purr: AudioBuffer;
  constructor(public c: Ctx) { this.out = c.createGain(); this.white = noise(c, 0, 1.5); this.pink = noise(c, 1, 5); this.brown = noise(c, 2, 7); this.purr = purr(c); }
  private pan(p: number, g = 1) { const a = this.c.createGain(), s = this.c.createStereoPanner(); a.gain.value = g; s.pan.value = clamp(p, -1, 1); a.connect(s).connect(this.out); return a; }
  /** kurzer Rauschstoß durch ein Filter */
  hit(f: number, q: number, len: number, g: number, t = 0, pan = 0, type: BiquadFilterType = 'bandpass', att = 0.003) { const c = this.c, w = c.currentTime + t, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.white; b.type = type; b.frequency.value = f; b.Q.value = q; e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(g, w + att); e.gain.exponentialRampToValueAtTime(1e-4, w + att + len); s.connect(b).connect(e).connect(this.pan(pan)); s.start(w, R()); s.stop(w + att + len + 0.02); }
  tone(f: number[], len: number, g: number, t = 0, pan = 0, type: OscillatorType = 'sine', att = 0.01) { const c = this.c, w = c.currentTime + t, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f[0], w); for (let i = 1; i < f.length; i++) o.frequency.exponentialRampToValueAtTime(f[i], w + (len * i) / (f.length - 1)); e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(g, w + att); e.gain.setValueAtTime(g, w + Math.max(att, len * 0.6)); e.gain.linearRampToValueAtTime(0, w + len); o.connect(e).connect(this.pan(pan)); o.start(w); o.stop(w + len + 0.02); }
  /** Miauen: Sägezahn durch zwei wandernde Vokalfilter (i - a - u). hi = Tonhöhe */
  meow(hi = 1, g = 0.5, pan = 0, mood = R()) {
    const c = this.c, w = c.currentTime + 0.01, len = 0.55 + mood * 0.45, base = 430 * hi * rnd(0.94, 1.07), o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), e = c.createGain(), dst = this.pan(pan, g); o.type = 'sawtooth';
    const F = o.frequency; F.setValueAtTime(base * 1.05, w); F.linearRampToValueAtTime(base * (1.5 + mood * 0.3), w + len * 0.32); F.linearRampToValueAtTime(base * 1.35, w + len * 0.6); F.linearRampToValueAtTime(base * (0.85 + mood * 0.15), w + len); v.frequency.value = 7; vg.gain.setValueAtTime(0, w); vg.gain.linearRampToValueAtTime(base * 0.035, w + len * 0.6); v.connect(vg).connect(F);
    e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(0.35, w + 0.05); e.gain.linearRampToValueAtTime(1, w + len * 0.3); e.gain.linearRampToValueAtTime(0.7, w + len * 0.65); e.gain.linearRampToValueAtTime(0, w + len);
    for (const [a, b, z, q, k] of [[420, 1050, 480, 5, 1], [2300, 1750, 1000, 7, 0.75], [3300, 3000, 2700, 7, 0.22]]) { const f = c.createBiquadFilter(), m = c.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, w); f.frequency.linearRampToValueAtTime(b, w + len * 0.38); f.frequency.linearRampToValueAtTime(z, w + len); m.gain.value = k * 1.6; o.connect(f).connect(m).connect(e); }
    e.connect(dst); for (const s of [o, v]) { s.start(w); s.stop(w + len + 0.03); } this.hit(2600, 1, len * 0.7, 0.02 * g, 0.05, pan, 'bandpass', 0.1); return len;
  }
  squeak(g = 0.1, pan = 0) { for (let i = 0; i < 2 + R() * 2; i++) { const f = rnd(4200, 5600); this.tone([f, f * 1.25, f * 0.9], rnd(0.04, 0.08), g, i * 0.09, pan, 'triangle', 0.006); } }
  /** Spielzeug und Gegenstände */
  toy(k: string, g = 1, pan = 0) {
    if (k === 'school') { for (let i = 0; i < 44; i++) { this.tone([1480, 1476], 0.16, 0.05 * g, i * 0.058, pan, 'triangle', 0.002); this.tone([2390, 2384], 0.1, 0.026 * g, i * 0.058, pan, 'sine', 0.002); } return; }
    if (k === 'kid') { const f = rnd(420, 680), n = 1 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const a = f * rnd(0.9, 1.35); this.tone([a, a * rnd(1.05, 1.5), a * rnd(0.8, 1.1)], rnd(0.1, 0.24), 0.035 * g, i * rnd(0.16, 0.26), pan, 'triangle', 0.03); } return; }
    if (k === 'boing') { this.tone([190, 120], 0.13, 0.3 * g, 0, pan, 'sine', 0.004); this.hit(700, 1, 0.05, 0.12 * g, 0, pan); }
    else if (k === 'soft') this.hit(420, 0.8, 0.08, 0.16 * g, 0, pan);
    else if (k === 'clack') { for (const [f, t] of [[2300, 0], [2700, 0.09], [2100, 0.15]]) { this.tone([f, f * 0.98], 0.09, 0.09 * g, t, pan, 'triangle', 0.002); this.hit(f * 1.6, 5, 0.03, 0.2 * g, t, pan); } }
    else if (k === 'crash') { this.hit(500, 0.8, 0.12, 0.5 * g, 0, pan); for (let i = 0; i < 9; i++) this.hit(rnd(1400, 4200), 7, 0.05, 0.28 * g, i * rnd(0.01, 0.035), pan); }
    else if (k === 'rustle') for (let i = 0; i < 6; i++) this.hit(rnd(700, 1700), 0.9, rnd(0.04, 0.12), 0.11 * g, i * rnd(0.04, 0.07), pan, 'bandpass', 0.02);
    else if (k === 'pop') this.tone([520, 1250], 0.08, 0.13 * g, 0, pan, 'sine', 0.004);
    else if (k === 'rasp') for (let i = 0; i < 5; i++) this.hit(rnd(1500, 2300), 2.5, 0.03, 0.2 * g, i * 0.028, pan);
    else if (k === 'lick') this.hit(rnd(2300, 3000), 1, 0.12, 0.035 * g, 0, pan, 'bandpass', 0.05);
    else if (k === 'munch') for (let i = 0; i < 5; i++) { this.hit(rnd(900, 1500), 2, 0.06, 0.14 * g, 0.2 + i * 0.22, pan); this.hit(3400, 2, 0.03, 0.06 * g, 0.24 + i * 0.22, pan); }
    else if (k === 'alarm') for (let i = 0; i < 14; i++) this.tone(i % 2 ? [690, 690] : [930, 930], 0.42, 0.1 * g, i * 0.45, pan, 'square', 0.01);
  }
  /** Klavierton: Obertöne mit unterschiedlichem Ausklang */
  piano(m: number, g = 0.5, pan = 0) { const c = this.c, w = c.currentTime + 0.005, f = 440 * 2 ** ((m - 69) / 12), d = this.pan(pan, g * 0.5), l = 2.6 * 2 ** ((60 - m) / 30); [1, 0.55, 0.3, 0.17, 0.1, 0.06].forEach((a, i) => { const n = i + 1, o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * n * Math.sqrt(1 + 0.0004 * n * n); if (f * n > 9000) return; e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(a, w + 0.004); e.gain.exponentialRampToValueAtTime(a * 0.3, w + l * 0.22 / Math.sqrt(n)); e.gain.exponentialRampToValueAtTime(1e-4, w + l / Math.sqrt(n)); o.connect(e).connect(d); o.start(w); o.stop(w + l + 0.05); }); this.hit(1400, 0.8, 0.02, 0.1 * g, 0, pan); }
  private song: GainNode | null = null;
  /** Tanzmusik: 8 s mit 120 Schlägen je Minute; stop() blendet aus */
  dance() { this.stopDance(); const c = this.c, G = (this.song = c.createGain()), old = this.out; G.gain.value = 1; G.connect(old); this.out = G; const B = [45, 45, 48, 43], M = [69, 72, 76, 72, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 69]; for (let b = 0; b < 16; b++) { const w = b * 0.5; this.tone([150, 46], 0.16, 0.34, w, 0, 'sine', 0.003); if (b % 2) this.hit(1800, 0.7, 0.09, 0.2, w); this.hit(8000, 1, 0.03, 0.06, w + 0.25, 0.2, 'highpass'); const f = 440 * 2 ** ((B[Math.floor(b / 4)] - 69) / 12); for (const o of [0, 0.25]) this.tone([f * (o ? 2 : 1), f * (o ? 2 : 1)], 0.2, 0.11, w + o, 0, 'triangle', 0.008); const m = 440 * 2 ** ((M[b] - 69) / 12); this.tone([m, m], 0.2, 0.05, w, -0.2, 'square', 0.006); if (b % 3 === 2) this.tone([m * 1.5, m * 1.5], 0.13, 0.03, w + 0.25, 0.25, 'square', 0.006); } this.out = old; }
  stopDance() { this.song?.gain.setTargetAtTime(0, this.c.currentTime, 0.08); this.song = null; }
  private strings = new Map<number, AudioBuffer>();
  /** gezupfte Saite nach Karplus und Strong */
  string(m: number, g = 0.5, pan = 0) { const c = this.c; let b = this.strings.get(m); if (!b) { const f = 440 * 2 ** ((m - 69) / 12), n = Math.round(c.sampleRate / f), len = Math.floor(c.sampleRate * 2.2), d = (b = c.createBuffer(1, len, c.sampleRate)).getChannelData(0); let q = 0; for (let i = 0; i < len; i++) { if (i < n) { q += (R() * 2 - 1 - q) * 0.6; d[i] = q; } else d[i] = (d[i - n] + d[i - n + 1 > i - 1 ? i - 1 : i - n + 1]) * 0.4985; } for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000; this.strings.set(m, b); } const s = c.createBufferSource(); s.buffer = b; s.connect(this.pan(pan, g)); s.start(c.currentTime + 0.005); }
  chirrup(hi = 1, g = 0.35, pan = 0) { const c = this.c, w = c.currentTime + 0.01, o = c.createOscillator(), a = c.createOscillator(), ag = c.createGain(), e = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330 * hi, w); o.frequency.linearRampToValueAtTime(560 * hi, w + 0.32); a.frequency.value = 27; ag.gain.value = 0.45; a.connect(ag).connect(e.gain); e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(0.5, w + 0.06); e.gain.linearRampToValueAtTime(0, w + 0.34); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.4; ag.gain.linearRampToValueAtTime(0, w + 0.34); o.connect(f).connect(e).connect(this.pan(pan, g)); for (const s of [o, a]) { s.start(w); s.stop(w + 0.36); } }
  bark(size = 1, g = 0.4, pan = 0) { const n = R() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) { const c = this.c, w = c.currentTime + 0.01 + i * rnd(0.26, 0.34), o = c.createOscillator(), e = c.createGain(), f = c.createBiquadFilter(), f0 = (330 / size) * rnd(0.93, 1.07); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, w); o.frequency.linearRampToValueAtTime(f0 * 1.5, w + 0.035); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, w + 0.15); e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(1, w + 0.012); e.gain.exponentialRampToValueAtTime(1e-3, w + 0.17); f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(700 / size, w); f.frequency.linearRampToValueAtTime(1250 / size, w + 0.05); f.frequency.linearRampToValueAtTime(600 / size, w + 0.16); o.connect(f).connect(e).connect(this.pan(pan, g * 2)); o.start(w); o.stop(w + 0.2); this.hit(900 / size, 0.8, 0.09, g * 0.5, 0.01 + w - c.currentTime - 0.01, pan); } }
  /** Pfote auf dem Boden: sehr leise, je nach Untergrund */
  step(on: string, k: number, pan = 0) { const g = (0.07 + 0.3 * k) * rnd(0.75, 1.2);
    if (on === 'grass') { this.hit(rnd(2600, 4200), 0.7, 0.07, g * 0.9, 0, pan, 'bandpass', 0.015); this.hit(260, 0.8, 0.05, g * 0.7, 0, pan); }
    else if (on === 'gravel') { for (let i = 0; i < 3; i++) this.hit(rnd(1800, 5200), 3, 0.025, g * 1.4, i * rnd(0.008, 0.022), pan); this.hit(400, 1, 0.04, g, 0, pan); }
    else if (on === 'roof') { this.hit(rnd(480, 620), 5, 0.06, g * 2.4, 0, pan); this.hit(1500, 2, 0.02, g, 0, pan); }
    else if (on === 'snow') { this.hit(rnd(900, 1500), 1.2, 0.1, g * 1.6, 0, pan, 'bandpass', 0.03); this.hit(3200, 2, 0.05, g * 0.5, 0.03, pan); }
    else if (on === 'wet') { this.hit(rnd(900, 1700), 1.4, 0.09, g * 2, 0, pan); this.tone([rnd(500, 700), rnd(900, 1300)], 0.05, g * 0.5, 0.02, pan); }
    else if (on === 'bark') { this.hit(rnd(1500, 2600), 2, 0.05, g * 2, 0, pan); this.hit(3800, 3, 0.03, g, 0.02, pan); }
    else { const s = on === 'stone' ? 1.25 : 1; this.hit(rnd(300, 380) * s, 1.2, 0.045, g * 1.5, 0, pan); this.hit(rnd(1900, 2500) * s, 2, 0.012, g * 0.55, 0, pan); } }
  thud(k: number, on: string) { this.hit(160, 0.9, 0.12, 1.1 * k, 0, 0, 'lowpass'); this.step(on, 0.9 * k); }
  splash(k: number, pan = 0) { this.hit(700, 0.6, 0.35 + k * 0.3, 0.32 * k, 0, pan, 'bandpass', 0.01); this.hit(3200, 0.5, 0.5 + k * 0.4, 0.13 * k, 0.03, pan, 'highpass', 0.04); for (let i = 0; i < 5 + k * 5; i++) this.drop(0.06 * k, 0.1 + R() * 0.6, pan); }
  drop(g: number, t = 0, pan = 0) { const f = rnd(500, 1500); this.tone([f, f * rnd(1.5, 2.3)], rnd(0.03, 0.07), g, t, pan, 'sine', 0.004); }
  shake() { for (let i = 0; i < 16; i++) { this.hit(rnd(1200, 2600), 1, 0.03, 0.06, i * 0.055, i % 2 ? 0.3 : -0.3); if (i % 3 === 0) this.drop(0.015, i * 0.055 + 0.1); } }
  flutter(pan: number, g = 0.4) { for (let i = 0; i < 11; i++) this.hit(rnd(700, 1100), 1, 0.05, g * (1 - i / 13), i * 0.062 + R() * 0.01, pan, 'bandpass', 0.012); }
  bell(f: number, g: number, t = 0, pan = 0) { const c = this.c, w = c.currentTime + t, d = this.pan(pan, g); for (const [r, a, l] of [[0.5, 0.5, 7], [1, 0.42, 5], [1.183, 0.34, 3.8], [1.506, 0.2, 2.8], [2, 0.36, 2.4], [2.514, 0.13, 1.5], [3.01, 0.13, 1.1], [4.166, 0.08, 0.6]]) { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * r * rnd(0.999, 1.001); e.gain.setValueAtTime(0, w); e.gain.linearRampToValueAtTime(a, w + 0.006); e.gain.exponentialRampToValueAtTime(1e-4, w + l); o.connect(e).connect(d); o.start(w); o.stop(w + l); } }
  bird(k: number, g: number, pan: number) {
    let t = 0; if (k === 0) { const n = 4 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const f = rnd(1700, 2900), l = rnd(0.09, 0.24); this.tone([f, f * rnd(0.85, 1.25), f * rnd(0.9, 1.1)], l, g, t, pan, 'sine', 0.02); t += l + rnd(0.01, 0.08); } this.tone([5200, 6800, 4300, 6500], 0.18, g * 0.3, t, pan); } // Amsel
    else if (k === 1) { const f = rnd(3900, 4700); for (let i = 0; i < 4 + R() * 4; i++) { this.tone([f * 1.28, f * 1.26], 0.09, g * 0.6, t, pan); this.tone([f, f * 0.97], 0.12, g * 0.7, t + 0.13, pan); t += 0.32; } } // Meise
    else if (k === 2) for (let i = 0; i < 3 + R() * 7; i++) { const f = rnd(3000, 4600); this.tone([f, f * 1.35, f * 0.8], 0.07, g * 0.6, t, pan); t += rnd(0.12, 0.3); } // Spatz
    else for (const [f, l] of [[430, 0.25], [500, 0.55], [440, 0.3]]) { this.tone([f, f * 1.04, f * 0.96], l, g * 0.7, t, pan, 'sine', 0.05); t += l + 0.09; } // Taube
  }
  cricket(g: number, pan: number) { for (let q = 0; q < 3; q++) for (let i = 0; i < 4; i++) this.tone([4300, 4350], 0.022, g, q * 0.34 + i * 0.034, pan, 'sine', 0.005); }
  owl(g: number, pan: number) { this.tone([360, 390, 340], 0.55, g, 0, pan, 'sine', 0.08); for (let i = 0; i < 6; i++) this.tone([350, 370], 0.11, g * 0.8, 1.1 + i * 0.13, pan, 'sine', 0.03); this.tone([370, 385, 320], 0.8, g, 1.95, pan, 'sine', 0.05); }
  chime(up = true, big = false) { const N = big ? [523, 659, 784, 1047, 1319] : [784, 1175]; (up ? N : [...N].reverse()).forEach((f, i) => { this.tone([f, f], 0.35, 0.09, i * 0.085, 0, 'triangle'); this.tone([f * 2, f * 2], 0.2, 0.025, i * 0.085); }); }
  /** Dauergeräusch: Rauschen mit Filter und regelbarer Lautstärke */
  bed(b: AudioBuffer, type: BiquadFilterType, f: number, q: number, rate = 1) { const c = this.c, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(p).connect(this.out); s.start(0, R() * 2); const to = (n: AudioParam, v: number, k = 0.4) => n.setTargetAtTime(v, c.currentTime, k); return { set: (v: number, freq?: number, pan?: number, k?: number) => { to(g.gain, v, k); if (freq) to(fl.frequency, freq, k); if (pan !== undefined) to(p.pan, clamp(pan, -1, 1), 0.15); } }; }
}
/** Zustand von Wetter und Tageszeit, soweit ihn der Ton braucht */
export interface Mood { rain: number; wind: number; night: number; snow: number; wet: number; hour: number; /** im Innenraum */ inside?: boolean }
const DOM = [-502, 498, 262], BAZ = [-130, 400, 311]; // Glocken: Lage und Schlagton
/** Tonregie: hört der Katze zu und mischt die Umgebung */
export class Audio {
  s: Sounds | null = null; vol = load('vol', 0.7); mute = load('mute', false); mood: Mood = { rain: 0, wind: 0.3, night: 0, snow: 0, wet: 0, hour: 12 }; private c: AudioContext | null = null; private beds: Record<string, ReturnType<Sounds['bed']>> = {}; private legs = [false, false, false, false]; private mode = 'ground'; private swim = false; private shook = false; private slow = 0; private bird = 2; private bell = 40; private hour = -1; private lap = 0; private time = 0; private menu = false; private last = 0;
  constructor(private city: City, private life: Life) { document.addEventListener('visibilitychange', () => { if (this.c) void (document.hidden ? this.c.suspend() : this.c.resume()); }); }
  /** nur aus einer Berührung heraus aufrufen: Browser erlauben Ton erst dann */
  unlock() { if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; } try { const c = (this.c = new AudioContext({ latencyHint: 'interactive' })), s = (this.s = new Sounds(c)), k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; s.out.gain.value = 0; s.out.connect(k).connect(c.destination); this.beds = { wind: s.bed(s.pink, 'bandpass', 420, 0.6), leaf: s.bed(s.pink, 'highpass', 2600, 0.3, 0.9), far: s.bed(s.brown, 'lowpass', 190, 0.4), car: s.bed(s.brown, 'bandpass', 260, 0.5, 1.3), water: s.bed(s.pink, 'bandpass', 620, 0.5, 0.8), rain: s.bed(s.pink, 'highpass', 1500, 0.3, 1.1), rain2: s.bed(s.brown, 'bandpass', 500, 0.4, 1.2), purr: s.bed(s.purr, 'lowpass', 900, 0.4) }; void c.resume(); this.level(); } catch { this.c = this.s = null; } }
  level(menu = this.menu) { this.menu = menu; if (this.s && this.c) this.s.out.gain.setTargetAtTime(this.mute ? 0 : this.vol * this.vol * 1.7 * (menu ? 0.3 : 1), this.c.currentTime, 0.12); save('vol', this.vol); save('mute', this.mute); }
  under(cat: Cat) { const C = this.city.col, x = cat.x, z = cat.z; if (cat.onTree) return 'bark'; if (cat.y > C.terrain(x, z) + 0.45 && C.deck(x, z) === null) return 'roof'; if (C.shore(x, z) >= 0) return 'wet'; if (this.mood.snow > 0.4) return 'snow'; if (C.grass.has(x, z)) return 'grass'; if (C.gravel.has(x, z)) return 'gravel'; if (this.mood.wet > 0.6 && R() < 0.35) return 'wet'; return C.road.has(x, z) ? 'hard' : 'stone'; }
  /** Richtung und Entfernung einer Schallquelle relativ zur Kamera */
  at(x: number, z: number, cat: Cat, yaw: number) { const dx = x - cat.x, dz = z - cat.z, d = Math.hypot(dx, dz) || 1; return { d, pan: ((-dx * Math.cos(yaw) + dz * Math.sin(yaw)) / d) * clamp(d / 6) * 0.8 }; }
  update(dt: number, cat: Cat, yaw: number, play: boolean) {
    const s = this.s; if (!s || !this.c || this.c.state !== 'running') return; this.time += dt; const M = this.mood, C = this.city.col, x = cat.x, z = cat.z;
    if (play) { // Katze
      const on = this.under(cat), quiet = cat.sneaking ? 0.3 : 1; cat.rig.legs.forEach((l, i) => { if (this.legs[i] && !l.swing && cat.swim < 0.3 && cat.mode !== 'air' && this.time - this.last > 0.035) { this.last = this.time; s.step(on, clamp(cat.v / 5, 0.12, 1) * quiet, i % 2 ? 0.12 : -0.12); } this.legs[i] = l.swing; });
      const wet = cat.swim > 0.5; if (wet && !this.swim) s.splash(cat.mode === 'land' ? 1 : 0.35); this.swim = wet; if (this.mode === 'air' && cat.mode !== 'air' && !wet) s.thud(0.7, on); if (this.mode !== 'air' && cat.mode === 'air' && !cat.onTree) s.hit(500, 0.7, 0.12, 0.03, 0, 0, 'bandpass', 0.04); this.mode = cat.mode; const sh = cat.shake > 0; if (sh && !this.shook) s.shake(); this.shook = sh;
      if (wet && (this.lap -= dt * (0.6 + cat.v)) < 0) { this.lap = rnd(0.35, 0.6); s.hit(rnd(500, 900), 0.8, 0.22, 0.05, 0, rnd(-0.2, 0.2), 'bandpass', 0.05); if (R() < 0.6) s.drop(0.02, rnd(0.05, 0.2)); }
    }
    if ((this.slow -= dt) > 0) return; this.slow = 0.25; if (M.inside) { const B = this.beds; for (const k in B) B[k].set(k === 'far' ? 0.03 : k === 'rain2' ? M.rain * 0.03 : k === 'purr' && play && (cat.actor.k === 'loaf' || (cat.sit && cat.idle > 4.5)) ? 0.42 : 0); return; } const B = this.beds, h = Math.max(0, cat.y), gust = 0.65 + 0.35 * Math.sin(this.time * 0.37) * Math.sin(this.time * 0.13 + 1), w = (0.02 + M.wind * 0.1 + smooth(15, 100, h) * 0.07) * gust;
    let green = 0; for (let i = 0; i < 8; i++) if (C.grass.has(x + Math.sin(i * 0.785) * 16, z + Math.cos(i * 0.785) * 16)) green += 0.125; B.wind.set(w, 330 + gust * 260 + M.wind * 200); B.leaf.set(w * green * 0.35 * (1 - M.snow * 0.7));
    B.far.set((0.16 - smooth(-300, -900, z) * 0.1) * (1 - 0.6 * M.night) * (1 - M.snow * 0.4)); let best = 0, bp = 0, bf = 260; for (const m of this.life.traffic.movers) { if (m.kind === 4) continue; const a = this.at(m.x, m.z, cat, yaw), g = (0.03 + Math.min(m.v, 14) * 0.022) / (1 + (a.d / 7) ** 1.7); if (g > best) { best = g; bp = a.pan; bf = 170 + m.v * 26; } } B.car.set(best * 1.6, bf, bp, 0.2);
    let wd = 1e9, river = false; for (const p of C.ponds) { const d = Math.max(0, -p.shore(x, z)); if (d < wd) { wd = d; river = p.y < -5; } } const wg = Math.exp(-wd / (river ? 26 : 9)) * (river ? 0.1 : 0.045); B.water.set(wg * (0.75 + 0.25 * Math.sin(this.time * 1.9)), river ? 480 : 760); if (wd < 12 && R() < 0.14) s.drop(0.012 * Math.exp(-wd / 6), R() * 0.2, rnd(-0.7, 0.7));
    B.rain.set(M.rain * 0.16, 1500 + green * 900); B.rain2.set(M.rain * 0.09); if (M.rain > 0.2 && R() < 0.5) s.drop(0.01 * M.rain, R() * 0.2, rnd(-0.8, 0.8)); B.purr.set(play && (cat.purr || cat.actor.k === 'loaf' || (cat.sit && cat.idle > 4.5)) ? (cat.purr ? 0.6 : 0.42) : 0, undefined, undefined, 0.6);
    if ((this.bird -= 0.25) < 0) { this.bird = rnd(1.2, 6) / (0.35 + green) / (M.hour > 4.5 && M.hour < 8 ? 2 : 1); const p = rnd(-0.9, 0.9), g = rnd(0.012, 0.045) * (0.5 + green * 0.7); if (M.night > 0.6) { if (green > 0.2 && M.rain < 0.2 && M.snow < 0.2) R() < 0.12 ? s.owl(0.035, p) : s.cricket(g * 0.4, p); } else if (M.rain < 0.4) s.bird(green > 0.3 ? Math.floor(R() * 3) : R() < 0.6 ? 2 : 3, g * (1 - M.snow * 0.5), p); }
    const H = Math.floor(M.hour * 2) / 2; if (this.hour < 0) this.hour = H; if (H !== this.hour && this.bell > 45) { this.hour = H; this.bell = 0; this.ring(cat, yaw, H % 1 ? 1 : ((H + 11) % 12) + 1); } else if ((this.bell += 0.25) > 240) { this.bell = 0; this.ring(cat, yaw, 3); }
  }
  /** nähere Kirche schlägt */
  ring(cat: Cat, yaw: number, n: number) { if (!this.s) return; const a = this.at(DOM[0], DOM[1], cat, yaw), b = this.at(BAZ[0], BAZ[1], cat, yaw), k = a.d < b.d ? a : b, f = a.d < b.d ? DOM[2] : BAZ[2], g = 0.16 / (1 + (k.d / 130) ** 1.25) + 0.006; for (let i = 0; i < n; i++) this.s.bell(f, g, i * 2.1 + 0.05, k.pan); }
}
