import { clamp, damp, lerp, smooth } from '../util';
/** Körperhaltungen über der Grundbewegung (rig.ts). Alle Werte 0 = keine Änderung; Winkel in rad, Längen in m.
 *  loose/paw: Pfoten (Reihenfolge hinten links, vorne links, hinten rechts, vorne rechts) lösen sich vom Boden und gehen auf Punkte im Körpersystem [x, y, z]. */
export interface Pose { wig: number; lowF: number; lowH: number; arch: number; sit: number; rear: number; tail: number; hP: number; hY: number; hR: number; shut: number; /** Kinn offen (0–1), Ohren zur Seite, Schwanz schwingt */ jaw: number; ear: number; sway: number; roll: number; flip: number; spin: number; up: number; puff: number; loose: number[]; paw: number[][] }
export const noPose = (): Pose => ({ wig: 0, lowF: 0, lowH: 0, arch: 0, sit: 0, rear: 0, tail: 0, hP: 0, hY: 0, hR: 0, shut: 0, jaw: 0, ear: 0, sway: 0, roll: 0, flip: 0, spin: 0, up: 0, puff: 0, loose: [0, 0, 0, 0], paw: [[0.042, 0.02, -0.138], [0.036, 0.02, 0.128], [-0.042, 0.02, -0.138], [-0.036, 0.02, 0.128]] });
const SOFT = ['wig', 'lowF', 'lowH', 'arch', 'sit', 'rear', 'tail', 'hP', 'hY', 'hR', 'shut', 'jaw', 'ear', 'sway', 'puff'] as const;
export interface Act { /** Dauer in s, 0 = bis zum Abbruch */ T: number; /** Bewegung bricht nicht ab */ lock?: boolean; /** Bewegung läuft daneben weiter */ free?: boolean; f: (t: number, P: Pose, /** Zeit seit Beginn, läuft auch beim Verweilen weiter */ c: number) => void }
const S = Math.sin, tuck = (P: Pose, w: number) => { P.loose.fill(w); P.paw[0] = [0.05, 0.085, -0.13]; P.paw[2] = [-0.05, 0.085, -0.13]; P.paw[1] = [0.035, 0.1, 0.13]; P.paw[3] = [-0.035, 0.1, 0.13]; };
/** Liegen auf der Seite bzw. dem Rücken: Drehung r, dabei senkt sich die Körpermitte */
/** auf dem Rücken: Schultern und Becken liegen auf, der Kopf bleibt über dem Boden */
const flat = (P: Pose, k: number) => { P.up -= 0.03 * k; P.lowF += 0.009 * k; P.hP = -0.62 * k; };
export const lie = (P: Pose, r: number) => { P.roll = r; P.up = -0.052 * (1 - Math.cos(r)) * 0.5 - 0.045 * Math.abs(S(r)); };
const TAU = Math.PI * 2, ease = (a: number, b: number, t: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
export const ACTS = {
  /** Lauerstellung: vorne tief, Hinterteil wackelt */
  lurk: { T: 0, f: (t, P) => { P.lowF = 0.035; P.lowH = 0.012; P.wig = S(t * 15) * smooth(0.25, 0.7, t) * (0.65 + 0.35 * S(t * 2.3)); P.tail = -0.15; P.hP = 0.05; } },
  /** Strecken nach langem Sitzen: vorne tief, Pfoten nach vorn, Po hoch, dabei gähnen */
  stretch: { T: 2.6, f: (t, P) => { const k = smooth(0.1, 0.8, t) * smooth(2.6, 1.9, t); P.lowF = 0.058 * k; P.lowH = -0.012 * k; P.hP = 0.3 * k; P.tail = 0.5 * k; P.shut = smooth(0.7, 1.1, t) * smooth(2.1, 1.7, t); P.loose[1] = P.loose[3] = k; P.paw[1] = [0.042, 0.008, 0.128 + 0.075 * k]; P.paw[3] = [-0.042, 0.008, 0.128 + 0.075 * k]; } },
  /** Donner: zusammenzucken, geduckt lauschen, langsam aufrichten */
  startle: { T: 2.6, f: (t, P) => { const k = smooth(0, 0.14, t) * smooth(2.6, 1.3, t); P.lowF = 0.045 * k; P.lowH = 0.036 * k; P.arch = 0.018 * k; P.puff = 0.55 * k; P.tail = -0.35 * k; P.hP = 0.12 * k; P.hY = 0.35 * S(t * 2.4) * k * smooth(0.5, 0.9, t); } },
  /** andere Katze begrüßen: Nase an Nase, Schwanz hoch */
  nose: { T: 2.2, lock: true, f: (t, P) => { const k = smooth(0, 0.35, t) * smooth(2.2, 1.7, t); P.lowF = 0.012 * k; P.hP = (0.1 + S(t * 6) * 0.05) * k; P.hR = S(t * 3.1) * 0.12 * k; P.tail = 0.85 * k; P.shut = 0.6 * smooth(0.7, 1.1, t) * smooth(1.9, 1.5, t); } },
  /** Schlaf auf der Seite in der Sonne */
  nap: { T: 0, f: (t, P) => { const k = smooth(0, 0.9, t); tuck(P, k); P.lowF = P.lowH = 0.05 * k; lie(P, 1.42 * k); P.arch = S(t * 1.5) * 0.004; P.hP = 0.1 * k; P.hR = -0.35 * k; P.shut = k; P.tail = -0.1 + (S(t * 0.7) > 0.96 ? 0.15 : 0); } },
  /** Maus zwischen den Pfoten halten */
  hold: { T: 1.5, lock: true, f: (t, P) => { const k = smooth(0, 0.2, t) * smooth(1.5, 1.2, t); P.lowF = 0.045 * k; P.hP = -0.5 * k; P.hR = S(t * 5) * 0.12 * k; P.tail = 0.5 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.042, 0.022 + 0.006 * S(t * 9), 0.232]; P.paw[3] = [-0.042, 0.022 - 0.006 * S(t * 9), 0.232]; } },
  /** mit der Pfote anstupsen */
  tap: { T: 0.7, lock: true, f: (t, P) => { const k = smooth(0, 0.16, t) * smooth(0.7, 0.42, t), h = smooth(0.12, 0.3, t); P.loose[1] = k; P.paw[1] = [lerp(0.06, 0.0, h), 0.09 - 0.03 * h, lerp(0.17, 0.27, h)]; P.hP = -0.25 * k; P.hR = 0.15 * k; } },
  /** Krallen am Stamm wetzen */
  scratch: { T: 3.4, f: (t, P) => { const k = smooth(0, 0.35, t) * smooth(3.4, 3.05, t), a = t * 8.5; P.rear = 0.9 * k; P.hP = 0.35 * k; P.tail = 0.55 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.045, 0.36 + 0.05 * S(a), 0.115 + 0.012 * Math.cos(a)]; P.paw[3] = [-0.045, 0.36 - 0.05 * S(a), 0.115 - 0.012 * Math.cos(a)]; } },
  /** auf den Rücken rollen und sich wälzen */
  wallow: { T: 5, f: (t, P) => { const k = smooth(0, 0.7, t) * smooth(5, 4.35, t), w = S(t * 4.2) * smooth(0.9, 1.3, t) * smooth(4.3, 3.9, t); tuck(P, smooth(0.05, 0.4, t) * smooth(5, 4.6, t)); P.lowF = P.lowH = 0.05 * smooth(0, 0.25, t) * smooth(5, 4.75, t); lie(P, 2.75 * k + w * 0.55); flat(P, k); P.wig = w * 0.9; P.hY = -w * 0.5; P.tail = 0.2; const u = S(t * 5.1) * 0.03; P.paw[1][1] += u; P.paw[3][1] -= u; P.paw[0][2] -= u; P.paw[2][2] += u; } },
  /** sitzend die Pfote lecken und übers Gesicht wischen */
  groom: { T: 6.5, f: (t, P) => { const k = smooth(0, 0.8, t) * smooth(6.5, 5.9, t), wipe = smooth(2.6, 3.0, t % 3.4) * smooth(3.4, 3.1, t % 3.4), l = S(t * 11); P.sit = smooth(0, 0.6, t); P.loose[1] = k; P.paw[1] = [lerp(0.02, 0.05, wipe), lerp(0.2, 0.285, wipe) + l * 0.004, lerp(0.125, 0.1, wipe)]; P.hP = k * (lerp(-0.62, -0.35, wipe) + l * 0.07 * (1 - wipe)); P.hR = k * lerp(-0.18, 0.35, wipe); P.hY = 0.12 * k; P.shut = k * 0.8; } },
  /** gestreichelt werden: Schwanz hoch, Kopf in die Hand drücken */
  pet: { T: 0, f: (t, P) => { const k = smooth(0, 0.5, t); P.tail = 1.25 * k; P.arch = (0.016 + 0.012 * S(t * 2.6)) * k; P.hP = 0.3 * k + 0.1 * S(t * 2.6); P.hR = 0.3 * S(t * 1.7) * k; P.shut = 0.85 * k; P.wig = 0.25 * S(t * 1.7) * k; } },
  /** Laibchen: im Karton zusammengekauert */
  loaf: { T: 0, f: (t, P) => { const k = smooth(0, 0.5, t); P.lowF = 0.062 * k; P.lowH = 0.07 * k; P.hP = 0.12 * k; P.hY = S(t * 0.6) * S(t * 0.23) * 0.7; P.tail = -0.3; P.shut = 0.35 + 0.35 * S(t * 0.4); } },
  /** fressen oder schnuppern */
  eat: { T: 1.6, f: (t, P, c) => { const k = ease(0, 0.45, t) * ease(1.6, 1.2, t), u = c % 2.9, up = ease(1.9, 2.2, u) * ease(2.9, 2.55, u), b = 0.5 + 0.5 * S(c * 17); /* zupacken, dann den Kopf ein wenig heben und kauen */ P.lowF = (0.05 - 0.008 * up) * k; P.hP = (-0.95 + 0.2 * up + (0.045 - 0.03 * up) * S(c * 8.5 + 1)) * k; P.hR = (0.07 * S(c * 2.1) + 0.05 * up * S(c * 8.5)) * k; P.hY = 0.07 * S(c * 1.45) * k; P.jaw = b * (1 - 0.35 * up) * k; P.ear = (0.3 + 0.22 * S(c * 1.2)) * k; P.sway = 0.42 * S(c * 1.7) * k; P.tail = (0.2 + 0.1 * S(c * 1.1)) * k; P.shut = (0.3 + 0.2 * up) * k; } },
  // ---------- Tricks (Ablauf und Bewegung: game/tricks.ts) ----------
  /** Rückwärtssalto von der Wand: ducken, hinaufspringen (0,2 s), abstoßen (0,39 s), überschlagen */
  tFlip: { T: 1.4, lock: true, f: (t, P) => { const d = smooth(0, 0.14, t) * smooth(0.24, 0.17, t); P.lowF = 0.05 * d; P.lowH = 0.06 * d; P.flip = (1.15 * smooth(0.2, 0.39, t) + (TAU - 1.15) * ease(0.39, 1.0, t)) % TAU; P.arch = 0.05 * smooth(0.4, 0.55, t) * smooth(1, 0.85, t); P.hP = 0.35 * smooth(0.36, 0.5, t) * smooth(0.95, 0.75, t); } },
  /** Schraube in der Luft, Landung auf allen vieren */
  tTwist: { T: 1.3, lock: true, f: (t, P) => { const d = smooth(0, 0.14, t) * smooth(0.24, 0.17, t); P.lowF = P.lowH = 0.055 * d; P.roll = (TAU * ease(0.24, 0.82, t)) % TAU; P.arch = 0.03 * smooth(0.25, 0.4, t) * smooth(0.8, 0.6, t); P.wig = S(t * 9) * 0.5 * smooth(0.25, 0.4, t) * smooth(0.85, 0.7, t); } },
  /** Seitwärtshüpfen mit Buckel */
  tHop: { T: 2.4, lock: true, f: (t, P) => { const k = smooth(0, 0.25, t) * smooth(2.4, 2.1, t), a = ((t - 0.25) / 0.36) * Math.PI, h = t > 0.25 && t < 2.05 ? Math.abs(S(a)) : 0; P.arch = 0.062 * k; P.lowF = P.lowH = -0.018 * k; P.tail = 1.35 * k; P.puff = k; P.up = 0.07 * h; P.hP = -0.3 * k; P.hY = 0.55 * k; P.hR = 0.2 * k; P.loose.fill(k); for (let i = 0; i < 4; i++) { const f = i % 2; P.paw[i] = [(i < 2 ? 1 : -1) * (f ? 0.032 : 0.036), 0.004 + 0.03 * h, f ? 0.095 : -0.1]; } } },
  /** seitlich abrollen */
  tRoll: { T: 1.5, lock: true, f: (t, P) => { const k = smooth(0, 0.22, t) * smooth(1.5, 1.22, t); tuck(P, k); P.lowF = P.lowH = 0.05 * smooth(0, 0.2, t) * smooth(1.5, 1.25, t); const r = TAU * ease(0.15, 1.2, t); lie(P, r % TAU); P.hP = -0.25 * k; P.arch = 0.03 * k; } },
  /** Männchen machen */
  tBeg: { T: 2.8, lock: true, f: (t, P) => { const k = smooth(0, 0.4, t) * smooth(2.8, 2.4, t), a = S(t * 9) * 0.014 * smooth(0.6, 0.9, t); P.rear = k; P.hP = 0.12 * k; P.hR = S(t * 2.2) * 0.12 * k; P.tail = -0.1 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.03, 0.262 + a, 0.112]; P.paw[3] = [-0.03, 0.262 - a, 0.112]; P.wig = S(t * 2.6) * 0.35 * k; } },
  /** Pfötchen geben */
  tPaw: { T: 2.6, lock: true, f: (t, P) => { const k = smooth(0.25, 0.7, t) * smooth(2.6, 2.15, t); P.sit = smooth(0, 0.4, t) * smooth(2.6, 2.3, t); P.loose[1] = k; P.paw[1] = [0.026, 0.155 + 0.018 * S(t * 7) * smooth(0.8, 1, t) * smooth(2.1, 1.9, t), 0.21]; P.hP = 0.1 * k; P.hR = 0.22 * k; P.hY = -0.1 * k; } },
  /** High Five: hoch aufrichten, Pfote ausstrecken, bis der Mensch einschlägt */
  tFive: { T: 7, lock: true, f: (t, P) => { const k = smooth(0, 0.4, t) * smooth(7, 6.6, t); P.rear = 0.95 * k; P.hP = 0.4 * k; P.tail = 0.2 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.035, 0.395 + 0.012 * S(t * 6), 0.15]; P.paw[3] = [-0.03, 0.25, 0.115]; } },
  /** Einschlagen und wieder hinunter */
  tClap: { T: 0.7, lock: true, f: (t, P) => { const k = smooth(0.7, 0.35, t); P.rear = 0.95 * k; P.hP = 0.4 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.03, 0.42 - 0.04 * smooth(0.08, 0.3, t), 0.17 + 0.03 * smooth(0, 0.08, t) * smooth(0.3, 0.1, t)]; P.paw[3] = [-0.03, 0.25, 0.115]; P.shut = 0.6 * k; } },
  /** auf dem Geländer rutschen */
  tSlide: { T: 0, lock: true, f: (t, P) => { const k = smooth(0, 0.25, t); P.sit = 0.8 * k; P.loose.fill(k); P.paw[0] = [0.028, 0.012, -0.03]; P.paw[2] = [-0.028, 0.012, -0.03]; P.paw[1] = [0.026, 0.02, 0.165]; P.paw[3] = [-0.026, 0.02, 0.165]; P.tail = 0.75 * k + 0.15 * S(t * 5); P.hP = 0.12 * k; P.hR = 0.12 * S(t * 4) * k; P.roll = 0.07 * S(t * 3.4) * k; } },
  /** Balancieren */
  tBal: { T: 0, free: true, f: (t, P) => { const k = smooth(0, 0.4, t), a = S(t * 2.7) + 0.5 * S(t * 4.3 + 1); P.roll = 0.055 * a * k; P.wig = 0.25 * a * k; P.tail = 1.0 * k; P.hR = -0.1 * a * k; P.hP = -0.2 * k; P.lowF = P.lowH = 0.012 * k; } },
  /** Anlauf für die Superzoomies */
  tRev: { T: 0.75, lock: true, f: (t, P) => { const k = smooth(0, 0.15, t) * smooth(0.75, 0.6, t); P.lowF = 0.045 * k; P.lowH = 0.02 * k; P.wig = S(t * 26) * k; P.tail = 0.6 * k; P.arch = 0.02 * k; } },
  /** Moonwalk: Beine gehen vorwärts, die Katze gleitet zurück */
  tMoon: { T: 4, free: true, f: (t, P) => { const k = smooth(0, 0.4, t) * smooth(4, 3.6, t); P.hP = (0.15 + 0.1 * S(t * 8)) * k; P.tail = 0.9 * k; P.lowH = 0.01 * k; P.hR = 0.1 * S(t * 4) * k; } },
  /** Tanz: 120 Schläge je Minute, 8 s */
  tDance: { T: 8, lock: true, f: (t, P) => { const b = t * Math.PI * 2, k = smooth(0, 0.25, t) * smooth(8, 7.6, t), hop = Math.abs(S(b)), A = Math.max(smooth(2, 1.85, t), smooth(5, 5.15, t) * smooth(6.5, 6.35, t)), Q = smooth(1.85, 2.1, t) * smooth(4, 3.8, t), Z = smooth(6.4, 6.7, t) * smooth(8, 7.6, t); P.wig = S(b) * A * k; P.hR = 0.22 * S(b) * k; P.hP = 0.1 * hop * k; P.tail = 0.8 * k + 0.25 * S(b) * k; P.up = 0.018 * hop * k * (1 - Q); P.lowF = 0.02 * (1 - hop) * k * A; const r = Math.max(Q, Z); P.rear = r; if (r > 0.02) { const a = S(b) * 0.05; P.loose[1] = P.loose[3] = r; P.paw[1] = [0.045, (Z > Q ? 0.38 : 0.29) + a, 0.12]; P.paw[3] = [-0.045, (Z > Q ? 0.38 : 0.29) - a * (Z > Q ? -1 : 1), 0.12]; } P.spin = (TAU * (ease(4, 4.5, t) + ease(4.5, 5, t))) % TAU; } },
  // ---------- Haltungen für den Fotomodus (bleiben stehen) ----------
  pStand: { T: 0, f: (_t, P) => { P.tail = 0.35; } },
  pSit: { T: 0, f: (t, P) => { P.sit = smooth(0, 0.6, t); P.tail = -0.1; } },
  pPaw: { T: 0, f: (t, P) => { const k = smooth(0.2, 0.8, t); P.sit = smooth(0, 0.5, t); P.loose[1] = k; P.paw[1] = [0.03, 0.21, 0.19]; P.hR = 0.14 * k; } },
  pBeg: { T: 0, f: (t, P) => { const k = smooth(0, 0.5, t); P.rear = k; P.hP = 0.12 * k; P.tail = -0.1 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.03, 0.262, 0.112]; P.paw[3] = [-0.03, 0.262, 0.112]; } },
  pStretch: { T: 0, f: (t, P) => { const k = smooth(0.1, 0.8, t); P.lowF = 0.058 * k; P.lowH = -0.012 * k; P.hP = 0.3 * k; P.tail = 0.6 * k; P.loose[1] = P.loose[3] = k; P.paw[1] = [0.042, 0.008, 0.128 + 0.075 * k]; P.paw[3] = [-0.042, 0.008, 0.128 + 0.075 * k]; } },
  pLoaf: { T: 0, f: (t, P) => { const k = smooth(0, 0.6, t); P.lowF = 0.076 * k; P.lowH = 0.084 * k; P.tail = -0.35 * k; P.hP = 0.1 * k; P.shut = 0.3 * k; } },
  pBack: { T: 0, f: (t, P) => { const k = smooth(0, 0.7, t); tuck(P, smooth(0.05, 0.4, t)); P.lowF = P.lowH = 0.05 * smooth(0, 0.25, t); lie(P, 2.75 * k); flat(P, k); P.hY = -0.25 * k; P.tail = 0.2; } },
  pHunch: { T: 0, f: (t, P) => { const k = smooth(0, 0.35, t); P.arch = 0.062 * k; P.lowF = P.lowH = -0.018 * k; P.tail = 1.35 * k; P.puff = k; P.hP = -0.3 * k; P.loose.fill(k); for (let i = 0; i < 4; i++) { const f = i % 2; P.paw[i] = [(i < 2 ? 1 : -1) * (f ? 0.032 : 0.036), 0.004, f ? 0.095 : -0.1]; } } },
} satisfies Record<string, Act>;
export type ActName = keyof typeof ACTS;
/** laufende Haltung einer Katze mit weichen Übergängen */
/** Haltungen im Fotomodus, in Reihenfolge der Auswahl */
export const POSES = ['pStand', 'pSit', 'pPaw', 'pBeg', 'pStretch', 'pLoaf', 'nap', 'pBack', 'lurk', 'pHunch'] as const;
export class Actor {
  /** Fotomodus: Kopf zur Kamera drehen (Winkel im Körpersystem) */ face: { y: number; p: number } | null = null;
  k: ActName | null = null; t = 0; /** Zeit seit Beginn */ c = 0; /** vor dem Ende verweilen (fressen, solange etwas da ist) */ stay = false; P = noPose();  /** Neigung am schrägen Geländer (+ = Nase hoch) */ tilt = 0; /** ist noch etwas zu sehen? */ on = false;
  start(k: ActName | null) { if (k === this.k && k && !ACTS[k].T) return; this.k = k; this.t = this.c = 0; this.stay = false; this.tilt = 0; if (k) this.on = true; }
  get free() { return !!this.k && !!(ACTS[this.k] as Act).free; }
  get lock() { return !!this.k && !!(ACTS[this.k] as Act).lock; }
  update(dt: number) {
    if (!this.on) return null; const Q = noPose(); if (this.k) { const a = ACTS[this.k] as Act; this.c += dt; this.t += dt; if (this.stay && a.T) this.t = Math.min(this.t, a.T * 0.7); if (a.T && this.t >= a.T) this.k = null; else a.f(this.t, Q, this.c); } if (this.face && this.k !== 'nap' && this.k !== 'pBack') { Q.hY = this.face.y; Q.hP += this.face.p; }
    const P = this.P, e = 1 - Math.exp(-14 * dt); let sum = 0; for (const n of SOFT) { P[n] += (Q[n] - P[n]) * (n === 'wig' ? 1 : e); sum += Math.abs(P[n]); }
    // große Drehungen laufen genau nach Vorgabe, klingen nach einem Abbruch aber weich aus
    for (const n of ['roll', 'flip', 'spin', 'up'] as const) { P[n] = this.k ? Q[n] + (n === 'flip' ? this.tilt : 0) : damp(P[n], 0, 11, dt); sum += Math.abs(P[n]); }
    for (let i = 0; i < 4; i++) { P.loose[i] = damp(P.loose[i], Q.loose[i], 18, dt); sum += P.loose[i]; if (Q.loose[i] > 0) for (let j = 0; j < 3; j++) P.paw[i][j] = lerp(P.paw[i][j], Q.paw[i][j], clamp(e * 1.6)); }
    if (!this.k && sum < 0.01) { this.on = false; this.P = noPose(); return null; } return P;
  }
}
