/** Spielstand und Einstellungen im Browser; ohne Speicher (privater Modus) läuft alles weiter, nur ohne Merken */
const P = 'katze.';
const seen = new Map<string, string | null>(), late = new Map<string, () => void>();
/** Spiel in zwei Fenstern offen (Tab und App): Hat das andere inzwischen gespeichert, wird f gerufen und liest den Stand neu ein. Sonst überschriebe das ältere Fenster den neueren Stand. */
export function shared(k: string, f: () => void) { late.set(k, f); }
export function catchUp() { for (const [k, f] of late) { let s: string | null; try { s = localStorage.getItem(P + k); } catch { return; } if (s !== null && s !== (seen.get(k) ?? null)) { seen.set(k, s); f(); } } }
addEventListener('storage', catchUp); addEventListener('focus', catchUp); addEventListener('pageshow', catchUp); document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
export function load<T>(k: string, d: T): T { try { const s = localStorage.getItem(P + k); seen.set(k, s); return s === null ? d : (JSON.parse(s) as T); } catch { return d; } }
export function save(k: string, v: unknown) { try { const s = JSON.stringify(v); localStorage.setItem(P + k, s); seen.set(k, s); } catch { /* privat */ } }
