# Katze in Maribor

3D-Browser-Spiel (Three.js, TypeScript, Vite): eine getigerte Katze läuft frei durch das nachgebaute Maribor rund um Prešernova ulica 24. Zielgerät Pixel 10 Pro, Chrome, Querformat; Hochformat muss auch gehen. Sprache im Spiel und in Kommentaren: Deutsch.

## Befehle
- `npm install`, `npm run dev` (Port 5173), `npm run build` (Typprüfung + dist/), `npm run preview`
- `npm run map` (ca. 50 s) – `maribor-gross.osm` -> `src/data/base.json` + `src/data/tiles/i_j.json` (120-m-Kacheln; Ergebnis ist eingecheckt und wird komplett neu geschrieben; OSM-Datei nie in den Kontext lesen)
- Tests, jeweils bei laufendem `npm run dev`, Bilder landen in `shots/` (nicht eingecheckt):
  - `npm run shots cat|game|all` – Laufphasen-Bogen, Pfotenrutschen in mm, Spielansichten mit Oberfläche
  - `node scripts/jumps.mjs` – Sprünge, Wände, Durchfahrt, Kartenrand, 5 min Zufallslauf
  - `node scripts/park-test.mjs orte|lauf|frei [Startzahl]` – Teich, Zäune, Tore, Spielgeräte, Ränder / Zufallslauf im Park / Freikommen neben Zäunen (parallel startbar)
  - `node scripts/sprachen.mjs` – Startseite in drei Sprachen; `node scripts/wasser.mjs bilder|raus` – Schwimmen, Ausstieg an 60 Stellen
  - `node scripts/leben.mjs <Datei.js>` – führt `async (g, H) => {…}` im Spiel aus (H.at, H.run, H.snap, H.out). Hilfen: `H.go(x,z,yaw,r)` = hingehen und laden, `H.view(name,[x,h,z],[x,h,z],fov)` = Höhen über Gelände. Fertig: `scripts/pruef-hoehen.js` (über 200 Orte: Boden, Pfoten, Figuren, Ausstattung schweben/versinken, `teil=0..3`), `scripts/pruef-gebiet.js` (Zufallsproben im ganzen Gebiet, Teil über `URL=…?debug&teil=0..3`), `scripts/pruef-klettern.js`, `scripts/pruef-innen.js` (Zufallslauf in der Schule, Wege zum Ausgang, `teil=0..2`), `scripts/pruef-portal.js` (Gehsteig – Schulportal – Aula und zurück), `scripts/pruef-tricks.js` (Kombo, Zeitlupe, Zufall), `scripts/pruef-verkehr.js` (Katze im Verkehr, Staus, Überschneidungen)
  - `node scripts/oberflaeche.mjs [reise]` – Menüseiten und Knöpfe in drei Handygrößen / alle Schnellreiseziele; `node scripts/leistung.mjs` – Aufrufe, Dreiecke, Speicher je Stufe; `node scripts/ton.mjs` – Klänge offline rechnen, Pegel, `shots/ton.wav`
  - `node scripts/pruef-wege.mjs` – ohne Browser: keine Büsche, Bänke, Zäune auf Pflaster, Wegen oder vor Türen (nach jedem `npm run map`)
  - `node scripts/city-shots.mjs name:px,py,pz:tx,ty,tz:fov ...` – freie Stadtansichten
- `?debug` in der URL stellt `window.__g` bereit (cat, cam, city, life, step(), shot(), pause); `await __g.city.loadAll()` lädt für Tests die ganze Karte

