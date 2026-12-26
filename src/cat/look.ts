import { load, save } from '../store';
/** Aussehen einer Katze: Fell, Augen, Halsband, Name */
export type Coat = 'tabby' | 'red' | 'black' | 'white' | 'calico' | 'tuxedo' | 'grey' | 'cream' | 'silver' | 'siam' | 'leo' | 'star'; export type EyeC = 'green' | 'amber' | 'blue' | 'copper'; export type Collar = 'none' | 'red' | 'blue' | 'green' | 'yellow' | 'bell' | 'bow' | 'scarf' | 'fish' | 'gold' | 'moon';
export interface Look { name: string; coat: Coat; eyes: EyeC; collar: Collar }
type C3 = [number, number, number];
/** Farben im Shader (linear) und an den Gesichtsteilen; pat = Streifenstärke, Weißmaske (-1 = dunkle Spitzen), Farbflecken (-1 Tupfen, -2 Sterne) */
export const COAT: Record<Coat, { b: C3; d: C3; l: C3; m: C3; pat: C3; ear: [string, string]; lid: string; nose: string; chip: string }> = {
  tabby: { b: [0.36, 0.315, 0.25], d: [0.072, 0.06, 0.05], l: [0.66, 0.6, 0.5], m: [0.86, 0.81, 0.73], pat: [1, 0, 0], ear: ['#675a4a', '#675a4a'], lid: '#86775f', nose: '#b0716a', chip: 'repeating-linear-gradient(100deg,#8d7f69 0 7px,#443a2e 7px 11px)' },
  red: { b: [0.62, 0.27, 0.085], d: [0.34, 0.105, 0.025], l: [0.84, 0.56, 0.32], m: [0.92, 0.8, 0.66], pat: [0.9, 0, 0], ear: ['#b06a34', '#b06a34'], lid: '#c98546', nose: '#cf8478', chip: 'repeating-linear-gradient(100deg,#d08a48 0 7px,#a3521d 7px 11px)' },
  black: { b: [0.044, 0.04, 0.042], d: [0.02, 0.018, 0.019], l: [0.034, 0.031, 0.031], m: [0.04, 0.037, 0.037], pat: [0.35, 0, 0], ear: ['#1c1a1c', '#1c1a1c'], lid: '#232022', nose: '#2b2224', chip: '#201d20' },
  white: { b: [0.8, 0.78, 0.74], d: [0.62, 0.6, 0.57], l: [0.86, 0.84, 0.81], m: [0.88, 0.86, 0.83], pat: [0, 0, 0], ear: ['#e4ddd2', '#e4ddd2'], lid: '#e8e1d7', nose: '#d99a92', chip: '#f4f0e8' },
  calico: { b: [0.8, 0.77, 0.72], d: [0.03, 0.026, 0.026], l: [0.86, 0.84, 0.8], m: [0.88, 0.86, 0.82], pat: [0, 1, 1], ear: ['#c0702f', '#27221f'], lid: '#d3a274', nose: '#cf8f86', chip: 'linear-gradient(115deg,#f1ebe1 0 36%,#cc7a35 36% 68%,#2a2522 68%)' },
  grey: { b: [0.2, 0.215, 0.245], d: [0.12, 0.128, 0.15], l: [0.25, 0.265, 0.295], m: [0.27, 0.285, 0.315], pat: [0.25, 0, 0], ear: ['#6a7079', '#6a7079'], lid: '#777d87', nose: '#5e6068', chip: '#7f8691' },
  cream: { b: [0.74, 0.6, 0.42], d: [0.56, 0.4, 0.24], l: [0.84, 0.74, 0.59], m: [0.88, 0.82, 0.72], pat: [0.55, 0, 0], ear: ['#d0ab7c', '#d0ab7c'], lid: '#dcbd92', nose: '#d3958a', chip: 'repeating-linear-gradient(100deg,#e6cfa8 0 8px,#cfa877 8px 11px)' },
  tuxedo: { b: [0.044, 0.04, 0.042], d: [0.02, 0.018, 0.019], l: [0.04, 0.036, 0.036], m: [0.86, 0.84, 0.81], pat: [0.3, 1, 0], ear: ['#1e1b1d', '#1e1b1d'], lid: '#262224', nose: '#8a5a58', chip: 'linear-gradient(115deg,#242023 0 58%,#f3eee6 58%)' },
  // Belohnungen aus dem Sammelbuch
  silver: { b: [0.52, 0.53, 0.55], d: [0.035, 0.036, 0.042], l: [0.78, 0.79, 0.81], m: [0.9, 0.9, 0.9], pat: [1, 0, 0], ear: ['#8f9298', '#8f9298'], lid: '#a9acb2', nose: '#b9736c', chip: 'repeating-linear-gradient(100deg,#c9ccd2 0 7px,#2f3036 7px 11px)' },
  siam: { b: [0.8, 0.7, 0.56], d: [0.075, 0.048, 0.036], l: [0.87, 0.81, 0.71], m: [0.89, 0.85, 0.77], pat: [0, -1, 0], ear: ['#3a2a22', '#3a2a22'], lid: '#4a372c', nose: '#3a2824', chip: 'radial-gradient(circle,#3d2c24 34%,#eadbc2 36%)' },
  leo: { b: [0.62, 0.38, 0.15], d: [0.05, 0.03, 0.018], l: [0.86, 0.74, 0.54], m: [0.9, 0.84, 0.72], pat: [0.3, 0, -1], ear: ['#8c6334', '#8c6334'], lid: '#c1935a', nose: '#b56f60', chip: 'radial-gradient(circle at 30% 35%,#35200f 17%,transparent 19%),radial-gradient(circle at 68% 62%,#35200f 17%,transparent 19%),#d29a52' },
  star: { b: [0.03, 0.045, 0.13], d: [0.012, 0.016, 0.05], l: [0.05, 0.075, 0.2], m: [0.09, 0.13, 0.3], pat: [0, 0, -2], ear: ['#1b2550', '#1b2550'], lid: '#232f60', nose: '#3a4478', chip: 'radial-gradient(circle at 30% 35%,#fff 7%,transparent 10%),radial-gradient(circle at 66% 60%,#ffe9a8 8%,transparent 11%),#18224e' },
};
export const EYES: Record<EyeC, [string, string, string]> = { green: ['#d9e07a', '#9dbb45', '#5b7a2f'], amber: ['#ffe07a', '#e0a92c', '#96651a'], blue: ['#cfe9ff', '#6fa9dd', '#2f5f96'], copper: ['#ffbe72', '#d0702a', '#7c3813'] };
export const COLLAR: Record<Collar, string> = { none: 'transparent', red: '#b8242c', blue: '#2558a8', green: '#2f7d46', yellow: '#dda71e', bell: '#a81f2a', bow: '#1f5a3c', scarf: '#b3262e', fish: '#1f6f86', gold: '#d9a531', moon: '#262c5e' };
const pick = <T extends string>(v: unknown, o: object, d: T) => (typeof v === 'string' && Object.hasOwn(o, v) ? (v as T) : d);
export const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14) : '');
export function loadLook(): Look { const l = load<Partial<Look>>('aussehen', {}) ?? {}; return { name: cleanName(l.name), coat: pick(l.coat, COAT, 'tabby'), eyes: pick(l.eyes, EYES, 'green'), collar: pick(l.collar, COLLAR, 'none') }; }
export const saveLook = (l: Look) => save('aussehen', l);
