# Katze in Maribor

3D-Browser-Spiel (Three.js, TypeScript, Vite): eine getigerte Katze läuft frei durch das nachgebaute Maribor rund um Prešernova ulica 24. Zielgerät Pixel 10 Pro, Chrome, Querformat; Hochformat muss auch gehen. Sprache im Spiel und in Kommentaren: Deutsch.

## Befehle
- `npm install`, `npm run dev` (Port 5173), `npm run build` (Typprüfung + dist/), `npm run preview`
- `npm run map` – `maribor.osm` -> `src/data/base.json` + `src/data/tiles/i_j.json` (120-m-Kacheln; Ergebnis ist eingecheckt und wird komplett neu geschrieben; OSM-Datei nie in den Kontext lesen)
- Tests, jeweils bei laufendem `npm run dev`, Bilder landen in `shots/` (nicht eingecheckt):
  - `npm run shots cat|game|all` – Laufphasen-Bogen, Pfotenrutschen in mm, Spielansichten mit Oberfläche
  - `node scripts/jumps.mjs` – Sprünge, Wände, Durchfahrt, Kartenrand, 5 min Zufallslauf
  - `node scripts/park-test.mjs orte|lauf|frei [Startzahl]` – Teich, Zäune, Tore, Spielgeräte, Ränder / Zufallslauf im Park / Freikommen neben Zäunen (parallel startbar)
  - `node scripts/sprachen.mjs` – Startseite in drei Sprachen; `node scripts/wasser.mjs bilder|raus` – Schwimmen, Ausstieg an 60 Stellen
  - `node scripts/leben.mjs <Datei.js>` – führt `async (g, H) => {…}` im Spiel aus (H.at, H.run, H.snap, H.out). Fertig: `scripts/pruef-klettern.js` (60 Bäume), `scripts/pruef-verkehr.js` (Katze im Verkehr, Staus, Überschneidungen)
  - `node scripts/city-shots.mjs name:px,py,pz:tx,ty,tz:fov ...` – freie Stadtansichten
- `?debug` in der URL stellt `window.__g` bereit (cat, cam, city, life, step(), shot(), pause); `await __g.city.loadAll()` lädt für Tests die ganze Karte

## Aufbau
- Koordinaten in m: x = Ost, z = Süd (Norden = -z), Ursprung = Straßenpunkt 46.56362/15.65162. Winkel yaw: vorne = (sin, cos). In den Kartendaten stehen cm.
- `scripts/build-map.mjs`: Straßen als gepufferte Flächen, Boden als überschneidungsfreie Partition (kein Z-Flimmern), Gebäudehöhen schätzen, Dächer per Straight Skeleton, Durchfahrten ausschneiden, Bäume/Autos/Laternen verteilen. Handergänzungen: Prešernova-Bäume, Hydrant, Teilung der Zeile 22-32, IZUM-Auskragung. Zäune (`fence()`, Tore, Grundstücksgrenzen, Schulen, Sportplätze) sind aus Straßenrand und Gebäudelage errechnet und enden vor Wegen, Gebäuden und Bäumen. Pflanzen `plants`: 0 Schilf, 1 Strauch, 2 Blütenstrauch, 3 hohes Gras, 4 Beetblume, 5 Rebe, 6 Stein. Bodenflächen werden auf fehlerfreie Dreieckszerlegung geprüft und sonst geteilt.
  Kantenkennung je Gebäude (`e`): 0 normal, 1 Feuermauer, 2 Durchfahrt, 3 Straßenseite, 4 weglassen.