## Aufbau
- Koordinaten in m: x = Ost, z = Süd (Norden = -z), Ursprung = Straßenpunkt 46.56362/15.65162. Winkel yaw: vorne = (sin, cos). In den Kartendaten stehen cm. Höhe 0 = Prešernova 24 = 279 m Seehöhe (`ZERO` in `relief.mjs`), Altstadt ca. -6, Drau = -28, Stadtparkteich +2, Drei Teiche +16/+20/+25, Piramida +107.
- Gelände: `scripts/relief.mjs` rechnet ein 8-m-Raster aus einer eingetragenen Höhentabelle (Copernicus DEM, `DEM`; in der Stadt untere Werte wegen Dächern, Wald -8 m), festen Gipfeln und Uferkanten (geschätzt); `ease` entschärft Straßen, `facet` macht sanfte 40-m-Felder eben (spart Dreiecke, `relief.plane` erkennt sie), `src/world/relief.ts` liest es (jede Zelle zwei Dreiecke, beide Seiten müssen gleich teilen). Gebaut wird „flach“: `Geo.H`/`lift`, `Field` (`drape` = Neigung mitnehmen) und `Collision` (`flat`, `lift`) heben alles beim Einfügen an. Häuser stehen waagrecht auf `seatOf()` mit Sockel bis unter das Gelände.
- Immer geladen: `bridges.ts` (Drau-Brücken, `Deck.at` = Plattenhöhe, Gleise), `landmarks.ts` (Wahrzeichen aus OSM-Gebäudeteilen `base.lands`, Rebe, Pestsäule), `far.ts` (Fernsicht: grobes Gelände `kinds`, Häuserklötze, im geladenen Umkreis ausgeblendet).
- `scripts/build-map.mjs`: Straßen als gepufferte Flächen, Boden als überschneidungsfreie Partition (kein Z-Flimmern), Gebäudehöhen schätzen, Dächer per Straight Skeleton, Durchfahrten ausschneiden, Bäume/Autos/Laternen verteilen. Handergänzungen: Prešernova-Bäume, Hydrant, Teilung der Zeile 22-32, IZUM-Auskragung. Zäune (`fence()`, Tore, Grundstücksgrenzen, Schulen, Sportplätze) sind aus Straßenrand und Gebäudelage errechnet und enden vor Wegen, Gebäuden und Bäumen. Pflanzen `plants`: 0 Schilf, 1 Strauch, 2 Blütenstrauch, 3 hohes Gras, 4 Beetblume, 5 Rebe, 6 Stein. Schritt „Aufräumen“ entfernt oder versetzt am Ende alles auf Wegen und vor Türen. Bodenflächen werden auf fehlerfreie Dreieckszerlegung geprüft und sonst geteilt.
  Kantenkennung je Gebäude (`e`): 0 normal, 1 Feuermauer, 2 Durchfahrt, 3 Straßenseite, 4 weglassen.
