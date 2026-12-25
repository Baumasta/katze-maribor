/** Spielstand und Einstellungen im Browser; ohne Speicher (privater Modus) läuft alles weiter, nur ohne Merken */
const P = 'katze.';
export function load<T>(k: string, d: T): T { try { const s = localStorage.getItem(P + k); return s === null ? d : (JSON.parse(s) as T); } catch { return d; } }
export function save(k: string, v: unknown) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* privat */ } }