- Kartendaten: `base.json` immer geladen (Teiche, Straßennamen, `net` = Straßen-, Rad-, Gehwegnetz, Ampeln, Haltestellen, Bänke); Kacheln enthalten Boden, Gebäude, Bäume, Autos, Kleinteile, `shops`, `bits`, `dash` usw.
- `src/world/city.ts`: lädt Kacheln < 420 m, baut sie als Generator mit Zeitbudget je Bild auf, gibt sie > 520 m frei. Kollision und Instanzen gehören einer Kachel (`owner`/`key`). Neue Ausstattung als `Kit` (`fields`, `place`) einhängen; Feinteile an Fassaden in das `dg`-Netz (nur < 55 m sichtbar).
- `src/i18n.ts`: ALLE Texte in Deutsch, Englisch, Slowenisch; HTML über `data-t`/`data-ta`. Neue Texte immer in allen drei Sprachen.
- `src/life/`: `life.ts` (Höchstzahlen je Grafikstufe, bewegliche Hindernisse `col.dyn`), `swarm.ts` (animierte Instanzen: Gelenke im Vertexshader, `Body` = Netzbauer), `pond.ts` (Fische, Enten), `people.ts` (Menschen, Tauben), `traffic.ts` (Autos, Bus, Räder, Ampeln). Regel: Fahrzeuge halten IMMER vor der Katze; nach Änderungen `pruef-verkehr.js` (Treffer = 0).
- `src/world/water.ts`: Teichtiefe, Wellen, Spritzer; `details.ts`: Schilder, Tische, Tonnen, Geschäftsfronten, Kanaldeckel, Laub, Gras
- `src/world/`: `textures.ts` (alle Oberflächen in EINER Array-Textur + ein gemeinsames Material), `geo.ts` (Dreieckssammler, Kacheln), `buildings.ts`, `house24.ts` (Straßenfassade Nr. 24), `ground.ts`, `trees.ts`, `cars.ts`, `props.ts` (Kleinteile), `playground.ts` (Spielgeräte, Denkmäler, Tafeln), `fences.ts` (Zäune/Tore als Instanzen, nah/fern), `park.ts` (Wasser, Brunnen, Brücken, Stufen, Paviljon, Sportplätze, Pflanzen), `grass.ts`, `field.ts` (Instancing in 32-m-Kacheln mit Sichtweite und Detailstufen), `sky.ts`
- `src/collision.ts`: Raster aus Polygonen/Quadern/Zylindern; `support` (Standhöhe), `push` (Wände), `ledge` (Sprungziel), `solid` (Kamera), `terrain()` = Gelände (derzeit 0); Kennung `f`: 1 dünner Zaun (Kamera sieht durch, Katze springt im Lauf darüber, aus dem Stand hinauf), 3 Mensch/Rad (Kamera sieht durch). Teich: `ground()` liefert den Grund, `shore()` den Uferabstand; tief = schwimmen. `trunk()` = kletterbarer Stamm (Radius > 0,22).
- `src/cat/model.ts` (Körper als SDF -> Surface Nets, Fell-Shader), `rig.ts` (Gangarten, IK, Posen), `cat.ts` (Bewegung, Sprung, Schwimmen, Klettern `onTree`)
- `src/camera.ts`, `input.ts`, `render.ts` (Licht, Schatten, automatische Qualität), `main.ts`

## Regeln
- Keine Google-Daten/-Bilder, kein CDN, keine API-Schlüssel. „© OpenStreetMap-Mitwirkende“ bleibt sichtbar im Menü.
- Neue Stadtteile immer über das gemeinsame Weltmaterial und `Tiles`/`Field`, damit die Zahl der Draw Calls klein bleibt (derzeit ca. 180-216, 0,64-0,85 Mio. Dreiecke auf „Hoch“, 161-185 und 0,39-0,49 Mio. auf „Niedrig“).
- Gangwerte hängen zusammen: Schrittlänge = 0,27 + 0,25·v; duty in `rig.ts` begrenzt den Bodenweg. Nach Änderungen Pfotenrutschen messen (Gehen/Trab max. ca. 2 mm je Bild).

## Offene Punkte
- Etappe 1 lief am Pixel 10 Pro mit 60 fps; Etappe 2a dort noch nicht gemessen (im Container nur Software-Rendering).
- An Kreuzungen schneiden sich Rad und Auto selten kurz (ca. 0,3 % der Stichproben). Ampeln folgen festen Phasen, Geschäfte haben erfundene Fronten und neutrale Schilder.
- Galopp: Pfoten rutschen noch max. ca. 5 mm je Bild.
- Die drei Teiche (Trije ribniki) liegen nördlich des OSM-Ausschnitts. Das Gelände ist eben, daher sind Stufen nur flach und der Hang zur Piramida fehlt.
- Gebäudedetails abseits von Nr. 22-26 und IZUM sind frei geschätzt; `building:part` wird nicht ausgewertet; die Stadt ist eben; kein Ton.

## Später (vorbereitet, nicht gebaut)
- Laserscan-Höhen clss.si: `Collision.terrain()` und Bodenhöhen in `ground.ts`
- Größeres Gebiet: Ausschnitt `X0…Z1` in `build-map.mjs`, `AREA` in `cat.ts` (begehbares Rechteck + Zipfel im Südwesten); Kacheln laden schon nach, für Etappe 2b (Hauptplatz, Lent, Drauufer) nur OSM-Datei und Ausschnitt vergrößern; `net` in base.json wächst mit
- Aufgaben: Orte/Sammelobjekte als eigene Liste neben `base.json`, Auslösung in `step()` in `main.ts`
- Eigene Fotos: als zusätzliche Ebenen in `textures.ts`

## Veröffentlichung
`.github/workflows/pages.yml` baut bei Push auf `main`. Einmalig: Settings -> Pages -> Source: „GitHub Actions“.