- Kartendaten: `base.json` immer geladen (Teiche, Straßennamen, `net` = Straßen-, Rad-, Gehwegnetz, Ampeln, Haltestellen, Bänke); Kacheln enthalten Boden, Gebäude, Bäume, Autos, Kleinteile, `shops`, `bits`, `dash` usw.
- `src/world/city.ts`: lädt Kacheln je Grafikstufe < 250/310/360 m, baut sie als Generator mit Zeitbudget je Bild auf, gibt sie 90 m weiter wieder frei. Kollision und Instanzen gehören einer Kachel (`owner`/`key`). Neue Ausstattung als `Kit` (`fields`, `place`) einhängen; Feinteile an Fassaden in das `dg`-Netz (nur < 55 m sichtbar).
- `src/i18n.ts`: ALLE Texte in Deutsch, Englisch, Slowenisch; HTML über `data-t`/`data-ta`. Neue Texte immer in allen drei Sprachen.
- `src/life/`: `life.ts` (Höchstzahlen je Grafikstufe, bewegliche Hindernisse `col.dyn`), `swarm.ts` (animierte Instanzen: Gelenke im Vertexshader, `Body` = Netzbauer), `pond.ts` (Fische, Enten, Schwäne; im Fluss wandern sie mit der Katze mit), `river.ts` (Boote), `people.ts` (Menschen, Tauben), `traffic.ts` (Autos, Bus, Räder, Ampeln). Regel: Fahrzeuge halten IMMER vor der Katze; nach Änderungen `pruef-verkehr.js` (Treffer = 0).
- `src/world/env.ts`: ein gemeinsames Uniform-Feld `E`/`uE` für ALLE Materialien (Nacht, Nässe, Schnee, Regen, Himmelsfarben, Nebel, Zeit, nächste Lampen), eingehängt in die Shaderbausteine von three.js. Schnee, Laternenlicht und Pfützen brauchen daher keinen eigenen Code je Objekt; `NOSNOW` = kein Schnee, `GLOWS` = leuchtet auch nachts, Texturebene + `GLOW` = Leuchtenkopf.
- `src/world/weather.ts`: Tageszeit (`hour`, 14 Uhr = Grundlicht) und Wetter, Automatik (1 Spielstunde je Minute, nachts schneller), Regen/Flocken im Vertexshader, Lichtschein, Pfotenabdrücke (`rig.onStep`), setzt `audio.mood` und `life.crowd`; `studio` = Tageslicht für die Seite „Katze“. Fensterlicht: ganzzahliger uv-Versatz je Fassadenfeld in `buildings.ts` = Kennung.
- `src/audio.ts`: alle Klänge errechnet (Web Audio), Start erst nach Berührung (`unlock`); `src/store.ts`: localStorage mit try/catch (`katze.*`)
- `src/game/quests.ts`: freiwillige Aufgaben (Fische, Tauben, 24 goldene Pfoten, 8 Orte, Aussicht); `src/cat/look.ts`: Felle, Augen, Halsband, Name (`rig.setLook`)
- `src/life/cats.ts`: bis zu 3 andere Katzen (gemeinsames gröberes Netz, Gesicht in zwei Netze gebacken), `dogs.ts`: Hunde an der Leine, hängen an `People`
- `src/ui/orbit.ts`: Kreiskamera für Katzenseite und Fotomodus, `src/ui/photo.ts`: Fotomodus. Im Spiel-Link (Artifact) speichert `window.claude.use('downloads')`, sonst `<a download>`; Teilen nur, wenn der Browser es erlaubt.
- `src/life/mice.ts` (Mäuse), `src/life/toys.ts` (Bälle, Wolle, Kartons, Geschirr, Leckerli, Laserpunkt, Glocke, Autoalarm; `context()` belegt die Kontexttaste), `src/life/fx.ts` (Teilchen), `src/cat/acts.ts` (kurze Handlungen der Katze), `src/game/progress.ts` (Punkte, Titel), `src/game/mini.ts` (Mäusejagd, Dachlauf über `RINGS`, Verstecken, Einstiegstipps)
- `src/world/school.ts`: Schule Prešernova 19 (`neu19`), Aškerčeva 6 (`alt6`) und IZUM: Fassaden je Gebäudekante (`schoolEdge`, `wallKit` = Kasten/Wand mit Öffnungen/Bogen), Vorplatz `buildYard` (nur Kachel `-1_-1`) mit Eingangsportal zwischen Neubau und Altbau (offen nach Osten, Tür bei x -22,6 / z -56,4; `DOOR` in `main.ts`); Texturebene `school` mit Feldern `ATLAS`. `src/life/pupils.ts`: Schulkinder (7-17 Uhr, Unterricht/Pause im Wechsel mit Glocke, Wege über Knoten `N`).
- `src/world/indoor.ts`: Schule von innen, eigener Bereich bei x = 3000 (`ROOMS`, `wall` = Wand mit Türen/Fenstern samt Kollision, `b` = Quader mit Hindernis). Wird erst beim Hineingehen per `import()` geladen und gebaut (`enter`/`quit` in `main.ts`), beim Hinausgehen freigegeben. Solange gilt `col.room` (Bodenhöhe drinnen), `life.setInside`, `weather.inside`, `audio.mood.inside`; Stadt und Leben draußen ruhen. Raumfolge und Ausstattung frei erfunden.
- `src/game/tricks.ts`: zwölf Tricks (Kreismenü `#tricks`, Freischalten `NEED`, Punkte, Kombo, Zeitlupe `scale`); Haltungen als `t…` in `acts.ts` (`free` = Laufen geht weiter), Bewegung über `before`/`move`/`after` rund um `cat.update`, `cat.hop`/`shift`/`held`. Geländer und Zäune über `col.rail()`; High Five ruft über `people.call()` einen Fußgänger mit freiem Weg.
- Seite „Info“ (`pgInfo` in `index.html`): Impressum, Datenschutz, Quellen; Wortlaut vom Medieninhaber vorgegeben.
- `src/ui/travel.ts`: Schnellreiseziele und Karte; Menüseiten sind `<section>` in `index.html`, Wechsel über `data-page`
- `src/world/water.ts`: Gewässer mit eigener Höhe `Pond.y`, Tiefe, Strömung der Drau (`FLOW` in `cat.ts`), Wellen, Spritzer; `details.ts`: Schilder, Tische, Tonnen, Geschäftsfronten, Kanaldeckel, Laub, Gras
- `src/world/`: `textures.ts` (alle Oberflächen in EINER Array-Textur + ein gemeinsames Material), `geo.ts` (Dreieckssammler, Kacheln), `buildings.ts`, `house24.ts` (Straßenfassade Nr. 24), `ground.ts`, `trees.ts`, `cars.ts`, `props.ts` (Kleinteile), `playground.ts` (Spielgeräte, Denkmäler, Tafeln), `fences.ts` (Zäune/Tore als Instanzen, nah/fern), `park.ts` (Wasser, Brunnen, Brücken, Stufen, Paviljon, Sportplätze, Pflanzen), `grass.ts`, `field.ts` (Instancing in 32-m-Kacheln mit Sichtweite und Detailstufen), `sky.ts`
- `src/collision.ts`: Raster aus Polygonen/Quadern/Zylindern; `support` (Standhöhe), `push` (Wände), `ledge` (Sprungziel), `solid` (Kamera), `terrain()` = Gelände, `level()` = Wasserhöhe, `deck()` = Brücke; Kennung `f`: 1 dünner Zaun (Kamera sieht durch, Katze springt im Lauf darüber, aus dem Stand hinauf), 3 Mensch/Rad (Kamera sieht durch). Teich: `ground()` liefert den Grund, `shore()` den Uferabstand; tief = schwimmen. Schrägdächer sind begehbar (`roof`, `top()`), Kamine fest. `trunk()` = kletterbarer Stamm (Radius > 0,22).
- `src/cat/model.ts` (Körper als SDF -> Surface Nets, Fell-Shader), `rig.ts` (Gangarten, IK, Posen), `cat.ts` (Bewegung, Sprung, Schwimmen, Klettern `onTree`)
- `src/camera.ts`, `input.ts`, `render.ts` (Licht, Schatten, automatische Qualität), `main.ts`

