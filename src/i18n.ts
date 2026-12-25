// Alle Texte des Spiels. Neue Sprache: Spalte ergänzen; HTML-Elemente tragen data-t="schlüssel".
export type Lang = 'de' | 'en' | 'sl';
export const LANGS: Lang[] = ['de', 'en', 'sl'];
const T = {
  title: ['Katze in Maribor', 'Cat in Maribor', 'Mačka v Mariboru'],
  load: ['Stadt wird aufgebaut …', 'Building the city …', 'Mesto nastaja …'],
  play: ['Spielen', 'Play', 'Igraj'],
  resume: ['Weiterspielen', 'Resume', 'Nadaljuj'],
  home: ['Zurück zum Start', 'Back to start', 'Nazaj na začetek'],
  fps: ['Bildrate anzeigen', 'Show frame rate', 'Pokaži število sličic'],
  gfx: ['Grafik', 'Graphics', 'Grafika'],
  q0: ['Niedrig', 'Low', 'Nizka'], q1: ['Mittel', 'Medium', 'Srednja'], q2: ['Hoch', 'High', 'Visoka'],
  auto: ['Auto', 'Auto', 'Samodejno'], now: ['derzeit', 'currently', 'trenutno'],
  help1: ['Linker Daumen: laufen (weiter ausschlagen = schneller). Rechter Daumen: umsehen.', 'Left thumb: move (push further = faster). Right thumb: look around.', 'Levi palec: hoja (dlje potisneš = hitreje). Desni palec: pogled naokrog.'],
  help2: ['An dicken Bäumen erscheint „Klettern“. In Teiche und Drau einfach hineingehen: Die Katze schwimmt.', 'Next to thick trees a “Climb” button appears. Just walk into the ponds or the Drava: the cat can swim.', 'Ob debelih drevesih se pokaže gumb »Plezaj«. V ribnike in Dravo kar zakorakaj: mačka zna plavati.'],
  help3: ['Am PC: WASD, Umschalt = rennen, Maus ziehen = umsehen, Leertaste = springen, C = schleichen, E = klettern, V = Kamera, M = miauen, R = zurück zum Start.', 'On a PC: WASD, Shift = run, drag mouse = look, Space = jump, C = sneak, E = climb, V = camera, M = meow, R = back to start.', 'Na računalniku: WASD, Shift = tek, vlečenje miške = pogled, preslednica = skok, C = plazenje, E = plezanje, V = kamera, M = mijav, R = nazaj na začetek.'],
  travel: ['Schnellreise', 'Fast travel', 'Hitro potovanje'], settings: ['Einstellungen', 'Settings', 'Nastavitve'], back: ['Zurück', 'Back', 'Nazaj'], mapLabel: ['Karte von Maribor', 'Map of Maribor', 'Zemljevid Maribora'],
  pHome: ['Prešernova 24', 'Prešernova 24', 'Prešernova 24'], pPark: ['Stadtpark', 'City Park', 'Mestni park'], pPonds: ['Drei Teiche', 'Three Ponds', 'Trije ribniki'], pSquare: ['Hauptplatz', 'Main Square', 'Glavni trg'], pLent: ['Lent', 'Lent', 'Lent'], pPyramid: ['Piramida', 'Piramida Hill', 'Piramida'],
  meow: ['Miau', 'Meow', 'Mijav'], vol: ['Lautstärke', 'Volume', 'Glasnost'], mute: ['Stumm', 'Mute', 'Brez zvoka'],
  osm: ['Kartendaten:', 'Map data:', 'Podatki zemljevida:'],
  osmLink: ['© OpenStreetMap-Mitwirkende', '© OpenStreetMap contributors', '© avtorji OpenStreetMap'],
  lang: ['Sprache', 'Language', 'Jezik'], menu: ['Menü', 'Menu', 'Meni'],
  cam: ['Kamera', 'Camera', 'Kamera'], sneak: ['Schleichen', 'Sneak', 'Plazenje'], jump: ['Springen', 'Jump', 'Skok'], climb: ['Klettern', 'Climb', 'Plezaj'],
  edge: ['Hier endet das Gebiet', 'The map ends here', 'Tu se območje konča'],
  unitFps: ['B/s', 'fps', 'sl/s'], calls: ['Aufrufe', 'calls', 'klicev'], err: ['Fehler beim Laden:', 'Loading failed:', 'Napaka pri nalaganju:'],
} as const;
export type Key = keyof typeof T;
const read = (): Lang => { try { const s = localStorage.lang; if (LANGS.includes(s)) return s; } catch { /* privat */ } for (const l of navigator.languages ?? [navigator.language]) { const k = l.slice(0, 2).toLowerCase() as Lang; if (LANGS.includes(k)) return k; } return 'en'; };
export let lang: Lang = read();
export const t = (k: Key): string => T[k][LANGS.indexOf(lang)];
const subs: (() => void)[] = [];
export const onLang = (f: () => void) => { subs.push(f); };
export function setLang(l: Lang, save = true) {
  lang = l; if (save) try { localStorage.lang = l; } catch { /* privat */ }
  document.documentElement.lang = l; document.title = t('title');
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = t(e.dataset.t as Key);
  for (const e of document.querySelectorAll<HTMLElement>('[data-ta]')) e.setAttribute('aria-label', t(e.dataset.ta as Key));
  for (const b of document.querySelectorAll<HTMLElement>('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === l));
  subs.forEach((f) => f());
}
export function initLang() { for (const b of document.querySelectorAll<HTMLElement>('[data-lang]')) b.onclick = () => setLang(b.dataset.lang as Lang); setLang(lang, false); }
