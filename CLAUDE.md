# Katze in Maribor

3D-Browser-Spiel (Three.js, TypeScript, Vite): eine getigerte Katze läuft frei durch das nachgebaute Maribor rund um Prešernova ulica 24. Zielgerät Pixel 10 Pro, Chrome, Querformat; Hochformat muss auch gehen. Sprache im Spiel und in Kommentaren: Deutsch.

## Befehle
- `npm install`, `npm run dev` (Port 5173), `npm run build` (Typprüfung + dist/), `npm run preview`
- `npm run map` – `maribor.osm` -> `src/data/map.json` (Ergebnis ist eingecheckt; OSM-Datei nie in den Kontext lesen)
- Tests, jeweils bei laufendem `npm run dev`, Bilder landen in `shots/` (nicht eingecheckt):
  - `npm run shots cat|game|all` – Laufphasen-Bogen, Pfotenrutschen in mm, Spielansichten mit Oberfläche
  - `node scripts/jumps.mjs` – Sprünge, Wände, Durchfahrt, Kartenrand, 5 min Zufallslauf
  - `node scripts/city-shots.mjs name:px,py,pz:tx,ty,tz:fov ...` – freie Stadtansichten
- `?debug` in der URL stellt `window.__g` bereit (cat, cam, step(), shot(), pause)

## Aufbau
- Koordinaten in m: x = Ost, z = Süd (Norden = -z), Ursprung = Straßenpunkt 46.56362/15.65162. Winkel yaw: vorne = (sin, cos). In map.json stehen cm.
- `scripts/build-map.mjs`: Straßen als gepufferte Flächen, Boden als überschneidungsfreie Partition (kein Z-Flimmern), Gebäudehöhen schätzen, Dächer per Straight Skeleton, Durchfahrten ausschneiden, Bäume/Autos/Laternen verteilen. Handergänzungen: Prešernova-Bäume, Hydrant, Teilung der Zeile 22-32, IZUM-Auskragung.
  Kantenkennung je Gebäude (`e`): 0 normal, 1 Feuermauer, 2 Durchfahrt, 3 Straßenseite, 4 weglassen.
- `src/world/`: `textures.ts` (alle Oberflächen in EINER Array-Textur + ein gemeinsames Material), `geo.ts` (Dreieckssammler, Kacheln), `buildings.ts`, `house24.ts` (Straßenfassade Nr. 24), `ground.ts`, `trees.ts`, `cars.ts`, `props.ts`, `grass.ts`, `field.ts` (Instancing mit Sichtprüfung und Detailstufen), `sky.ts`
- `src/collision.ts`: Raster aus Polygonen/Quadern/Zylindern; `support` (Standhöhe), `push` (Wände), `ledge` (Sprungziel), `solid` (Kamera), `terrain()` = Gelände (derzeit 0)
- `src/cat/model.ts` (Körper als SDF -> Surface Nets, Fell-Shader), `rig.ts` (Gangarten, IK, Posen), `cat.ts` (Bewegung, Sprung)
- `src/camera.ts`, `input.ts`, `render.ts` (Licht, Schatten, automatische Qualität), `main.ts`

## Regeln
- Keine Google-Daten/-Bilder, kein CDN, keine API-Schlüssel. „© OpenStreetMap-Mitwirkende“ bleibt sichtbar im Menü.
- Neue Stadtteile immer über das gemeinsame Weltmaterial und `Tiles`/`Field`, damit die Zahl der Draw Calls klein bleibt (derzeit ca. 80-140).
- Gangwerte hängen zusammen: Schrittlänge = 0,27 + 0,25·v; duty in `rig.ts` begrenzt den Bodenweg. Nach Änderungen Pfotenrutschen messen (Gehen/Trab max. ca. 2 mm je Bild).

## Offene Punkte
- Bildrate am echten Pixel 10 Pro messen (Menü: „Bildrate anzeigen“); im Container gibt es nur Software-Rendering.
- Galopp: einzelne Pfoten verlieren am Ende der Standphase kurz den Bodenkontakt (max. ca. 16 mm).
- Gebäudedetails abseits von Nr. 22-26 und IZUM sind frei geschätzt; `building:part` wird nicht ausgewertet; die Stadt ist eben; kein Ton.

## Später (vorbereitet, nicht gebaut)
- Laserscan-Höhen clss.si: `Collision.terrain()` und Bodenhöhen in `ground.ts`
- Größeres Gebiet: Ausschnitt `X0…Z1` in `build-map.mjs`, `CENTER` in `cat.ts`; ab dann map.json je Kachel nachladen
- Aufgaben: Orte/Sammelobjekte als eigene Liste neben `map.json`, Auslösung in `step()` in `main.ts`
- Eigene Fotos: als zusätzliche Ebenen in `textures.ts`

## Veröffentlichung
`.github/workflows/pages.yml` baut bei Push auf `main`. Einmalig: Settings -> Pages -> Source: „GitHub Actions“.
