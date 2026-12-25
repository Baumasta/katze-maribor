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
  goals: ['Aufgaben', 'Goals', 'Naloge'], catch: ['Fangen', 'Catch', 'Ulovi'], gInfo: ['Alles freiwillig und ohne Zeitdruck. Goldene Pfoten glitzern leise, wenn du in der Nähe bist.', 'All optional, no time limit. Golden paws tinkle softly when you are close.', 'Vse je neobvezno in brez časovne omejitve. Zlate tačke tiho zacingljajo, ko si blizu.'],
  gReset: ['Zurücksetzen', 'Reset', 'Ponastavi'], gSure: ['Wirklich löschen?', 'Really reset?', 'Res ponastavim?'], gDone: ['Gelöscht', 'Reset done', 'Ponastavljeno'], gFull: ['geschafft!', 'complete!', 'opravljeno!'],
  gFish: ['Fische fangen', 'Catch fish', 'Ulovi ribe'], gFishH: ['Langsam ins Wasser, nahe an einen Fisch, dann „Fangen“.', 'Wade in slowly, get close to a fish, then “Catch”.', 'Počasi v vodo, blizu ribe, nato »Ulovi«.'], gFishOk: ['Fisch gefangen!', 'Caught a fish!', 'Riba ulovljena!'], gFishNo: ['Knapp daneben', 'Just missed', 'Za las mimo'],
  gDove: ['Tauben aufscheuchen', 'Startle pigeons', 'Splaši golobe'], gDoveH: ['Schwärme sitzen gern bei Bänken und Haltestellen.', 'Flocks like benches and bus stops.', 'Jate so rade pri klopeh in postajališčih.'], gDoveOk: ['Schwarm aufgescheucht!', 'Flock startled!', 'Jata splašena!'],
  gPaw: ['Goldene Pfoten', 'Golden paws', 'Zlate tačke'], gPawH: ['In Höfen, hinter Kirchen, auf Brücken und im Wald versteckt.', 'Hidden in courtyards, behind churches, on bridges and in the woods.', 'Skrite na dvoriščih, za cerkvami, na mostovih in v gozdu.'], gPawOk: ['Goldene Pfote!', 'Golden paw!', 'Zlata tačka!'],
  gSpot: ['Orte entdecken', 'Discover places', 'Odkrij kraje'], gSpotH: ['', '', ''], gSpotOk: ['Entdeckt:', 'Discovered:', 'Odkrito:'], sVine: ['Stara trta', 'Old Vine', 'Stara trta'], sDom: ['Dom', 'Cathedral', 'Stolna cerkev'], sCastle: ['Burg', 'Castle', 'Grad'], sBridge: ['Alte Brücke', 'Old Bridge', 'Stari most'],
  gHigh: ['Hoch hinaus', 'High lookout', 'Visoki razgled'], gHighH: ['Oben auf der Piramida auf einen dicken Baum klettern.', 'Climb a thick tree at the top of Piramida Hill.', 'Na vrhu Piramide splezaj na debelo drevo.'], gHighOk: ['Was für ein Ausblick!', 'What a view!', 'Kakšen razgled!'],
  clock: ['Tageszeit', 'Time of day', 'Del dneva'], c_auto: ['Automatisch', 'Automatic', 'Samodejno'], c_morning: ['Morgen', 'Morning', 'Jutro'], c_day: ['Tag', 'Day', 'Dan'], c_evening: ['Abend', 'Evening', 'Večer'], c_night: ['Nacht', 'Night', 'Noč'],
  sky: ['Wetter', 'Weather', 'Vreme'], w_auto: ['Automatisch', 'Automatic', 'Samodejno'], w_sun: ['Sonne', 'Sunny', 'Sonce'], w_rain: ['Regen', 'Rain', 'Dež'], w_fog: ['Nebel', 'Fog', 'Megla'], w_snow: ['Schnee', 'Snow', 'Sneg'],
  myCat: ['Katze gestalten', 'Style your cat', 'Uredi mačko'], titleOf: ['{n} in Maribor', '{n} in Maribor', '{n} v Mariboru'], name: ['Name', 'Name', 'Ime'], coat: ['Fell', 'Coat', 'Kožuh'], eyes: ['Augen', 'Eyes', 'Oči'], collar: ['Halsband', 'Collar', 'Ovratnica'],
  f_tabby: ['Getigert', 'Tabby', 'Tigrasta'], f_red: ['Rot', 'Ginger', 'Rdeča'], f_black: ['Schwarz', 'Black', 'Črna'], f_white: ['Weiß', 'White', 'Bela'], f_calico: ['Dreifärbig', 'Calico', 'Tribarvna'], f_tuxedo: ['Schwarz-weiß', 'Tuxedo', 'Črno-bela'],
  e_green: ['Grün', 'Green', 'Zelene'], e_amber: ['Gelb', 'Yellow', 'Rumene'], e_blue: ['Blau', 'Blue', 'Modre'], e_copper: ['Kupfer', 'Copper', 'Bakrene'],
  b_none: ['Ohne', 'None', 'Brez'], b_red: ['Rot', 'Red', 'Rdeča'], b_blue: ['Blau', 'Blue', 'Modra'], b_green: ['Grün', 'Green', 'Zelena'], b_yellow: ['Gelb', 'Yellow', 'Rumena'],
  hello: ['{n} grüßt dich', '{n} says hello', '{n} te pozdravlja'],
  photo: ['Fotomodus', 'Photo mode', 'Fotografiranje'], pHide: ['Knöpfe aus', 'Hide buttons', 'Skrij gumbe'], pIn: ['Näher', 'Zoom in', 'Približaj'], pOut: ['Weiter weg', 'Zoom out', 'Oddalji'], pShot: ['Foto aufnehmen', 'Take photo', 'Posnemi fotografijo'], pSave: ['Speichern', 'Save', 'Shrani'], pShare: ['Teilen', 'Share', 'Deli'], pBack: ['Neues Foto', 'New photo', 'Nova fotografija'],
  pHold: ['Dein Foto. Lange auf das Bild drücken geht auch.', 'Your photo. Long-pressing the image works too.', 'Tvoja fotografija. Lahko tudi dolgo pritisneš na sliko.'], pDone: ['Foto gespeichert.', 'Photo saved.', 'Fotografija je shranjena.'], pNo: ['Hier nicht erlaubt. Lange auf das Bild drücken, um es zu speichern.', 'Not allowed here. Long-press the image to save it.', 'Tukaj ni dovoljeno. Za shranjevanje dolgo pritisni na sliko.'],
  osm: ['Kartendaten:', 'Map data:', 'Podatki zemljevida:'],
  r0: ['Stubentiger', 'House Tiger', 'Domači tiger'], r1: ['Hinterhofkatze', 'Backyard Cat', 'Dvoriščna mačka'], r2: ['Straßenkatze', 'Street Cat', 'Ulična mačka'], r3: ['Mäuseschreck', 'Mouse Menace', 'Strah miši'], r4: ['Dachläufer', 'Roof Runner', 'Strešni tekač'], r5: ['Parkwächter', 'Park Keeper', 'Varuh parka'], r6: ['Altstadt-Ass', 'Old Town Ace', 'As starega mesta'], r7: ['Kapitän von Lent', 'Captain of Lent', 'Kapitan Lenta'], r8: ['Schlosskatze', 'Castle Cat', 'Grajska mačka'], r9: ['König von Maribor', 'King of Maribor', 'Kralj Maribora'],
  pts: ['Punkte', 'points', 'točk'], newRank: ['Neuer Titel: {r}', 'New title: {r}', 'Nov naziv: {r}'], nextRank: ['Noch {n} Punkte bis zum nächsten Titel', '{n} points to the next title', 'Še {n} točk do naslednjega naziva'], topRank: ['Höchster Titel erreicht', 'Highest title reached', 'Najvišji naziv dosežen'], bestStreak: ['Längste Fang-Serie', 'Longest streak', 'Najdaljši niz ulovov'], streakEnd: ['Serie zu Ende: {n} Fänge', 'Streak over: {n} catches', 'Konec niza: {n} ulovov'], found: ['Entdeckt:', 'Discovered:', 'Odkrito:'],
  m_grey: ['Graue Maus', 'Grey mouse', 'Siva miš'], m_brown: ['Waldmaus', 'Wood mouse', 'Gozdna miš'], m_white: ['Weiße Maus', 'White mouse', 'Bela miš'], m_spot: ['Gefleckte Maus', 'Spotted mouse', 'Lisasta miš'], m_gold: ['Goldene Maus', 'Golden mouse', 'Zlata miš'], hMice: ['Mäuse', 'Mice', 'Miši'], hFinds: ['Entdeckungen', 'Discoveries', 'Odkritja'], miceTip: ['Mäuse leben an Hausmauern, Bäumen und Tonnen. „Schleichen“ macht die Katze leise: stehen bleiben, lauern, dann „Springen“.', 'Mice live by house walls, trees and bins. “Sneak” makes the cat quiet: stop, lie in wait, then “Jump”.', 'Miši živijo ob hišnih zidovih, drevesih in smetnjakih. »Plazi se« utiša mačko: ustavi se, prežiš, nato »Skoči«.'],
  d_ball: ['Ballspiel', 'Playing ball', 'Igra z žogo'], d_yarn: ['Wollknäuel', 'Ball of yarn', 'Klobčič volne'], d_box: ['Karton', 'Cardboard box', 'Kartonska škatla'], d_pot: ['Vom Tisch geschubst', 'Knocked off the table', 'Zbito z mize'], d_laser: ['Laserpunkt', 'Laser dot', 'Laserska pika'], d_fly: ['Schmetterling', 'Butterfly', 'Metulj'], d_glow: ['Glühwürmchen', 'Fireflies', 'Kresničke'], d_nip: ['Katzenminze', 'Catnip', 'Mačja meta'], d_scratch: ['Am Baum gekratzt', 'Tree scratching', 'Praskanje drevesa'], d_wallow: ['Gewälzt', 'A good roll', 'Valjanje'], d_groom: ['Geputzt', 'Grooming', 'Umivanje'], d_pet: ['Gestreichelt', 'Petted', 'Božanje'], d_treat: ['Leckerli vom Markt', 'Market treat', 'Priboljšek s tržnice'], d_alarm: ['Autoalarm', 'Car alarm', 'Avtomobilski alarm'], d_bell: ['Kirchenglocke', 'Church bell', 'Cerkveni zvon'],
  aBox: ['In den Karton', 'Into the box', 'V škatlo'], aTap: ['Anstupsen', 'Nudge', 'Dregni'], aBell: ['Läuten', 'Ring bell', 'Zvoni'], aScratch: ['Kratzen', 'Scratch', 'Praskaj'], aWallow: ['Wälzen', 'Roll', 'Valjaj se'], aGroom: ['Putzen', 'Groom', 'Umij se'],
  yum: ['Mmh, lecker!', 'Yummy!', 'Njam!'], oops: ['Ups!', 'Oops!', 'Ups!'], treatFly: ['Da fliegt ein Leckerli!', 'A treat comes flying!', 'Leti priboljšek!'], laserHere: ['Was ist das für ein roter Punkt?', 'What is that red dot?', 'Kaj je ta rdeča pika?'], laserHit: ['Fast erwischt!', 'Almost got it!', 'Skoraj ujeto!'], flyHit: ['Schmetterling gestupst', 'Butterfly booped', 'Metulj ujet na tačko'],
  dem: ['Höhendaten: Copernicus DEM (ESA)', 'Elevation data: Copernicus DEM (ESA)', 'Višinski podatki: Copernicus DEM (ESA)'],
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