## Regeln
- Keine Google-Daten/-Bilder, kein CDN, keine API-Schlüssel. „© OpenStreetMap-Mitwirkende“ und „Höhendaten: Copernicus DEM (ESA)“ bleiben sichtbar im Menü.
- Neue Stadtteile immer über das gemeinsame Weltmaterial und `Tiles`/`Field`, damit die Zahl der Draw Calls klein bleibt (derzeit max. ca. 266 / 1,27 Mio. Dreiecke auf „Hoch“, 195 / 0,70 Mio. auf „Niedrig“).
- Gangwerte hängen zusammen: Schrittlänge = 0,27 + 0,25·v; duty in `rig.ts` begrenzt den Bodenweg. Nach Änderungen Pfotenrutschen messen (Gehen/Trab max. ca. 2 mm je Bild).

## Offene Punkte
- Etappe 1 lief am Pixel 10 Pro mit 60 fps; ab Etappe 2a dort noch nicht gemessen (im Container nur Software-Rendering).
- An Kreuzungen schneiden sich Fahrzeuge selten kurz (unter 0,1 % der Stichproben). Menschen streifen gelegentlich Hecken und am Gehsteig geparkte Autos. Ampeln folgen festen Phasen, Geschäfte haben erfundene Fronten und neutrale Schilder.
- Galopp: Pfoten rutschen noch max. ca. 5 mm je Bild.
- Hangkanten und Brückenköpfe (`EDGE`, `TOP_S`, `HEAD`), Brückenbauart und -farben, Fenster, Portale, Turmhelme und Farben der Wahrzeichen sind geschätzt; Marktstände und Boote erfunden.
- Schule: Maße, Teilung, Farben, Vorplatz und Bodenbemalung nach Beschreibung geschätzt, Kinder erfunden.
- Gebäudedetails abseits von Nr. 22-26, Schule und IZUM sind frei geschätzt; `building:part` nur bei Wahrzeichen. Klänge sind nachgebildet, Glockentöne und andere Katzen erfunden.

## Später (vorbereitet, nicht gebaut)
- Laserscan-Höhen clss.si: nur `scripts/relief.mjs` ersetzen (gleiches Rasterformat)
- Größeres Gebiet: Ausschnitt `X0…Z1` in `build-map.mjs`; `AREA` in `cat.ts` folgt `base.box`
- Eigene Fotos: als zusätzliche Ebenen in `textures.ts`

## Veröffentlichung
`.github/workflows/pages.yml` baut bei Push auf `main`. Einmalig: Settings -> Pages -> Source: „GitHub Actions“.
