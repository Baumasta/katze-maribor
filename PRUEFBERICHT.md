# Prüfbericht „Katze in Maribor“

Stand: 26. 12. 2026, geprüft wurde `main` bei Commit `47a4632` (Etappe 16). Am Spiel selbst ist nichts geändert, dieser Bericht ist die einzige neue Datei. Alle acht Bereiche sind fertig geprüft.

**So wurde geprüft:** im Browser Chromium mit nachgebildeter Grafikkarte (Software-Rendering), dazu alle Prüfskripte des Projekts und eigene Tests mit echten Klicks und Berührungen. Nur die reinen Bilderskripte sind durch eigene Bilder ersetzt. Ein echtes Handy stand nicht zur Verfügung. Jeder Punkt mit der Art „Fehler“ ist selbst nachgestellt. Vermutungen stehen getrennt weiter unten.

**Zahlen aus Software-Rendering** taugen zum Vergleichen, nicht als Bildrate eines Handys.

**Reihenfolge:** nach Bedeutung für den Spieler, das Wichtigste zuerst. „Ohne Rückfrage: ja“ heißt, dass die Verbesserung umgesetzt werden kann, ohne dass Markus vorher entscheiden muss.

## Übersicht

| Nr. | Punkt | Bereich | Art | Aufwand | Ohne Rückfrage |
|---|---|---|---|---|---|
| 1 | In der ganzen unteren Stadt springt die Katze auf nichts hinauf | Spielfehler | Fehler | klein | ja |
| 2 | Einführung aus einem Gebäude heraus gestartet: Katze steht am Kartenrand | Spielfehler | Fehler | klein | ja |
| 3 | „Verstecken“ in einem Gebäude gestartet: Spiel verschwindet ohne Meldung | Spielfehler | Fehler | klein | ja |
| 4 | Kein Internet beim Nachladen: grüne Wiese statt Stadt, kein Hinweis | Spielfehler | Fehler | klein | ja |
| 5 | Hinterbeine der Katze springen beim Hinsetzen und Schleichen seitlich heraus | Bild | Fehler | klein | ja |
| 6 | Einführung: Hinweis verdeckt genau den Knopf, den man drücken soll | Bedienung | Fehler | klein | ja |
| 7 | Unnötige Rechenarbeit in jedem Bild, mit einer Zeile behoben | Tempo | Verbesserung | klein | ja |
| 8 | Geschichtentext schließt nach 14 Sekunden und kommt nie wieder | Spielfehler | Verbesserung | klein | ja |
| 9 | Neue Fassung und schwaches Netz: Die installierte App startet nicht | Code | Fehler | mittel | ja |
| 10 | Sehr langsame Geräte: Automatik schaltet nie herunter | Tempo | Fehler | klein | ja |
| 11 | Zurück-Taste verlässt sofort das ganze Spiel | Bedienung | Verbesserung | klein bis mittel | ja |
| 12 | Erstes Betreten von Nr. 24 und Kaffeehaus: 43 neue Shader hinter schwarzem Bild | Tempo | Verbesserung | klein bis mittel | ja |
| 13 | Zwei offene Fenster: Das ältere löscht den neueren Spielstand | Spielfehler | Fehler | klein | ja |
| 14 | Auf „Niedrig“ haben geparkte Autos hinten ein Loch | Bild | Fehler | klein | ja |
| 15 | Auf den Drau-Brücken glaubt das Spiel an sechs Stellen, unter den Pfoten sei Wasser | Spielfehler | Fehler | klein | ja |
| 16 | Kurze Meldungen überschreiben einander | Spielfehler | Fehler | klein | ja |
| 17 | Hügel hinter der Drau leuchten nachts mit hellen Flecken | Bild | Fehler | klein | ja |
| 18 | Winter wirkt nicht wie Winter: grünes Schilf, grüner Teich, cremeweißes Laub, Schmetterlinge | Bild | Verbesserung | klein bis mittel | ja (Farbtöne kurz zeigen) |
| 19 | Hochformat auf kleineren Handys: grüne Taste verdeckt die Katze | Bedienung | Verbesserung | klein | ja |
| 20 | Blattbüschel schweben frei neben den Bäumen | Bild | Fehler | klein | ja |
| 21 | Weiße Schrift auf den Tasten bei Schnee und Sonne schwach lesbar | Bedienung | Verbesserung | klein | nein |
| 22 | Geht im laufenden Spiel etwas schief, bleibt es stumm | Code | Fehler | klein | ja |
| 23 | Am iPhone kann der Spielstand nach sieben Tagen Pause weg sein | Code | Verbesserung | klein | ja |
| 24 | Es regnet unter Dächern und Brücken | Bild | Fehler | klein | ja |
| 25 | Vor dem Veröffentlichen prüft nichts, ob das Spiel startet | Code | Verbesserung | mittel | ja |
| 26 | Infotafel Gerichtsturm: Der heutige Turm ist nicht der von 1310 | Texte | Fehler | klein | ja |
| 27 | Schwimmende Katze: Beine unter Wasser wie ein blassblauer Geist | Bild | Verbesserung | klein | ja |
| 28 | Start auf schwachen Handys: lange Rechenzeit ohne sichtbaren Fortschritt | Tempo | Verbesserung | mittel | ja |
| 29 | „Hinausschauen“ passt nicht auf die Taste | Bedienung | Fehler | klein | ja |
| 30 | Höhendaten: Der vorgeschriebene Hinweis fehlt | Recht | Fehler | klein | ja |
| 31 | Spiegelung in der Drau mit harten senkrechten Kanten | Bild | Verbesserung | klein | ja |
| 32 | Lizenztext von three.js fehlt im fertigen Spiel | Recht | Fehler | klein | ja |
| 33 | 18 Prüfskripte übersehen etwas oder melden Falsches | Code | Verbesserung | mittel | ja |
| 34 | Wettlauf mit Stadtkatzen ist selten zu gewinnen | Spielfehler | Geschmackssache | klein | nein |
| 35 | Von der Piramida wirkt die Ebene heller als der Himmel, mit harter Kante | Bild | Verbesserung | mittel | ja |
| 36 | Tafeln und Schluss der Geschichten schließen mit „Los geht’s“ | Texte | Verbesserung | klein | ja |
| 37 | Mauerwerk von Wasserturm und Brückenpfeilern wiederholt sich sichtbar | Bild | Verbesserung | klein bis mittel | ja |
| 38 | Einführung: „Weiter = schneller“ steht direkt über dem Knopf „Weiter“ | Texte | Verbesserung | klein | ja |
| 39 | Keine Obergrenze bei 60 Bildern je Sekunde | Tempo | Geschmackssache | klein | nein |
| 40 | Kirchenglocken läuten ein Drittel des Tages, nachts fast ohne Pause | Ton | Geschmackssache | klein | nein |
| 41 | Kleine Unstimmigkeiten bei Figuren und Aussicht | Bild | Verbesserung | klein | ja |
| 42 | Beim Verlassen eines Gebäudes schlägt die Kirche zur falschen Zeit | Ton | Fehler | klein | ja |
| 43 | „Niedrig“: Rasen verschmiert, Scheinwerfer als weiße Kästchen | Bild | Verbesserung | klein | ja |
| 44 | Schrift im Trickrad sehr klein | Bedienung | Verbesserung | klein | ja |
| 45 | „1 Mäuse“ nach der Mäusejagd | Texte | Fehler | klein | ja |
| 46 | GitHub warnt vor veralteten Bausteinen beim Veröffentlichen | Code | Verbesserung | klein | ja |
| 47 | Die Alte Rebe heißt im deutschen Spiel zweimal verschieden | Texte | Verbesserung | klein | ja |
| 48 | iPhone mit Stummschalter: kein Ton und kein Hinweis | Ton | Geschmackssache | klein | nein |
| 49 | App lädt 7,6 MB im Hintergrund, auch bei eingeschaltetem Datensparen | Tempo | Verbesserung | klein | ja |
| 50 | Kein Hinweis, wo es die bearbeiteten Kartendaten gibt | Recht | Verbesserung | klein | nein |
| 51 | „Neue Version … gilt ab dem nächsten Start“ erscheint, obwohl sie schon läuft | Code | Fehler | klein | ja |
| 52 | Zusätzlicher Schutz: Inhaltsregel für die Seite | Recht | Verbesserung | klein | ja |
| 53 | Kleine Reste im Code | Code | Verbesserung | klein | ja |
| 54 | CLAUDE.md ist zur Hälfte Baugeschichte | Code | Geschmackssache | klein | nein |
| 55 | Datenschutz: Zweck und Link zu GitHub ergänzen | Recht | Geschmackssache | klein | nein |
| 56 | Autos sind nur so laut wie die eigenen Pfoten | Ton | Geschmackssache | klein | nein |
| 57 | Englisch: „A tit sits at the blue bird box“ | Texte | Geschmackssache | klein | nein |
| 58 | Öffentliches Projekt ohne Lizenzdatei | Recht | Geschmackssache | klein | nein |

## Funde im Einzelnen

### 1. In der ganzen unteren Stadt springt die Katze auf nichts hinauf

*Spielfehler · Fehler*

- **Was:** Der Knopf „Springen“ findet in der Altstadt, in Lent, am Hauptplatz und im Osten kein Ziel. Die Katze hüpft vor Bank, Auto, Mauer oder Zaun nur kurz hoch und landet wieder am Boden. Rund um die Prešernova und im Stadtpark klappt es.
- **Wo:** `src/collision.ts:97` (`ledge`) und `src/cat/cat.ts:54–57` (`launch`). Im Spiel überall, wo die Oberkante eines Gegenstands tiefer liegt als die Prešernova 24 (Höhe 0).
- **Beleg:** `ledge` liefert die absolute Höhe, „nichts gefunden“ ist aber −1, und `launch` prüft `h > 0`. Unterhalb von Höhe 0 ist jede Kante negativ und gilt als „nichts da“. Eigener Test aus dem Stand: oben 14 von 14 Bänken, 12 von 13 Autos, 14 von 14 Mauern; unten 0 von 14, 0 von 14, 0 von 14. Gegenprobe mit dem Vorschlag unten, nur im Test-Browser eingesetzt: unten 42 von 42 Sprüngen gelungen, oben weiter 42 von 42. Mit dem echten Springen-Knopf: Parkbank bei −193/−2 → Katze sitzt 0,45 m höher; Bank in Lent bei −551/796 → 0,00 m. Betroffen sind 47 % der Landfläche, 1445 von 1871 geparkten Autos, 103 von 228 Parkbänken, 222 von 244 Ladenbänken und 586 von 2018 Mauern und Zäunen. Auch auf kein Geländer der Drau-Brücken kommt die Katze, 0 von 114 Sprüngen. Der Fehler besteht seit dem Höhenmodell (Etappe 2b, Commit `0b2501a`).
- **Auswirkung:** Sehr deutlich: Wer in die Altstadt reist, erlebt, dass Springen dort „kaputt“ ist. Auch das Laufen über niedrige Zäune fällt dort aus.
- **Vorschlag:** „Nichts gefunden“ als `null` (oder −∞) zurückgeben und an den drei Stellen in `launch` darauf prüfen statt auf `> 0`. Dazu einen Prüflauf für Sprünge unten in der Stadt, siehe Punkt 33.
- **Aufwand:** klein · **Risiko:** gering (vier Stellen, danach Sprünge oben und unten prüfen). Eine Nebenwirkung: Die Katze kommt dann auf die Brückengeländer und auch darüber hinweg. Von 114 Testsprüngen endeten 58 oben auf dem Geländer und 32 in der Drau. Sie schwimmt dort und findet am Ufer hinaus · **Ohne Rückfrage:** ja, nur ob sie von der Brücke springen darf, ist Geschmackssache

### 2. Einführung aus einem Gebäude heraus gestartet: Katze steht am Kartenrand

*Spielfehler · Fehler*

- **Was:** Wer in einem Haus, im Café oder in der Schule die Einstellungen öffnet und „Einführung starten“ drückt, findet die Katze weit draußen am östlichen Kartenrand wieder.
- **Wo:** `src/main.ts:97`, `$('bIntro').onclick`: `quit()` räumt den Raum weg, setzt die Katze aber nicht vor die Tür (`leave()` und `travel()` tun das).
- **Beleg:** Mit echten Klicks aus Haus, Café und Schule nachgestellt: Die Katze steht jedes Mal bei x = 365, z = 0 bis 5, Anzeige „Hier endet das Gebiet“, rund 360 m vom Startplatz. Die Einführung verlangt dann das Laufen, obwohl die Katze gegen den Rand schaut.
- **Auswirkung:** Trifft vor allem neue Spieler, also genau jene, die Hilfe suchen.
- **Vorschlag:** Vor `intro.start()` die Katze wie beim Hinausgehen vor die Tür setzen und die Kamera zurücksetzen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 3. „Verstecken“ in einem Gebäude gestartet: Spiel verschwindet ohne Meldung

*Spielfehler · Fehler*

- **Was:** Im Haus, im Café und in der Schule zählt das Minispiel 3-2-1 herunter und ist dann weg. Keine Ergebnisseite, kein Hinweis. Verwandt: Startet man drinnen eine Geschichte, schließt sich nur das Menü. Ziel und Pfeil kommen erst, wenn die Katze hinausgeht, und das sagt niemand.
- **Wo:** `src/game/mini.ts` (`start('hide')`, `play`, Abbruch bei `far > 60`). Drinnen ruhen die Stadtkatzen (`life.update`), die versteckte Katze ist deshalb noch die von draußen, rund 2990 m entfernt. Bei den Geschichten blendet `src/game/story.ts:131` (`off`) die Anzeige in Räumen aus.
- **Beleg:** In allen drei Gebäuden nachgestellt: etwa 0,3 s nach dem Herunterzählen ist kein Spiel mehr aktiv. Gegenprobe draußen: läuft normal, versteckte Katze 20,7 m entfernt. Geschichte in allen drei Gebäuden mit echten Klicks gestartet: 4 s lang ändert sich am Bildschirm nichts, nach dem Hinausgehen ist die Anzeige da.
- **Auswirkung:** Der Spieler glaubt, das Spiel sei abgestürzt.
- **Vorschlag:** Ist die Katze drinnen, wie bei „zu hoch“ oder „im Wasser“ zum üblichen Startplatz im Park gehen. Bei der Geschichte genügt eine kurze Meldung, dass es draußen losgeht.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 4. Kein Internet beim Nachladen: grüne Wiese statt Stadt, kein Hinweis

*Spielfehler · Fehler*

- **Was:** Fällt das Netz aus, bevor die App alles gespeichert hat, „gelingt“ eine Schnellreise trotzdem. Die Katze steht dann auf leerem Boden zwischen glatten Klötzen. Das Spiel fragt die fehlenden Teile in jedem Bild neu an.
- **Wo:** `src/world/city.ts` (`fetch`, `update`): Eine misslungene Kachel wird sofort wieder auf „nicht geladen“ gesetzt, ohne Wartezeit und ohne Meldung.
- **Beleg:** Kacheln gesperrt, Schnellreise zum Hauptplatz: 94 Anfragen in 12 s und 146 in 20 s bei nur etwa 5 Bildern je Sekunde, bis zu 27 je Kachel. Auf einem echten Handy mit 60 Bildern wären es entsprechend mehr. Kommt das Netz zurück, steht in Chrome nach 9 s alles da.
- **Auswirkung:** Betrifft den ersten Besuch unterwegs (Zug, Funkloch) und den privaten Link ohne App. Dazu unnötiger Akku- und Datenverbrauch.
- **Vorschlag:** Nach einem Fehlversuch mit wachsender Pause neu versuchen (1, 2, 4 … höchstens 15 s) und die vorhandene kurze Meldung nutzen: „Keine Verbindung, Stadt lädt weiter, sobald das Netz da ist.“ (drei Sprachen).
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 5. Hinterbeine der Katze springen beim Hinsetzen und Schleichen seitlich heraus

*Bild · Fehler*

- **Was:** Setzt sich die Katze hin, spreizt sie knapp eine halbe Sekunde lang die Hinterbeine wie ein Frosch, dann schnappen sie ruckartig in die richtige Haltung. Beim Schleichen stehen die Hinterknie bei jedem Schritt wie kleine Flügel seitlich ab.
- **Wo:** `src/cat/rig.ts:199`, Regel „Knie tritt nicht über den Rücken“ in der Beinberechnung. Im Spiel überall und auf allen Grafikstufen, genau aus der üblichen Kamera von hinten.
- **Beleg:** Gelenke Bild für Bild gemessen: Beim Hinsetzen springt das Knie zweimal um 99 und 98 mm in einem einzigen Bild, beim Schleichen bis 110 mm, beim Aufstehen 124 mm. Ein ruhiger Übergang liegt bei 10 bis 20 mm. Beim Schleichen ist in 71 % der Bilder ein Knie mehr als 9 cm von der Mitte entfernt, sonst sind es 5 bis 6 cm. Gegenprobe: Regel nur im Test-Browser abgeschaltet, dann ist das Hinsetzen glatt und beim Schleichen steht in 0 % der Bilder ein Knie ab. `pruef-gang` merkt es nicht, weil es nur Becken, Brust und Kopf misst.
- **Auswirkung:** Trifft die Hauptfigur in zwei der häufigsten Bewegungen. Wer die Katze ansieht, sieht es jedes Mal.
- **Vorschlag:** Die Regel gleitend statt schlagartig wirken lassen (Schwellen weich überblenden, größte Seitenneigung von rund 70° auf etwa 25° senken) und beim Sitzen ganz ausblenden. In `pruef-gang` die Knie mitmessen. Bei der Gelegenheit ansehen: Am Beginn von Kratzen, High Five, Klatschen, Wälzen, Rolle und Rückenlage springt der Ellbogen einmal um 9 bis 14 cm.
- **Aufwand:** klein · **Risiko:** gering bis mittel (danach Sitzen, Schleichen, Hang, Treppe und Landen ansehen) · **Ohne Rückfrage:** ja

### 6. Einführung: Hinweis verdeckt genau den Knopf, den man drücken soll

*Bedienung · Fehler*

- **Was:** Im letzten Schritt steht „Bleib neben einer Katze stehen und tippe auf den grünen Knopf“. Auf kleineren Handys im Querformat liegt der Hinweis über diesem Knopf.
- **Wo:** `#tip` in `src/style.css` (430 px breit, mittig oben, Ebene über den Tasten) gegen `#ui #bAct`. Schritt 5 der Einführung in `src/ui/intro.ts`.
- **Beleg:** Bild und Messung: Der Knopf ist verdeckt zu 100 % bei 640 × 360, 97 % am iPhone SE, 83 % bei 720 × 360, 63 % am iPhone 14 in Safari mit Leiste (750 × 340), 43 % am Galaxy S24, 30 % bei 800 × 360. Am Pixel 10 Pro ist alles frei, darum fällt es dort nicht auf.
- **Auswirkung:** Ein neuer Spieler sucht einen Knopf, den er nicht sieht, und tippt auf „Los geht’s“. Das Begrüßen der Katzen, mit dem alle Geschichten beginnen, lernt er so nicht.
- **Vorschlag:** Bei niedrigen Displays den Hinweis nach links rücken und schmäler machen, sodass rechts 222 px frei bleiben. Das gilt auch für Geschichten und Tafeln, dort ist es weniger schlimm, weil man nur liest. Den Fall in `oberflaeche` prüfen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 7. Unnötige Rechenarbeit in jedem Bild, mit einer Zeile behoben

*Tempo · Verbesserung*

- **Was:** three.js sucht in jedem Bild 19 bis 25 Mal das passende Shader-Programm und baut dafür jedes Mal den kompletten Shadertext der Stadt als Suchschlüssel zusammen (24.000 Zeichen, zusammen rund 400.000 je Bild).
- **Wo:** `src/world/textures.ts:142` (Weltmaterial ohne eigenen `customProgramCacheKey`). Ausgelöst, weil dasselbe Material abwechselnd für einzelne Netze und für Instanzen gezeichnet wird. Gilt überall im Spiel und auch in der veröffentlichten Fassung (dort nachgezählt).
- **Beleg:** Gegenprobe mit kurzem Schlüssel, nur im Test eingesetzt, auf einem vierfach gebremsten Rechenkern (etwa ein einfaches Handy): Rechenzeit je Bild auf „Niedrig“ 16,7 → 13,1 ms (−22 %), auf „Hoch“ 20,8 → 17,5 ms (−16 %). Neu angelegter Speicher je Bild 2,1 → 1,5 MB, das sind bei 60 Bildern rund 40 MB weniger je Sekunde. Bei 16,7 ms liegt genau die Grenze für 60 Bilder.
- **Auswirkung:** Auf schwachen Handys bremst oft der Rechenkern und nicht die Grafik. Mehr Bilder, weniger Wärme, seltener kleine Hänger durch die Speicherbereinigung.
- **Vorschlag:** Dem Weltmaterial (und Laub, Fell, Ferngelände) je einen kurzen, eindeutigen `customProgramCacheKey` geben. Als zweiter Schritt die größten Speicherverbraucher entschärfen: `Math.hypot` in Verkehr, Menschen und Kollision durch eine einfache Wurzel ersetzen (rund 200 KB je Bild), Zwischenlisten in `traffic.ts` wiederverwenden (rund 190 bis 250 KB je Bild).
- **Aufwand:** klein · **Risiko:** gering (Schlüssel müssen je Materialart verschieden sein, sonst greift der falsche Shader) · **Ohne Rückfrage:** ja

### 8. Geschichtentext schließt nach 14 Sekunden und kommt nie wieder

*Spielfehler · Verbesserung*

- **Was:** Was die Katzen erzählen, steht 14 s im Bild und verschwindet dann von selbst. Danach gibt es keine Möglichkeit, es noch einmal zu lesen, nur das kurze Ziel bleibt.
- **Wo:** `src/game/story.ts:64` (`talk = 14`) und `:130`.
- **Beleg:** Im Spiel gemessen: Text mit 22 Wörtern stand 14,1 s. Danach bietet dieselbe Stelle keine Taste mehr an, die Seite „Geschichte“ zeigt nur das Ziel. Der längste Stationstext hat 27 Wörter, für ihn bräuchte man rund 116 Wörter je Minute.
- **Auswirkung:** Leseanfänger und Kinder verpassen den Zusammenhang der Geschichte.
- **Vorschlag:** Text stehen lassen, bis man ihn schließt oder weiter als 14 m weggeht (diese Regel gibt es schon). Zusätzlich auf der Seite „Geschichte“ statt nur des Ziels auch den letzten Text zeigen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 9. Neue Fassung und schwaches Netz: Die installierte App startet nicht

*Code · Fehler*

- **Was:** Gibt es auf der Seite eine neue Fassung und das Netz ist schwach, holt die App zuerst die neue Startseite und wartet dann auf das neue Programm. Die vollständige alte Fassung liegt am Handy, wird aber nicht benutzt. Ganz ohne Netz startet die App dagegen normal.
- **Wo:** `src/sw.js:20–22`: Die Startseite kommt immer zuerst aus dem Netz. Dass ihr Programm noch nicht gespeichert ist, prüft niemand.
- **Beleg:** Mit zwei gebauten Fassungen nachgestellt. Kommt nur die Startseite durch: nach 25 s noch immer „Stadt wird aufgebaut …“, keine Meldung. Bei 40 kB/s: Start nach 22,7 s. Ganz ohne Netz: 2,8 bis 3,0 s. Gegenprobe mit dem Vorschlag unten: 3,2 und 7,2 s, die alte Fassung startet, ohne Netz weiterhin in Ordnung.
- **Auswirkung:** Trifft nach jeder Veröffentlichung alle, die im Zug oder im Funkloch starten, also genau den Fall, für den es die App gibt. Allein am 26. 12. gab es mindestens sechs Veröffentlichungen.
- **Vorschlag:** Die neue Startseite erst ausliefern, wenn auch ihr Programm da ist. Dauert das länger als 4 s, die gespeicherte Fassung starten und die neue im Hintergrund fertig laden.
- **Aufwand:** mittel · **Risiko:** mittel (ein Fehler an dieser Stelle trifft jede installierte App), daher den Fall zuerst in `scripts/offline.mjs` aufnehmen · **Ohne Rückfrage:** ja

### 10. Sehr langsame Geräte: Automatik schaltet nie herunter

*Tempo · Fehler*

- **Was:** Schafft ein Gerät auf der Startstufe weniger als vier Bilder je Sekunde, misst die Automatik gar nicht. Das Spiel bleibt für immer auf der zu schweren Stufe.
- **Wo:** `src/pace.ts`, `add()`: Bilder über 250 ms werden als Störung verworfen und die Messung beginnt von vorne. Dazu `src/device.ts`: Nennt der Browser den Arbeitsspeicher nicht (zum Beispiel Firefox), beginnt auch ein schwaches Handy auf „Hoch“.
- **Beleg:** Rechnung mit der echten Klasse: Gerät mit 300 ms auf „Hoch“ und 60 ms auf „Niedrig“ steht nach 10 Minuten noch auf „Hoch“ (3,3 statt möglicher 16 Bilder je Sekunde). Im echten Spiel nachgestellt: 70 Sekunden mit rund 2 Sekunden je Bild, Stufe unverändert. `pruef-automatik` kennt diesen Fall nicht.
- **Auswirkung:** Gerade wer ein schwaches Handy hat, sieht eine Diashow und gibt auf, obwohl „Niedrig“ laufen würde.
- **Vorschlag:** Lange Bilder nur verwerfen, wenn sie einzeln auftreten. Kommen vier hintereinander, sofort zwei Stufen hinunter. Ohne Speicherangabe am Handy auf „Mittel“ beginnen. Den Fall in `pruef-automatik` aufnehmen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 11. Zurück-Taste verlässt sofort das ganze Spiel

*Bedienung · Verbesserung*

- **Was:** Wer am Android-Handy im Sammelbuch, in den Einstellungen oder im Fotomodus „Zurück“ drückt oder vom Rand wischt, landet nicht im Menü, sondern ist aus dem Spiel draußen.
- **Wo:** Überall. Im Code gibt es keine Behandlung (`popstate`, `pushState` kommen nicht vor), die Seiten wechseln nur über `data-page` in `src/main.ts`.
- **Beleg:** Im Browser nachgestellt: Sammelbuch offen, „Zurück“ → vorige Internetseite. Der Standort bleibt gespeichert, das Spiel muss aber neu geladen werden (siehe Startzeit).
- **Auswirkung:** „Zurück“ ist am Android-Handy die gewohnte Bewegung, gerade in Untermenüs. Kinder fallen so ständig aus dem Spiel.
- **Vorschlag:** Beim Öffnen einer Menüseite oder des Fotomodus einen Schritt im Verlauf anlegen; „Zurück“ schließt dann die Seite, im Spiel öffnet es das Menü, im Menü verlässt es wie bisher das Spiel. Im privaten Link (Rahmen) abschalten.
- **Aufwand:** klein bis mittel · **Risiko:** gering bis mittel (am Pixel als App und im Browser ausprobieren) · **Ohne Rückfrage:** ja

### 12. Erstes Betreten von Nr. 24 und Kaffeehaus: 43 neue Shader hinter schwarzem Bild

*Tempo · Verbesserung*

- **Was:** Beim ersten Hineingehen fotografiert das Spiel die Stadt für den Blick aus den Fenstern. Dafür werden fast alle Shader ein zweites Mal übersetzt, obwohl sich am Bild nichts ändert.
- **Wo:** `peek()` in `src/world/doors.ts`: Es zeichnet in einen eigenen Bildspeicher. three.js rechnet dort Farbraum und Tonwerte anders und braucht für jedes Material eine zweite Fassung. Haustür Prešernova 24, Kaffeehaus am Hauptplatz.
- **Beleg:** Gezählt: Haus 43 neue Shader (2,6 Mio. Zeichen Text), Kaffeehaus 33, auf „Niedrig“ 37. Beim zweiten Mal nur 2. Vorhang im Test 7,6 s, beim zweiten Mal 2,7 s. Gegenprobe mit gleicher Farbeinstellung wie am Bildschirm: nur noch 3 neue Shader.
- **Auswirkung:** Das Bild bleibt beim ersten Mal spürbar länger schwarz. Wie lange am Handy, ist eine Vermutung: Shader sind dort meist der langsamste Teil.
- **Vorschlag:** Die Aufnahmen mit denselben Farbeinstellungen wie am Bildschirm machen (der ist gerade ohnehin schwarz) und als Textur übernehmen. Oder die zweite Fassung im Hintergrund vorbereiten, wenn die Katze näher als 32 m kommt; dort wird schon jetzt vorgeladen.
- **Aufwand:** klein bis mittel · **Risiko:** gering bis mittel (Helligkeit der Fensterbilder danach vergleichen) · **Ohne Rückfrage:** ja

### 13. Zwei offene Fenster: Das ältere löscht den neueren Spielstand

*Spielfehler · Fehler*

- **Was:** Ist das Spiel zweimal offen, etwa in einem alten Browser-Tab und als App, kennt jedes Fenster nur seinen eigenen Stand. Spielt man im älteren weiter, überschreiben schon die nächsten Punkte alles, was im neueren dazugekommen ist.
- **Wo:** `keep()` in `src/game/quests.ts:28` und `src/game/progress.ts:17`, ebenso `src/game/story.ts:53` und `src/ui/boards.ts:14`: Gespeichert wird immer der ganze Stand aus dem Gedächtnis des Fensters. Ob inzwischen ein anderes Fenster gespeichert hat, prüft niemand.
- **Beleg:** Zwei Fenster geöffnet. Im einen 250 Punkte, drei Pfoten und ein Fisch, alles gespeichert. Danach im anderen, schon länger offenen Fenster 5 Punkte und eine Pfote: Gespeichert sind nur noch 5 Punkte, eine Pfote und kein Fisch. Laut [web.dev](https://web.dev/articles/webapks) benutzen Chrome und die installierte App am Android-Handy denselben Speicher. Am iPhone sind sie getrennt ([WebKit](https://bugs.webkit.org/show_bug.cgi?id=181849)).
- **Auswirkung:** Selten, dann aber schlimm: Punkte, Pfoten, Halsbänder und Geschichten sind endgültig weg.
- **Vorschlag:** Wird ein Fenster wieder sichtbar, den gespeicherten Stand neu lesen, dazu das Browser-Ereignis `storage` nutzen. Beim Speichern mit einer Zeitangabe prüfen, ob ein neuerer Stand da ist.
- **Aufwand:** klein · **Risiko:** gering (danach `speicher.mjs` laufen lassen und den Fall dort aufnehmen) · **Ohne Rückfrage:** ja

### 14. Auf „Niedrig“ haben geparkte Autos hinten ein Loch

*Bild · Fehler*

- **Was:** Von hinten aus Katzenhöhe sieht man zwischen Heckblech und Stoßfänger durch das ganze Auto auf die Häuser dahinter.
- **Wo:** `src/world/cars.ts:27–30` (`build`): Die ebene Heckplatte schließt nicht an den gerundeten ersten Karosserieabschnitt an. Im Spiel jedes geparkte Auto auf „Niedrig“; auf „Hoch“ und „Sehr hoch“ ist das feine Modell in der Nähe geschlossen.
- **Beleg:** Zu sehen an der Kreuzung Prešernova und an vier weiteren Autos. Strahlentest von hinten in 60 cm Höhe: 4 von 17 Strahlen gehen ganz durch das Auto, 4 weitere treffen erst weit innen. Von vorne geht keiner durch. Geprüft an zwei der drei Automodelle.
- **Auswirkung:** Auf schwachen Handys an jeder Straße sichtbar, wirkt kaputt.
- **Vorschlag:** Heckplatte mit denselben Eckpunkten wie der erste Querschnitt schließen. Kostet keine Rechenzeit.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 15. Auf den Drau-Brücken glaubt das Spiel an sechs Stellen, unter den Pfoten sei Wasser

*Spielfehler · Fehler*

- **Was:** Auf den Brücken über die Drau gehen sechs Dinge schief: 1. Das Kätzchen, das am Schluss der ersten Geschichte mitläuft, bleibt am Ufer stehen, wird dann unter die Brücke ins Flussbett versetzt und ist erst am anderen Ufer wieder da. 2. Jeder Schritt patscht wie in einer Pfütze, auch bei Sonne. 3. Beim Moonwalk läuft die Katze vorwärts statt rückwärts, Buckelhopser und Rolle bleiben auf der Stelle. 4. Ein Ball fällt durch die Brücke in den Fluss. 5. Im Schnee entstehen keine Pfotenabdrücke. 6. Der Laserpunkt steht still.
- **Wo:** Gemeinsame Ursache: `shore()` und `ground()` in `src/collision.ts:48` und `:51` melden Wasser und Flussgrund, ohne die Brücke darüber zu beachten. Betroffen sind `src/life/kitten.ts:21` und `34`, `src/game/story.ts:137`, `src/audio.ts:129`, `shift()` in `src/cat/cat.ts:41`, `src/life/toys.ts:82` und `102` sowie `src/world/weather.ts:42`. Dieselbe Abfrage steht auch in `cat.ts:123` (Befreien) und `:161` (Sprungziel), dort ist im Test nichts aufgefallen.
- **Beleg:** Zwei Brücken (305 und 255 m) ganz überquert: Das Kätzchen ist 83 und 79 % der Zeit mehr als 6 m weg, bis zu 60 m, und wird je fünfmal versetzt. Gegenprobe mit vier geänderten Zeilen: nie mehr als 2 m weg, keine Versetzung. Schrittklang auf sechs Brückenabschnitten: 1080 von 1080 Bildern „nass“, nach der Änderung 1080 von 1080 „Stein“. Moonwalk an zwei freien Plätzen an Land 3,97 m rückwärts, auf zwei Brücken 3,07 m vorwärts; Buckelhopser 0,58 gegen 0 m, Rolle 0,54 gegen 0 m zur Seite. Auf einer Brücke gemessen: Ball nach 4 s 14 m unter der Katze; Pfotenabdrücke bei 4 s Gehen im Schnee 0 statt 37 an Land; Weg des Laserpunkts in 8 s 0 m statt 8,8 m.
- **Auswirkung:** Der Schrittklang fällt mit Ton sofort auf, gerade beim Balancieren auf der Alten Brücke. Wer mit dem Kätzchen über die Drau geht, verliert es aus den Augen. Der normale Heimweg der Geschichte braucht keine Brücke.
- **Vorschlag:** Eine gemeinsame Abfrage „Ist hier in dieser Höhe Wasser?“ in `src/collision.ts`, die die Brückenplatte (`deck`) kennt, und sie an den genannten Stellen verwenden.
- **Aufwand:** klein · **Risiko:** gering (danach `pruef-geschichte.js`, `pruef-tricks.js` und `wasser.mjs` laufen lassen) · **Ohne Rückfrage:** ja

### 16. Kurze Meldungen überschreiben einander

*Spielfehler · Fehler*

- **Was:** Es gibt nur eine Meldungszeile. Kommen zwei Meldungen zugleich, sieht man nur die zweite.
- **Wo:** `src/game/quests.ts:30–31` (`note`, `got`), `src/game/progress.ts:19` (`add`), `src/game/nooks.ts` (`find`).
- **Beleg:** Beim Wettlauf mit einer Stadtkatze stand am Ende nur „New title: Backyard Cat“. Ob man gewonnen oder verloren hat, erfuhr man nicht, weil der neue Titel die Ergebniszeile ersetzt hat. Dasselbe passiert beim letzten Fundstück und beim Erreichen eines Aufgabenziels (zwei `note`-Aufrufe direkt nacheinander).
- **Auswirkung:** Gerade bei schönen Momenten (neuer Titel, Aufgabe geschafft) fehlt die Hälfte.
- **Vorschlag:** Meldungen nacheinander zeigen: kleine Warteschlange, höchstens drei, je rund 2 s.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 17. Hügel hinter der Drau leuchten nachts mit hellen Flecken

*Bild · Fehler*

- **Was:** Von Lent und den Brücken aus ist der Hügelzug (Pohorje) nachts deutlich heller als der Himmel und voller blasser Flecken, am Abend steht er cremeweiß vor dem roten Himmel.
- **Wo:** `src/world/sky.ts:34` (`buildHills`): Der Wiesenton wird als feste Farbe eingemischt, ohne die Tageshelligkeit, die `weather.ts` für die Hügel setzt (nachts 0,13).
- **Beleg:** Gemessen nachts: Himmel 5/20/54, Hügel 48/55/62, Flecken 74/80/79. Abends: Himmel 196/156/145, Hügel 202/190/165. Gegenprobe im Test-Browser: Wiesenton mit der Tageshelligkeit malgenommen, dann sind die Flecken weg.
- **Auswirkung:** Stört das sonst sehr schöne Nacht- und Abendbild an der Drau, auf allen Stufen.
- **Vorschlag:** Wiesenton mit der Materialfarbe malnehmen (ein Wort im Shader) und den Dunst der Hügel nachts und abends an die Himmelsfarbe hinter ihnen angleichen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 18. Winter wirkt nicht wie Winter: grünes Schilf, grüner Teich, cremeweißes Laub, Schmetterlinge

*Bild · Verbesserung*

- **Was:** Ohne Schnee ist im Winter das Schilf sommerlich hellgrün, die Bäume tragen noch viel cremefarbenes Laub, das wie Blüte aussieht. Dazu fliegen bis zu neun Schmetterlinge über die Wiese, und nachts leuchten Glühwürmchen. Mit Schnee stehen die Schilfhalme als rein weiße Papierstreifen da und der Teich bleibt grasgrün.
- **Wo:** Schilf: `src/world/park.ts:69` (keine Jahreszeitenfarbe, volle Schneedecke auch auf senkrechten Halmen). Wasser: `src/world/water.ts:45–46` (feste grüne Uferspiegelung und Wasserfarbe). Laub: `YEAR` und Ausdünnung in `src/world/trees.ts:44` und `:67`. Schmetterlinge und Glühwürmchen: `src/life/toys.ts:105` und `107` fragen nur nach Nacht, Regen und Schneedecke, nicht nach der Jahreszeit. Im Spiel vor allem Drei Teiche und Stadtpark.
- **Beleg:** Bilder Drei Teiche und Stadtpark im Winter mit und ohne Schnee, auf drei Stufen. Gezählt: an einem sonnigen Wintertag 9 Schmetterlinge, gleich viele wie im Sommer; in einer trockenen Winternacht 144 Glühwürmchen in 10 s, im Sommer 139. Mit automatischem Wetter gilt das im Winter in 43 % der Spielzeit für die Schmetterlinge und in 19 % für die Glühwürmchen. Weil die Jahreszeit dem Datum folgt, sehen Spieler das von Dezember bis Februar, also gerade jetzt.
- **Auswirkung:** Die beiden schönsten Naturplätze wirken in dieser Zeit am unechtesten.
- **Vorschlag:** Schilf im Winter strohfarben und nur an den Spitzen verschneit, Wasser im Winter dunkelgrau und mit heller Uferspiegelung bei Schnee, Laub im Winter noch weiter ausdünnen und bräunlicher. Schmetterlinge nur im Frühling und Sommer, Glühwürmchen nur im Sommer; die beiden Entdeckungen bleiben erreichbar, weil man die Jahreszeit in den Einstellungen wählen kann.
- **Aufwand:** klein bis mittel · **Risiko:** gering · **Ohne Rückfrage:** ja (Farbtöne kurz zeigen)

### 19. Hochformat auf kleineren Handys: grüne Taste verdeckt die Katze

*Bedienung · Verbesserung*

- **Was:** Sobald die Katze steht, erscheint die grüne Taste („Putzen“ usw.) genau vor ihr.
- **Wo:** `#ui #bAct` in `src/style.css` (206 px vom unteren Rand), überall im Hochformat.
- **Beleg:** Gemessen: 47 % der Katze verdeckt bei 360 × 640, 32 % am iPhone SE, 28 % am iPhone 14 in Safari, 18 % bei 360 × 740. Am Pixel 10 Pro 0 %.
- **Auswirkung:** Putzen, Wälzen und Begrüßen sieht man kaum, obwohl genau das die netten Momente sind.
- **Vorschlag:** Bei Höhen unter 760 px im Hochformat die Taste an den rechten Rand über „Miau“ setzen und den Stern nach links rücken.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 20. Blattbüschel schweben frei neben den Bäumen

*Bild · Fehler*

- **Was:** An vielen Bäumen hängen einzelne Blattbüschel ohne Ast in der Luft, vom Himmel dahinter klar abgesetzt.
- **Wo:** `src/world/trees.ts:88–101` (`canopy`): Die Streuung um die Zweigenden und die absichtlichen Lücken lassen Karten übrig, die an nichts mehr hängen. Bei der Linde kommen 46 gerechnete Hüllpunkte dazu, unter denen gar kein Zweig liegt.
- **Beleg:** Modelle ausgezählt (mehr als 15 cm Abstand zu jedem Ast und zu jeder anderen Karte): Linde 15 Gruppen, Birke 4, Kirsche 3, Ahorn 1; bei der Birke auch in der mittleren und fernen Stufe 2 bis 3. Zu sehen zum Beispiel an der Birke neben der Pestsäule und an den Bäumen auf der Piramida.
- **Auswirkung:** Fällt gegen den Himmel auf und wirkt unsauber. Betrifft einen Großteil der 5826 Bäume.
- **Vorschlag:** Beim Bauen des Modells Karten weglassen oder zum nächsten Zweig rücken, die weder Ast noch Nachbarkarte berühren. Geschieht einmal beim Laden, spart sogar Dreiecke.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 21. Weiße Schrift auf den Tasten bei Schnee und Sonne schwach lesbar

*Bedienung · Verbesserung*

- **Was:** Die Tasten sind zu 58 % durchsichtig, die Schrift ist mit 12 px klein. Vor Schnee und hellen Mauern verschwimmt sie.
- **Wo:** `#ui button` in `src/style.css` (Hintergrund `rgba(45,38,30,.42)`).
- **Beleg:** Im fertigen Bild gemessen: „Kamera“, „Schleichen“ und „Springen“ bei Schnee 3,8 bis 4,3 zu 1, Menütaste in der Sonne 3,4 bis 3,7 zu 1, stellenweise 2,9. Üblich sind mindestens 4,5 zu 1. Gegenprobe mit Deckkraft 0,62: überall mindestens 4,9 zu 1.
- **Auswirkung:** Draußen in der Sonne und für ältere Augen mühsam.
- **Vorschlag:** Deckkraft von 0,42 auf 0,6 erhöhen oder der Schrift einen weichen dunklen Schatten geben.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, Geschmackssache (Tasten fallen etwas mehr auf)

### 22. Geht im laufenden Spiel etwas schief, bleibt es stumm

*Code · Fehler*

- **Was:** Beim Start gibt es eine Fehlermeldung, später nicht mehr. Drei Fälle: (1) Haustür ohne Netz: Das Bild wird immer wieder schwarz, die Katze bleibt draußen. (2) Eine misslungene Schnellreise sperrt das Menü: „Stadt wird aufgebaut …“ ohne Knöpfe, bis man neu lädt. (3) Ein dauernder Fehler friert das Bild ein.
- **Wo:** (1) `enter()` in `src/main.ts:67`, Haustür von Nr. 24. (2) `travel()` in `src/main.ts:91`: `busy` wird nur im Erfolgsfall zurückgesetzt. (3) `frame()` in `src/main.ts`.
- **Beleg:** (1) Raumdateien gesperrt und zur offenen Tür gelaufen: siebenmal schwarz in 9 s, dazu die Einladung „Die Haustür von Nr. 24 steht offen – schau hinein!“. (2) Einmaligen Fehler eingebaut: Auch der zweite Versuch bleibt hängen. (3) Dauernden Fehler eingebaut: 43 Versuche, 0 neue Bilder, kein Hinweis. (2) und (3) kamen im normalen Spiel nie von selbst vor.
- **Auswirkung:** Fall 1 betrifft den ersten Besuch unterwegs, bevor alles gespeichert ist (wie Punkt 4). Fälle 2 und 3 sind selten, der Spieler weiß dann aber nicht, dass Neuladen hilft.
- **Vorschlag:** Vorhandene Texte nutzen: an der Tür eine kurze Meldung und 10 s Pause, `travel()` mit `try … finally` absichern, nach etwa 60 Fehlern in Folge den Fehlertext mit dem Knopf „Neu laden“ zeigen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 23. Am iPhone kann der Spielstand nach sieben Tagen Pause weg sein

*Code · Verbesserung*

- **Was:** Safari löscht laut WebKit und MDN alle selbst gespeicherten Daten einer Seite, wenn man sie sieben Tage lang nicht antippt (gezählt werden Tage, an denen Safari benutzt wird). Die App am Startbildschirm zählt eigens und ist praktisch nicht betroffen. Das Spiel bittet den Browser nie, die Daten zu behalten, und sagt es dem Spieler auch nicht.
- **Wo:** Im ganzen Code kein Aufruf von `navigator.storage.persist()`. Hinweise zur App: `appIos`, `appHow` in `src/i18n.ts`.
- **Beleg:** Suche im Code: 0 Treffer. Quellen: [WebKit](https://webkit.org/?p=14403), [MDN](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). Am echten iPhone nicht nachgestellt.
- **Auswirkung:** Nach dem Urlaub wären Pfoten, Halsbänder und Geschichten weg. Auf Android und am Computer nur bei vollem Speicher möglich.
- **Vorschlag:** Nach der ersten gefundenen Pfote einmal `navigator.storage.persist()` aufrufen (Chrome und Safari entscheiden ohne Rückfrage). Im vorhandenen App-Hinweis ergänzen: „So bleibt dein Spielstand am sichersten erhalten.“
- **Aufwand:** klein · **Risiko:** gering (Firefox fragt den Spieler) · **Ohne Rückfrage:** ja

### 24. Es regnet unter Dächern und Brücken

*Bild · Fehler*

- **Was:** Im Portal der Schule und unter den Brücken fallen Regentropfen durch das Dach, am Boden stehen Pfützen und die Katze wird gleich schnell nass wie im Freien.
- **Wo:** `src/world/weather.ts` (Regen im Vertexshader rund um die Kamera, Nässe der Katze in `src/cat/cat.ts:131`).
- **Beleg:** Schulportal, Dach 3,5 m über der Katze: Regenstreifen im Bild, Nässe nach 24 Sekunden 0,50, im Freien ebenso 0,50. Unter der Alten Brücke, 18 m Abstand, derselbe Wert.
- **Auswirkung:** Klein, aber eine Katze sucht bei Regen genau solche Plätze, und nichts ändert sich.
- **Vorschlag:** Einmal je halbe Sekunde prüfen, ob über der Katze etwas ist (`col.above` gibt es schon). Dann Regen nahe der Kamera ausblenden, Nässe nicht steigen lassen und das Fell trocknen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 25. Vor dem Veröffentlichen prüft nichts, ob das Spiel startet

*Code · Verbesserung*

- **Was:** Beim Veröffentlichen läuft nur die Typprüfung mit dem Bau. Ein Fehler, der erst im Browser auftritt, geht sofort an alle, und die installierten Apps speichern ihn.
- **Wo:** `.github/workflows/pages.yml`: `npm ci`, `npm run build`, dann hochladen.
- **Beleg:** Datei gelesen. Von den 74 Dateien in `scripts/` beenden sich nur `offline.mjs`, `pruef-wege.mjs` und `pruef-automatik.mjs` bei einem gefundenen Fehler mit einem Fehlercode, der einen automatischen Ablauf anhalten würde.
- **Auswirkung:** Bisher gut gegangen. Im schlimmsten Fall sehen alle Spieler einen schwarzen Bildschirm, bis jemand es merkt.
- **Vorschlag:** Nach dem Bau das fertige Spiel eine Minute im Browser starten: keine Fehlermeldung, Bild nicht schwarz, Katze läuft und springt an zwei Orten, `offline.mjs haupt`. Bei Misserfolg nicht veröffentlichen.
- **Aufwand:** mittel · **Risiko:** gering (kann eine gute Veröffentlichung einmal zu Unrecht aufhalten) · **Ohne Rückfrage:** ja

### 26. Infotafel Gerichtsturm: Der heutige Turm ist nicht der von 1310

*Texte · Fehler*

- **Was:** Auf der Tafel steht: „Der runde Turm stammt aus dem frühen 14. Jahrhundert, als Baujahr gilt 1310.“ Laut den Quellen stand 1310 ein Vorgänger an dieser Stelle.
- **Wo:** Text `x_sod` in `src/i18n.ts` (alle drei Sprachen), Tafel am Sodni stolp in Lent, Sammelbuch.
- **Beleg:** Drei Suchen, Auszüge aus Wikipedia und culture.si: ein gedrungener, eher eckiger Turm von 1310, völliger Neubau 1540, im 19. Jahrhundert aufgestockt, heutiges Aussehen von 1830, nach dem Teilbrand von 1937 in den 1950er-Jahren wiederhergestellt. Einzelne Jahreszahlen schwanken je Quelle, dass der heutige Turm nicht der von 1310 ist, sagen aber alle ausführlichen (siehe „Quellen zu den Tafeln“).
- **Auswirkung:** Falsche Angabe auf einer Tafel, die ausdrücklich nur Geprüftes nennen soll.
- **Vorschlag:** „Um 1310 stand hier ein erster Turm der Stadtmauer. 1540 wurde er neu gebaut, sein heutiges Aussehen stammt aus dem 19. Jahrhundert.“ Dazu Englisch und Slowenisch.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 27. Schwimmende Katze: Beine unter Wasser wie ein blassblauer Geist

*Bild · Verbesserung*

- **Was:** Unter der Wasserlinie sieht man den Körper als hellblaue, durchsichtige Glasfigur statt dunkel und verschwommen.
- **Wo:** `src/world/water.ts:46` (Durchsicht `T` und Wasserfarbe), sichtbar in Drau und Teichen auf allen Stufen, am stärksten mit der Kamera dicht hinter der Katze.
- **Beleg:** Sechs Bilder in Drau und Teich, besonders deutlich von schräg oben unter der Alten Brücke.
- **Auswirkung:** Schwimmen gehört zu den Aufgaben (Fische fangen), man sieht es also oft und lang.
- **Vorschlag:** Körper unter Wasser mit der Tiefe in die Wasserfarbe abdunkeln, ab etwa 15 cm Tiefe kaum noch sichtbar.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 28. Start auf schwachen Handys: lange Rechenzeit ohne sichtbaren Fortschritt

*Tempo · Verbesserung*

- **Was:** Beim Öffnen wird jedes Mal alles neu gerechnet, was immer gleich ist: Katzenkörper, Oberflächen, Blätter. In dieser Zeit steht nur „Stadt wird aufgebaut …“ da.
- **Wo:** `src/main.ts:51` ff., `src/cat/model.ts` (`buildCatGeometry`), `src/world/textures.ts` (`buildTextures`), `src/world/trees.ts` (`sprayTexture`).
- **Beleg:** Startknopf nach 3,5 s, mit vierfach gebremstem Rechenkern nach 13,2 s. Größte Posten: Oberflächen 20 %, Katze 17 %, Blätter und Bäume 5 %. Mit dem Netz hat es nichts zu tun: Bis zum Startknopf wird nur 1 MB geladen.
- **Auswirkung:** Auf einem einfachen Handy über zehn Sekunden Warten ohne Lebenszeichen.
- **Vorschlag:** Fertig gerechnete Katze und Oberflächen nach dem ersten Start im Gerät ablegen und wiederverwenden (mit Kennung der Version). Dazu den vorhandenen Text mit einer Prozentzahl versehen.
- **Aufwand:** mittel · **Risiko:** mittel (Ablage muss bei jeder neuen Version verfallen) · **Ohne Rückfrage:** ja

### 29. „Hinausschauen“ passt nicht auf die Taste

*Bedienung · Fehler*

- **Was:** Das Wort ist breiter als die runde Taste und steht rechts darüber hinaus.
- **Wo:** Fensterbank in der Wohnung Nr. 24, Text `hWatch` in `src/i18n.ts`, nur Deutsch.
- **Beleg:** Bild und Messung: Schrift 90 px, Taste 76 px. `texte` übersieht es, weil die Taste dort leer geprüft wird. Alle anderen 13 Beschriftungen passen in allen drei Sprachen.
- **Auswirkung:** Sieht nach Fehler aus.
- **Vorschlag:** „Aus dem Fenster schauen“ auf drei Zeilen oder kurz „Schauen“. Die Prüfung mit allen echten Beschriftungen füttern.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 30. Höhendaten: Der vorgeschriebene Hinweis fehlt

*Recht · Fehler*

- **Was:** Im Spiel steht nur „Höhendaten: Copernicus DEM (ESA)“. Für bearbeitete Daten schreibt die Lizenz einen genauen Satz vor. Außerdem wurden die Werte über Open-Meteo abgefragt, das ebenfalls genannt werden will.
- **Wo:** Menü und Seite „Info“, Text `dem` in `src/i18n.ts:126`. Herkunft laut `scripts/relief.mjs:1`: Copernicus DEM GLO-90 über Open-Meteo.
- **Beleg:** Vorgabe laut [Copernicus Data Space](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM): „produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved“. [Open-Meteo](https://open-meteo.com/en/docs/elevation-api) verlangt die Nennung von Copernicus und Open-Meteo. Suche im Projekt: „Open-Meteo“ steht nur im Kartenskript, DLR und Airbus nirgends.
- **Auswirkung:** Für Spieler keine. Es ist die einzige Quelle, bei der die Nennung nicht der Vorgabe entspricht.
- **Vorschlag:** Die kurze Zeile im Menü lassen und auf der Seite „Info“ den vorgeschriebenen Satz samt „Abfrage über Open-Meteo.com“ ergänzen. Die Lizenz verlangt zusätzlich einen Satz, dass die Copernicus-Stellen nicht haften (gelesen bei der 30-m-Fassung, für 90 m vor dem Eintragen vergleichen).
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja, danach Markus zeigen (der Wortlaut der Info-Seite kommt von ihm)

### 31. Spiegelung in der Drau mit harten senkrechten Kanten

*Bild · Verbesserung*

- **Was:** Flussauf und flussab geschaut springt die Spiegelung schlagartig von dunkelgrünem Ufer auf hellen Himmel. Nahe der Katze entstehen große dunkelgrüne Flächen mit scharfem Rand. In Regenpfützen gibt es ähnliche senkrechte Streifen.
- **Wo:** `src/world/water.ts:43` und `:45`: Das gespiegelte Ufer wird bei 900 m Entfernung hart abgeschnitten (`step(tt, 899.)`) und nicht im Dunst aufgelöst.
- **Beleg:** Bilder von beiden Ufern und von der Brücke, bei Tag, Abend und Nacht, dazu die Stelle im Shader.
- **Auswirkung:** Der Blick entlang der Drau ist einer der schönsten, die Kante lenkt ab.
- **Vorschlag:** Gespiegeltes Ufer ab etwa 250 m in die Dunstfarbe überblenden, wie es das echte Ufer im Bild auch tut.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 32. Lizenztext von three.js fehlt im fertigen Spiel

*Recht · Fehler*

- **Was:** Die MIT-Lizenz verlangt, dass Urheberhinweis und Lizenztext in jeder Kopie dabei sind. Beim Bauen werden sie entfernt. Auf der Seite „Info“ steht nur „three.js (MIT-Lizenz)“.
- **Wo:** Gebautes Programm `dist/assets/index-….js`, Einstellung `build` in `vite.config.ts`.
- **Beleg:** Suche in den gebauten Dateien nach „Three.js Authors“, „@license“ und „Permission is hereby granted“: 0 Treffer, im Original steht der Hinweis in der ersten Zeile. Gegenprobe in einer Kopie: Mit `license: { fileName: 'lizenzen.md' }` legt Vite den vollständigen Text dazu, das Programm bleibt auf das Byte gleich.
- **Auswirkung:** Für Spieler keine, rechtlich sauber.
- **Vorschlag:** Diese Einstellung setzen und auf der Seite „Info“ hinter „three.js (MIT-Lizenz)“ auf die Datei verlinken.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 33. 18 Prüfskripte übersehen etwas oder melden Falsches

*Code · Verbesserung*

- **Was:** Mehrere Fehler aus diesem Bericht hätten die vorhandenen Skripte finden müssen. Der Springfehler (Punkt 1) stand sogar in der Ausgabe, nur ohne Bewertung.
- **Wo:** Tabelle „Prüfskripte mit Lücken“ weiter unten.
- **Beleg:** Jedes Skript wurde ausgeführt, die Lücken sind im Code nachgesehen. Beispiel `wechsel.js`: Schaltet man die weichen Übergänge ganz ab, meldet es am voreingestellten Ort trotzdem 0,00 ‰. Im Park zeigt es den Unterschied (größter Sprung 7,4 statt 2,1 ‰).
- **Auswirkung:** Für Spieler nur mittelbar: Fehler rutschen durch.
- **Vorschlag:** Lücken laut Tabelle schließen, Sollwerte eintragen und bei Abweichung einen Fehlercode liefern.
- **Aufwand:** mittel · **Risiko:** keines (nur Prüfskripte) · **Ohne Rückfrage:** ja

### 34. Wettlauf mit Stadtkatzen ist selten zu gewinnen

*Spielfehler · Geschmackssache*

- **Was:** Selbst mit voller Geschwindigkeit und auf der idealen Linie verliert man die meisten Läufe.
- **Wo:** `src/game/mini.ts:93` (`5.2 + Math.random() * 0.95` m/s für die andere Katze, die Spielerkatze schafft 6,2 m/s).
- **Beleg:** Automatischer Läufer auf der idealen Linie: 1 von 3 und 2 von 6 gewonnen, im vorhandenen Prüfskript 0 von 3. Kleine Stichprobe.
- **Auswirkung:** Für Kinder eher frustrierend. Es gibt aber auch bei einer Niederlage 10 Punkte.
- **Vorschlag:** Tempo der anderen Katze auf 4,8 bis 5,6 m/s senken, dann sollte ein guter Lauf meist reichen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** nein, Geschmackssache

### 35. Von der Piramida wirkt die Ebene heller als der Himmel, mit harter Kante

*Bild · Verbesserung*

- **Was:** Beim Blick vom Gipfel und vom Weinberg nach Osten und Süden ist das ferne Land weißlicher als der Himmel darüber und endet in einer geraden Linie.
- **Wo:** Dunst in `src/world/env.ts` und Ferngelände in `src/world/far.ts`.
- **Beleg:** Gemessen: Himmel über der Kante 191/206/213, Land darunter 214/222/225.
- **Auswirkung:** Der Aussichtspunkt ist eine eigene Aufgabe, gerade dort schaut man in die Ferne.
- **Vorschlag:** Dunstfarbe am Horizont genau auf die Himmelsfarbe derselben Blickrichtung setzen, auch bei Höhe über dem Tal.
- **Aufwand:** mittel · **Risiko:** mittel (wirkt auf jedes Bild, Vergleich aller Wetterlagen nötig) · **Ohne Rückfrage:** ja

### 36. Tafeln und Schluss der Geschichten schließen mit „Los geht’s“

*Texte · Verbesserung*

- **Was:** Der Knopf unter einer Infotafel heißt „Los geht’s“, ebenso unter dem letzten Text jeder Geschichte.
- **Wo:** `#sOk` in `index.html`, Text `gotIt` in `src/i18n.ts`; Englisch „Let’s go“, Slowenisch „Gremo“.
- **Beleg:** Bild der Tafel „Stolnica – Dom“ und Textliste. In der Einführung passt „Los geht’s“, bei einer Tafel erwartet man danach etwas, das nicht kommt.
- **Auswirkung:** Kleine Verwirrung, wirkt unfertig.
- **Vorschlag:** Eigener Text „Schließen“ (Close, Zapri) für Tafeln, Fundstücke und Schlusstexte.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 37. Mauerwerk von Wasserturm und Brückenpfeilern wiederholt sich sichtbar

*Bild · Verbesserung*

- **Was:** Am Wasserturm kehrt derselbe dunkle Haken auf jedem zweiten Stein wieder, an den Pfeilern der Alten Brücke sieht man ein gleichmäßiges Fleckenraster.
- **Wo:** Steinfoto (`sandstone_blocks_08`) in `src/world/photo.ts`, verwendet in `landmarks.ts` und `bridges.ts`.
- **Beleg:** Bilder am Wasserturm, von der Drau aus und auf der Alten Brücke, auf allen Stufen.
- **Auswirkung:** Große Flächen direkt am schönsten Weg der Stadt wirken wie Tapete.
- **Vorschlag:** Farbe und Helligkeit je Stein leicht verschieden rechnen, wie es die Putzwolken und Ziegelreihen schon tun, dazu die dunklen Haken im Foto abschwächen.
- **Aufwand:** klein bis mittel · **Risiko:** gering · **Ohne Rückfrage:** ja

### 38. Einführung: „Weiter = schneller“ steht direkt über dem Knopf „Weiter“

*Texte · Verbesserung*

- **Was:** Schritt 1 sagt: „Leg den linken Daumen auf den Bildschirm und schieb ihn. Weiter = schneller.“ Darunter ist ein großer Knopf „Weiter“.
- **Wo:** Text `i_walk` in `src/i18n.ts`, nur Deutsch (Englisch: „Further“ und „Next“).
- **Beleg:** Bild der Einführung auf zwei Displays.
- **Auswirkung:** Kinder können es so lesen, dass der Knopf „Weiter“ die Katze schneller macht, und überspringen damit das Üben.
- **Vorschlag:** „… und schieb ihn. Je weiter du schiebst, desto schneller läuft die Katze.“ Ebenso auf der Hilfeseite (`help1`): „weiter schieben“ statt „weiter ausschlagen“, das kennt kein Kind.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 39. Keine Obergrenze bei 60 Bildern je Sekunde

*Tempo · Geschmackssache*

- **Was:** Auf Displays mit 90 oder 120 Hz rechnet das Spiel so viele Bilder, wie das Gerät schafft.
- **Wo:** `frame` in `src/main.ts:130`; gebremst wird nur im Menü (15) und in Ruhe (30).
- **Beleg:** Im Code nachgelesen. Laut Projektnotiz liefen am Pixel auf „Hoch“ schon 60 bis 90 Bilder. Akku und Wärme lassen sich hier nicht messen.
- **Auswirkung:** Flüssiger, aber mehr Akku und Wärme. Bei Hitze drosselt das Handy und es wird langsamer als vorher.
- **Vorschlag:** Entweder so lassen oder bei 60 deckeln, sobald die Automatik ihre höchste Stufe erreicht hat. Am Pixel eine halbe Stunde mit beidem vergleichen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** nein, Geschmackssache

### 40. Kirchenglocken läuten ein Drittel des Tages, nachts fast ohne Pause

*Ton · Geschmackssache*

- **Was:** Eine Spielstunde dauert 60 s, nachts 33 s, geschlagen wird die volle Stundenzahl im Abstand von 2,1 s. Um Mitternacht sind das 25 s Läuten in 33 s.
- **Wo:** Aufruf von `ring()` in `src/audio.ts:147`.
- **Beleg:** Mit den Regeln des Spiels gerechnet: ganzer Tag 35 % der Zeit, 9 bis 12:30 Uhr 49 %, 22 bis 1 Uhr 82 %.
- **Auswirkung:** Rund um Dom und Hauptplatz auf Dauer lästig, die Musik in Lent und die Nachtstimmung leiden.
- **Vorschlag:** Höchstens vier Schläge je Stunde und nachts (22 bis 6 Uhr) nur einer. Dass die volle Stunde läutet, bleibt so.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, Geschmackssache (laut `CLAUDE.md` läutet die volle Stunde bewusst immer)

### 41. Kleine Unstimmigkeiten bei Figuren und Aussicht

*Bild · Verbesserung*

- **Was:** Frauen im Rock gehen mit nackten Beinen und leichten Schuhen durch den Schnee. Die Fenster der Klassenzimmer zeigen auch im Winter eine grüne Sommerlandschaft (dass sie nachts dunkel wird, stimmt).
- **Wo:** Kleidung: `src/life/people.ts` und `man.ts` (Winterkleidung über `COLD` gibt es bereits). Fenster: `view()` in `src/world/shell.ts:37`.
- **Beleg:** Bilder der Figuren im Winter, Klassenzimmer an Sommertag, Winternacht und Wintertag.
- **Auswirkung:** Klein, fällt aber auf, wenn es draußen schneit.
- **Vorschlag:** Beine bei `COLD` als dunkle Strümpfe färben, Schuhe dunkel. Fensterbild im Winter weiß und grau einfärben.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 42. Beim Verlassen eines Gebäudes schlägt die Kirche zur falschen Zeit

*Ton · Fehler*

- **Was:** Wer um 10:21 aus dem Haus kommt, hört sofort zehn Schläge.
- **Wo:** `update()` in `src/audio.ts:140` und `147`: Drinnen wird die Uhrzeit nicht mitgeführt, draußen gilt die alte Stunde als eben vergangen.
- **Beleg:** Im Spiel nachgestellt: um 9 Uhr hinein, um 10:21 hinaus, Meldung „10 Schläge bei 10:22“.
- **Auswirkung:** Klein, aber nach jedem längeren Besuch in Schule, Haus oder Kaffeehaus.
- **Vorschlag:** Drinnen `this.hour` mitführen, ohne zu läuten.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 43. „Niedrig“: Rasen verschmiert, Scheinwerfer als weiße Kästchen

*Bild · Verbesserung*

- **Was:** Auf der niedrigsten Stufe wirken Wiesen neben Straßen wie verwischte Farbe mit wenigen sehr großen Halmen. Scheinwerfer fahrender Autos sind weiße Kästchen.
- **Wo:** `src/world/grass.ts`, Rasenebene in `textures.ts`, einfache Autos in `cars.ts`.
- **Beleg:** Bilder an der Kreuzung, vor der Schule und Figurenbogen, Stufe Niedrig.
- **Auswirkung:** Nur auf schwachen Geräten. Die Stufe sieht sonst erstaunlich gut aus.
- **Vorschlag:** Rasenfläche mit dem vorhandenen Splittkorn in Grün brechen, wie es beim Asphalt schon gelungen ist, Scheinwerfer als grauen Rand mit hellem Kern malen.
- **Aufwand:** klein · **Risiko:** gering (Bildzeit auf Niedrig nachmessen) · **Ohne Rückfrage:** ja

### 44. Schrift im Trickrad sehr klein

*Bedienung · Verbesserung*

- **Was:** Die Namen der Tricks sind höchstens 10 px groß, auf kleinen Handys 8 bis 9 px.
- **Wo:** `#ui #tricks button` in `src/style.css`: `font-size:min(10px,2.55vmin)`.
- **Beleg:** Bei 360 px Höhe 9,2 px, bei 320 px 8,2 px. „Superzoomies“ und „Buckelhopser“ stehen bis an den Rand.
- **Auswirkung:** Für Kinder und ältere Spieler kaum lesbar.
- **Vorschlag:** Schrift auf 11 bis 12 px, dafür das Bild darüber kleiner; lange Namen in zwei Zeilen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 45. „1 Mäuse“ nach der Mäusejagd

*Texte · Fehler*

- **Was:** Wer genau eine Maus fängt, liest „1 Mäuse“, Englisch „1 mice“. Bei Schneebällen, Laub und Schmetterlingen auf Englisch „1 catches“.
- **Wo:** `fmt()` in `src/game/mini.ts:23`, Ergebnisseite, Bestwert und geteilter Text.
- **Beleg:** Funktion mit 0, 1, 2 und 5 aufgerufen. Slowenisch ist richtig gelöst („Miši: 1“).
- **Auswirkung:** Kleiner Sprachfehler an einer Stelle, die Kinder oft sehen.
- **Vorschlag:** Wie im Slowenischen: „Mäuse: 1“, „Mice: 1“, „Catches: 1“.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 46. GitHub warnt vor veralteten Bausteinen beim Veröffentlichen

*Code · Verbesserung*

- **Was:** Die fünf Bausteine der Veröffentlichung sind für Node 20 gebaut. GitHub hat Node 20 im September 2026 entfernt und lässt sie ersatzweise mit Node 24 laufen.
- **Wo:** `.github/workflows/pages.yml`: `checkout@v4`, `setup-node@v4`, `configure-pages@v5`, `upload-pages-artifact@v3`, `deploy-pages@v4`.
- **Beleg:** Warnung in der letzten Veröffentlichung („being forced to run on Node.js 24“), dazu [GitHub, 24. 9. 2026](https://github.blog/changelog/2026-09-24-node-20-is-no-longer-available-in-github-actions/). Die letzten sechs Veröffentlichungen waren trotzdem erfolgreich.
- **Auswirkung:** Derzeit keine. Später könnte das Veröffentlichen ausfallen.
- **Vorschlag:** Alle fünf auf die neueste Fassung für Node 24 heben und einmal veröffentlichen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 47. Die Alte Rebe heißt im deutschen Spiel zweimal verschieden

*Texte · Verbesserung*

- **Was:** Die Fischgeschichte sagt: „Felix wartet bei der Alten Rebe.“ In der Ortsliste, im Sammelbuch und beim Entdecken steht auf Deutsch aber „Stara trta“. Dom, Burg und Alte Brücke sind dort übersetzt.
- **Wo:** Text `sVine` in `src/i18n.ts:35`, erste Spalte. Englisch ist es mit „Old Vine“ richtig.
- **Beleg:** Textliste und Fundstelle in `src/game/quests.ts:14`.
- **Auswirkung:** Wer die Alte Rebe in der Liste sucht, findet sie nicht.
- **Vorschlag:** „Alte Rebe“, wie auf der Tafel.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** ja

### 48. iPhone mit Stummschalter: kein Ton und kein Hinweis

*Ton · Geschmackssache*

- **Was:** Steht der Schalter an der Seite auf „lautlos“, bleibt das Spiel stumm, obwohl die Lautstärke im Spiel aufgedreht ist.
- **Wo:** `unlock()` in `src/audio.ts:127`, die Einstellung `navigator.audioSession` wird nicht verwendet.
- **Beleg:** Code gelesen, Verhalten laut [WebKit-Meldung 237322](https://bugs.webkit.org/show_bug.cgi?id=237322). Am Gerät nicht geprüft.
- **Auswirkung:** Spieler halten den Ton für kaputt. Andererseits erwarten viele, dass „lautlos“ gilt.
- **Vorschlag:** So lassen und bei „Lautstärke“ einen Halbsatz ergänzen („am iPhone Stummschalter beachten“), oder `audioSession.type = "playback"` setzen, dann spielt der Ton trotzdem.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** nein, Geschmackssache

### 49. App lädt 7,6 MB im Hintergrund, auch bei eingeschaltetem Datensparen

*Tempo · Verbesserung*

- **Was:** Neun Sekunden nach dem ersten Öffnen lädt die Seite alle Dateien für das Spielen ohne Internet, auch über Mobilfunk.
- **Wo:** `src/ui/app.ts:15`, `src/sw.js`.
- **Beleg:** Größe der gebauten Fassung nachgerechnet: 7,63 MB übertragen (Fotos 4,8, Karte 1,5, Programm 0,7, Klänge 0,5). Bei neuen Fassungen kommen nur geänderte Dateien.
- **Auswirkung:** Für die meisten egal, bei knappem Datenpaket unerwartet.
- **Vorschlag:** Wenn der Browser „Datensparen“ meldet (`navigator.connection.saveData`), erst laden, wenn jemand „Als App“ antippt.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 50. Kein Hinweis, wo es die bearbeiteten Kartendaten gibt

*Recht · Verbesserung*

- **Was:** Wer OpenStreetMap-Daten bearbeitet und veröffentlicht, muss die bearbeitete Fassung anbieten. Sie liegt offen im GitHub-Projekt, nur sagt das im Spiel niemand.
- **Wo:** Seite „Info“, Abschnitt „Quellen“ in `index.html:126`.
- **Beleg:** Die Seite verlinkt nur OpenStreetMap und den Lizenztext. Pflicht laut Abschnitt 4.6 der ODbL, erläutert im [OpenStreetMap-Wiki](https://wiki.openstreetmap.org/wiki/Open_Data_License/Alteration_Files_-_Guideline). Ein Angebot auf Anfrage genügt nach dortiger Lesart.
- **Auswirkung:** Für Spieler keine.
- **Vorschlag:** Ein Satz: „Die bearbeiteten Kartendaten liegen im GitHub-Projekt“, mit Link.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, den Wortlaut der Info-Seite gibt Markus vor

### 51. „Neue Version … gilt ab dem nächsten Start“ erscheint, obwohl sie schon läuft

*Code · Fehler*

- **Was:** Mit Netz lädt die Seite sofort die neue Fassung. Etwas später meldet das Spiel trotzdem, sie gelte erst beim nächsten Start.
- **Wo:** `src/sw.js:16` und `src/ui/app.ts:13`, Text `appNew`.
- **Beleg:** Zwei Fassungen nachgestellt: Auf dem Bildschirm lief schon die neue, als die Meldung kam.
- **Auswirkung:** Verwirrt, sonst harmlos.
- **Vorschlag:** Nur melden, wenn das laufende Programm nicht das neu gespeicherte ist (Dateinamen vergleichen).
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 52. Zusätzlicher Schutz: Inhaltsregel für die Seite

*Recht · Verbesserung*

- **Was:** Die Seite sagt dem Browser nicht, dass nur eigene Dateien geladen werden dürfen. Eine solche Regel (Content Security Policy) verhindert, dass je fremder Code mitläuft.
- **Wo:** `index.html`, nur beim Bau einsetzen (der Entwicklungsserver braucht mehr Freiheiten).
- **Beleg:** In einer Kopie mit strenger Regel gespielt: Start, Ton, Haus, Foto (953 kB), Quellenliste und Offline-Speicher laufen mit 0 Verstößen. Das zeigt zugleich, dass das Spiel dabei keine fremde Adresse anspricht.
- **Auswirkung:** Keine sichtbare. Das Risiko ist heute schon klein, weil das Spiel keine fremden Inhalte annimmt.
- **Vorschlag:** Die getestete Regel in `vite.config.ts` beim Bau einfügen, im privaten Link weglassen.
- **Aufwand:** klein · **Risiko:** gering (jede neue Art von Datei muss eingetragen werden) · **Ohne Rückfrage:** ja

### 53. Kleine Reste im Code

*Code · Verbesserung*

- **Was:** Einiges wird nirgends mehr gebraucht: die Klasse `Tiles`, `boardTitle`, der Text `altA`, 17 ungenutzte Namen und rund 20 Stellen wie `void r;`, die nur eine Warnung unterdrücken.
- **Wo:** `src/world/geo.ts:75`, `src/world/landfine.ts:49`, `src/i18n.ts`, dazu `acts.ts:82`, `mini.ts:25`, `story.ts:35`, `tricks.ts:31`, `toys.ts:49`, `wild.ts:43`, `orbit.ts:7`, `city.ts:39`, `indoor.ts:2–19`, `shell.ts:3`, `weather.ts:7, 25`.
- **Beleg:** Typprüfung mit `--noUnusedLocals --noUnusedParameters` und Suche über alle Dateien.
- **Auswirkung:** Keine.
- **Vorschlag:** Beim nächsten Durchgang entfernen und die beiden Schalter in `tsconfig.json` dauerhaft einschalten.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 54. CLAUDE.md ist zur Hälfte Baugeschichte

*Code · Geschmackssache*

- **Was:** 46.000 Zeichen, davon über die Hälfte Einträge zu früheren Etappen. Sie werden in jeder Sitzung mitgelesen und kosten Nutzungslimit. Zwei Angaben sind veraltet: Kacheln laden auf „Sehr hoch“ bis 420 m (dort steht 250/310/360), und `Tiles` als gemeinsamer Weg für neue Stadtteile gibt es nur noch dem Namen nach.
- **Wo:** `CLAUDE.md`, Abschnitte „Aufbau“ und „Offene Punkte“; Vergleich: `src/world/city.ts:33`.
- **Beleg:** 50 Zeilen mit zusammen 25.600 Zeichen betreffen einzelne Etappen.
- **Auswirkung:** Keine für Spieler.
- **Vorschlag:** Etappen in eine eigene Datei auslagern, die nur bei Bedarf gelesen wird. In CLAUDE.md bleiben Befehle, Aufbau und Regeln.
- **Aufwand:** klein · **Risiko:** gering (Wichtiges könnte überlesen werden) · **Ohne Rückfrage:** nein, Entscheidung für Markus

### 55. Datenschutz: Zweck und Link zu GitHub ergänzen

*Recht · Geschmackssache*

- **Was:** „Das Hosting übernimmt GitHub und protokolliert dabei IP-Adressen.“ stimmt, nennt aber weder den Zweck noch, wo man mehr erfährt.
- **Wo:** Seite „Info“, Text `iHost` in `src/i18n.ts:102`.
- **Beleg:** GitHub schreibt selbst, dass die IP-Adresse jedes Besuchers „for security purposes“ gespeichert wird ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)).
- **Auswirkung:** Klarer für Eltern.
- **Vorschlag:** Zum Beispiel: „… protokolliert dabei IP-Adressen zur Sicherheit. Mehr dazu in der Datenschutzerklärung von GitHub.“, mit Link.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, den Wortlaut der Info-Seite gibt Markus vor

### 56. Autos sind nur so laut wie die eigenen Pfoten

*Ton · Geschmackssache*

- **Was:** Ein Auto mit 36 km/h in 5 m Entfernung ist gleich laut wie die Katze im Trab auf Stein.
- **Wo:** Kanal `car` in `src/audio.ts:142`.
- **Beleg:** Einzeln gerechnet, auch durch einen nachgestellten Handylautsprecher: −40 dB gegen −39 dB.
- **Auswirkung:** Der Verkehr wirkt weit weg, man hört ein Auto erst, wenn es da ist.
- **Vorschlag:** Autos etwa doppelt so laut (+6 dB), nur im Umkreis von 15 m.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, Geschmackssache

### 57. Englisch: „A tit sits at the blue bird box“

*Texte · Geschmackssache*

- **Was:** Richtig, aber ohne Zusatz auch ein derbes Wort. Im Vogelspiel heißen die Arten „Great tit“ und „Blue tit“.
- **Wo:** Text `z_nest` in `src/i18n.ts`, Fundstück Vogelhaus.
- **Beleg:** Textliste gelesen.
- **Auswirkung:** Gekicher bei englischen Lesern.
- **Vorschlag:** „A blue tit sits at the blue bird box.“
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, Geschmackssache

### 58. Öffentliches Projekt ohne Lizenzdatei

*Recht · Geschmackssache*

- **Was:** Der Quelltext ist auf GitHub für alle lesbar, es steht aber nirgends, was andere damit dürfen. Ohne Angabe gilt: ansehen ja, weiterverwenden nein.
- **Wo:** Hauptordner des Projekts und `README.md`.
- **Beleg:** GitHub meldet „öffentlich“ und „keine Lizenz“.
- **Auswirkung:** Keine für Spieler.
- **Vorschlag:** Entscheiden: So lassen und in der README „Alle Rechte vorbehalten, Kartendaten ODbL“ schreiben, oder eine freie Lizenz wählen.
- **Aufwand:** klein · **Risiko:** keines · **Ohne Rückfrage:** nein, Entscheidung für Markus

## Vermutungen, nicht bestätigt

Diese Dinge sind aufgefallen, ließen sich aber nicht sicher nachstellen oder nicht als Fehler einordnen.

- **Kurz in der Luft hängen geblieben:** In einem Zufallslauf stand die Katze einmal 4,3 s still, obwohl das Spiel „springt“ meldete (Vorplatz der Schule, 26,65 / −58,20). Beim Wiederholen nicht mehr aufgetreten.
- **Safari und Firefox nach einem Netzausfall:** Diese Browser könnten sich einen misslungenen Ladeversuch merken. Dann bliebe die Stadt leer, bis man neu lädt (siehe Punkt 4). In Chrome ist es nicht so.
- **Lang offene Seite nach einer Veröffentlichung:** Ist die App noch nicht fertig gespeichert, gibt es die alten Raumdateien am Server nicht mehr. Haus, Kaffeehaus und Schule ließen sich dann nicht betreten (siehe Punkt 22).
- **Suche nach einer neuen Fassung:** Solange das Spiel offen war, suchte der Testbrowser bis zu 140 s lang nicht danach, sondern erst nach dem Schließen. Wahrscheinlich eine Eigenheit des Testbrowsers. Ein Aufruf von `update()` nach dem Anmelden in `src/ui/app.ts:15` würde es sicherstellen, im Test wirkte er sofort.
- **Kameraruck:** An der Prešernova bewegt sich die Kamera rund zwölfmal je Minute um mehr als 12 cm in einem Bild (höchstens 28 cm). Meist weicht sie damit einem Hindernis aus. Ob es stört, zeigt nur das Gerät.
- **Rechenspitzen beim Laufen:** Einzelne Bilder brauchen 11 bis 21 ms Rechenzeit statt rund 5. Ursache nicht gefunden.
- **Kätzchen trödelt:** In der ersten Geschichte ist es 27 % der Zeit mehr als 6 m hinter der Katze, höchstens 14 m. Kann Absicht sein.
- **Kamera in der Schule** lag in 1 von 2800 Schritten kurz in einem festen Körper.
- **Fledermäuse:** Der Test meldete zwei in Wänden, im Bild war nichts zu sehen.
- **Ton in älterem Safari:** Das Spiel setzt je Klangkanal alle 0,25 s einen neuen Zielwert. Manche Fassungen könnten diese Liste nie kürzen, dann würde der Ton nach langer Spielzeit schwerfällig.

## Gut, so lassen

- **Geschichten:** Alle drei lassen sich vom ersten bis zum letzten Schritt durchspielen, auch ganz zu Fuß (Wege 3211 m, 2729 m und 247 m ohne Hängenbleiben).
- **Minispiele:** Alle elf Spielarten laufen von Anfang bis Ergebnis durch, Bestwerte werden gespeichert.
- **Aufgaben:** alle 24 goldenen Pfoten, 8 Orte, 12 Fundstücke und 10 Infotafeln sind erreichbar.
- **Bewegung:** in rund 20 Minuten Zufallslauf durch das ganze Gebiet kein Steckenbleiben, kein Versinken, nie im Haus. Ausstieg aus dem Wasser an 60 von 60 Stellen.
- **Klettern:** 35 von 35 Bäumen bis oben, 78 von 78 gezielten Sprüngen vom Baum getroffen, auch unten in der Stadt 21 von 22 Bäumen.
- **Verkehr:** kein einziger Treffer der Katze, keine Fahrzeuge ineinander, keine Staus.
- **Speichern:** übersteht App-Wechsel, defekte Spielstände und den Verlust des Grafikkontexts. Die eine Lücke steht in Punkt 13.
- **Fotomodus und Teilen:** alle Werkzeuge, Rahmen, Speichern, Teilen und die Ersatzwege funktionieren.
- **Katze aus der Nähe:** Fell, Gesicht, Gang und Blick sind das Beste am Spiel (bis auf die Hinterknie, Punkt 5).
- **Menschen, Tiere, Fahrzeuge:** Gesichter, Kleidung, Hocken beim Streicheln, Bus, Rad, Tauben, Schwäne und Mäuse überzeugen, Menschen sogar auf „Niedrig“.
- **Boden:** Kopfsteinpflaster und Asphalt sind auf allen Stufen glaubwürdig, auch nass.
- **Stimmungen:** Abendhimmel, Herbst, Frühling im Park und Nebel im Tal.
- **Innenräume und Adventmarkt:** Stiegenhaus, Dachboden, Wohnung, Café, Schule und Hütten sind liebevoll und sauber eingerichtet.
- **Fassaden und Dächer:** Fenster mit Räumen und Vorhängen, Rauchfänge, Gauben und Schaufenster halten auch aus der Nähe stand.
- **Start über das Netz:** Bis zum Startknopf wird nur 1 MB geladen (4,3 s bei 10 Mbit/s, 6,3 s bei 3 Mbit/s), der Rest kommt unauffällig nach.
- **Keine Ruckler durch neue Shader im Freien:** 78 werden vor dem Start übersetzt. Über alle Wetterlagen, Jahreszeiten, Orte und Minispiele kamen nur zwei kleine dazu (Räume: siehe Punkt 12).
- **Kein Speicherleck:** Arbeitsspeicher nach neun Runden durch die Stadt gleich hoch, nach je neun Besuchen in Haus, Kaffeehaus und Schule höchstens 1,6 MB mehr bei rund 36 MB. Kein Netz bleibt im Grafikspeicher liegen.
- **Nachladen beim Laufen:** 3 ms Zeitbudget je Bild werden eingehalten, Mitte 4,9 ms Rechenzeit.
- **Akku:** 15 Bilder je Sekunde im Menü, 30 in Ruhe, sofort 60 beim Antippen (nachgemessen).
- **Grafikspeicher bleibt maßvoll:** rund 170, 250, 340 und 380 MB auf den vier Stufen (gerechnet, Handygröße).
- **Reichweite der Daumen:** Alle Tasten rechts liegen höchstens 56 mm von der Ecke entfernt, alle sind mindestens 48 px groß, nichts ragt hinaus (acht Displaygrößen).
- **Menüseiten:** große Flächen, klare Beschriftung, bleiben auch bei 320 px Breite sauber lesbar. `texte` und `oberflaeche` ohne Fehler.
- **Zurücksetzen** fragt nach und braucht zwei Tipper. Danach ist wirklich alles leer, nur die freigeschalteten Halsbänder und Felle bleiben, wie geplant. Einzige Kleinigkeit: Bei den Geschichten bleibt die zuletzt gewählte angewählt statt der ersten.
- **Fotomodus** passt auch auf 640 × 360 vollständig auf den Bildschirm.
- **Texte:** Alle 588 Texte sind in drei Sprachen vorhanden, Rechtschreibung ohne Fund. Knöpfe heißen in den Erklärungen genau so wie auf dem Bildschirm. Der Ton ist freundlich und für Kinder verständlich, die österreichischen Wörter (Masche, Polster, Kluppen, Stiegenhaus) passen.
- **Infotafeln:** neun von zehn stimmen mit den Quellen überein (Tabelle weiter unten).
- **Klang:** Alle 38 Bausteine laufen ohne Übersteuern, Aufnahmen und errechnete Klänge sind gleich laut abgestimmt. Durch einen nachgestellten Handylautsprecher geht nur das ferne Stadtrauschen verloren, Schnurren, Regen, Vögel und Schritte bleiben. Miauen kommt von der richtigen Seite.
- **Ton nach Unterbrechung:** Start erst nach Berührung, Pause im Hintergrund und Wiederaufnahme nach einem Anruf sind im Code vorgesehen und nachgestellt geprüft.
- **Ohne Internet spielen:** Ganz ohne Netz startet die App in rund 3 s. Ein abgebrochener Download macht nichts kaputt, eine neue Fassung wird erst aktiv, wenn sie vollständig ist, und die vorige bleibt für offene Seiten liegen. Der private Link bleibt davon unberührt. Die eine Lücke steht in Punkt 9.
- **Alte Spielstände** aus früheren Etappen werden richtig weitergeführt.
- **Karte nachbaubar:** Ein neuer Kartenbau ergibt dieselben 248 Dateien, Zeichen für Zeichen.
- **Schlankes Programm:** nur eine fremde Bibliothek (three.js), 0 bekannte Sicherheitslücken, strenge Typprüfung ohne Fehler, keine vergessenen Testausgaben, keine ungenutzten Dateien.
- **Einzelne Fehler** in einem Bild halten das Spiel nicht an, es läuft im nächsten weiter.
- **Datenschutz:** keine Cookies, kein Tracking, keine Werbung, kein fremder Server. Alle Angaben auf der Seite „Info“ stimmen mit dem Code überein, auch der Name der Grafikkarte bleibt am Gerät.
- **Impressum:** Name und Wohnort sind angegeben. Mehr verlangt [§ 25 Abs. 5 Mediengesetz](https://ris.bka.gv.at/eli/bgbl/1981/314/P25/NOR40134353) für eine kleine private Seite nicht (eigene Einschätzung, keine Rechtsberatung).
- **Quellenliste:** Alle 76 Dateien in `public/` sind erfasst. Oberflächen ([Poly Haven](https://polyhaven.com/license)) und Klänge sind frei verwendbar (CC0).
- **OpenStreetMap** ist im Menü, auf der Seite „Info“ und auf jedem Foto genannt, mit Link zur Lizenz.
- **Sicherheit:** kein Schlüssel und kein Passwort im gesamten Verlauf, keine Stelle, an der fremder Text als Programm laufen könnte, Veröffentlichung nur mit den nötigen Rechten und nur mit Bausteinen von GitHub selbst.
- **Keine echten Marken:** Schilder nennen nur das Gewerbe oder erfundene Namen.

## Ohne echtes Gerät nicht prüfbar

- **Bilder je Sekunde, Wärme, Akku** am Pixel 10 Pro, an einem einfachen Android-Handy, am iPhone und am Laptop. Hier lief alles in Software, Zeiten taugen nur zum Vergleichen.
- **Speichergrenze von Safari** am iPhone: wann das Handy die Seite beendet.
- **Wischen vom linken Rand** am iPhone in Safari: Der linke Daumen liegt genau dort, wo Safari „eine Seite zurück“ auslöst. Ob das beim Laufen passiert, zeigt nur das Gerät (hängt mit Punkt 11 zusammen).
- **Gefühl der Steuerung:** Druckpunkt, Trefferquote mit echten Daumen, Lesbarkeit in der Sonne.
- **Schwarzes Bild beim ersten Betreten** von Haus und Kaffeehaus (Punkt 12): wie lange es am Handy wirklich dauert.
- **iPhone:** ob der Spielstand nach sieben Tagen Pause noch da ist (Punkt 23), Verhalten mit Stummschalter, App am Startbildschirm.
- **Lange Spielzeit:** ob nach einer Stunde Tempo, Ton und Speicher gleich bleiben. Hier geprüft sind nur rund 20 Minuten.
- **Klang** über echte Handylautsprecher und Kopfhörer.
- **Slowenisch:** Die Texte sind mit Wörterbuch geprüft, ein Muttersprachler hat sie nicht gelesen.
- **Ähnlichkeit mit dem echten Maribor:** Fassaden, Farben, Höhen und Wahrzeichen kann nur beurteilen, wer die Stadt kennt.

## Quellen zu den Tafeln

Neun von zehn Tafeln stimmen mit den Quellen überein, beim Gerichtsturm siehe Punkt 26. Gelesen wurden Suchergebnisse mit Auszügen, nicht die ganzen Seiten.

| Tafel | bestätigt | Quelle |
|---|---|---|
| Dom | 12. Jahrhundert, gotischer Chor, Bischofssitz seit 1859 durch Slomšek | [Wikipedia](https://en.wikipedia.org/wiki/Maribor_Cathedral), [Visit Maribor](https://visitmaribor.si/en/what-to-do/sights/4986-) |
| Burg | ab 1478 unter Friedrich III., Museum seit 1938, Stiegenhaus, Loretokapelle | [Delo](https://www.delo.si/kultura/razno/od-utrdbe-prek-rezidence-do-muzeja), [culture.si](https://culture.si/en/Maribor_Regional_Museum) |
| Rathaus | 1515 spätgotisch, 1563 bis 1565 umgebaut, Relief 1565 mit zwei Löwen | [Visit Maribor](https://www.visitmaribor.si/en/what-to-do/sights/4982-city-hall-rotovz), [Delo](https://www.delo.si/kultura/razno/mariborski-rotovz-praznuje-500-let) |
| Pestsäule | Pest 1680, Säule 1743 von Joseph Straub, sechs Heilige | [Wikipedia](https://en.wikipedia.org/wiki/Plague_Column_(Maribor)), [kraji.eu](https://kraji.eu/slovenija/maribor_kuzno_znamenje/eng) |
| Alte Rebe | über 400 Jahre, Guinness, Žametovka, Museum | [Regierung Sloweniens](https://www.gov.si/en/news/2020-12-02-worlds-oldest-vine/), [slovenia.info](https://www.slovenia.info/en/places-to-go/attractions/world-s-oldest-vine) |
| Wasserturm | 1555, Mauer zum Judenturm | [Wikipedia](https://en.wikipedia.org/wiki/Maribor_Water_Tower), [Narodni dom](https://www.nd-mb.si/en/information/venues/water-tower) |
| Gerichtsturm | Turm von 1310, aber Neubau 1540 und heutiges Aussehen 19. Jahrhundert | [Wikipedia](https://en.wikipedia.org/wiki/Judgement_Tower), [culture.si](https://culture.si/en/Judgement_Tower_Maribor) |
| Synagoge | 1429 erwähnt, 1501 Allerheiligenkirche. Eine Arbeit nennt schon 1354, der Satz bleibt trotzdem richtig | [Wikipedia](https://en.wikipedia.org/wiki/Maribor_Synagogue) |
| Franziskanerkirche | 1900 fertig, Richard Jordan aus Wien, Ziegel, zwei Türme | [In Your Pocket](https://inyourpocket.com/maribor/franciscan-church_43614v) |
| Alte Brücke | 23. August 1913, drei Stahlbögen, Holzbrücke flussaufwärts | [Wikipedia](https://en.wikipedia.org/wiki/Old_Bridge_(Maribor)), [Structurae](https://structurae.net/en/structures/maribor-old-bridge) |

## Prüfskripte mit Lücken

Zu Punkt 33.

| Skript | Was es übersieht | Abhilfe |
|---|---|---|
| `park-test.mjs orte` | vergleicht feste Höhen aus der Zeit vor dem Gelände; der Springfehler (Punkt 1) stand als „slide 2/7, swing 2/3, bench 6/12“ in der Ausgabe, ohne Bewertung | Höhe über dem Gelände messen, Sollwerte eintragen |
| `jumps.mjs` | springt nur rund um den Start, wo das Gelände auf Höhe 0 liegt | zusätzlich Hauptplatz, Lent, Südufer, Park |
| `pruef-gang.js` | misst Becken, Brust und Kopf, nicht die Knie (Punkt 5) | alle Beingelenke mitmessen |
| `offline.mjs` | Fall „Startseite kommt, Programm nicht“ fehlt (Punkt 9) | aufnehmen |
| `pruef-automatik.mjs` | kein Fall unter 4 Bildern je Sekunde (Punkt 10) | aufnehmen |
| `texte.mjs` | prüft die grüne Taste nur leer (Punkt 29) | alle Beschriftungen der Taste durchgehen |
| `oberflaeche.mjs` | meldet „tip/bAct“ als überdeckt, wertet es aber nicht (Punkt 6) | als Fehler zählen |
| `wechsel.js` | sieht am voreingestellten Ort gar keine Wechsel | Ort auf den Park stellen |
| `pruef-spiele.js teil=ziele` | „Fische 0 in 0 Versuchen“, weil es in der Drau sucht | Teich fest vorgeben |
| `pruef-zufuss.js t=1` | Suchgrenze 250.000 ist zu klein, meldet „kein Weg“ und endet trotzdem ohne Fehler | Grenze 3 Millionen, Fehlercode |
| `ruckler.js` | misst mit 20 statt 3 ms Zeitbudget und bei 32 m/s, übertreibt daher | Werte aus dem Spiel verwenden |
| `dauer.js` | betritt nur die Schule | Haus und Kaffeehaus ergänzen |
| `pruef-raeume.js` | „Truhe false“ und die dritte Stufe am Kratzbaum sind Schwächen des Skripts | anpassen |
| `pruef-hoehen.js` | meldet immer „Feld 94“ (Weinlaub, kein Fehler) | Ausnahme eintragen, damit Echtes auffällt |
| `pruef-tricks.js`, `pruef-geschichte.js` | prüfen nie auf einer Brücke (Punkt 15) | je einen Durchgang auf der Alten Brücke ergänzen |
| `speicher.mjs` | Fall „zwei offene Fenster“ fehlt (Punkt 13) | aufnehmen |
| `kosten.js` | streut zu stark: In zwei Läufen war das Bild ohne Gras angeblich 11 % und ohne Schaufenster und Feinheiten 30 % langsamer | jede Messung mehrmals im Wechsel mit dem vollen Bild |

## Durchgeführte Prüfungen

| Bereich | Prüfung | Ergebnis |
|---|---|---|
| 1 | `jumps`, `park-test` (orte, lauf, frei), `pruef-haenger` (3 Startzahlen), `pruef-gebiet` (4 Teile), `pruef-hoehen` (4 Teile), `loch` (4 Teile) | nichts steckt, versinkt oder schwebt; Höhenteil von `park-test orte` ist veraltet |
| 1 | `pruef-geschichte`, `pruef-fisch`, `pruef-stern`, `pruef-zufuss` (3 Teile) | alle drei Geschichten durchspielbar; `pruef-zufuss t=1` bricht wegen seiner Suchgrenze ab, mit größerer Grenze läuft es durch |
| 1 | `pruef-spiele` (alle Teile), `pruef-tricks`, `pruef-katzen`, `pruef-tiere`, `pruef-leben`, `pruef-klettern` | in Ordnung; „Fische 0“ ist ein Fehler im Skript, eigener Test: 120 von 138 Fangversuchen gelungen |
| 1 | `pruef-raeume` (Haus, Dach, Café, Wohnung), `pruef-innen` (3 Teile), `pruef-portal`, `pruef-hoefe`, `pruef-tafeln` | in Ordnung |
| 1 | `pruef-verkehr`, `pruef-bus`, `pruef-wetter`, `pruef-winter`, `pruef-jahr`, `pruef-gang`, `kameraruck`, `wasser raus` | in Ordnung |
| 1 | `speicher.mjs`, `pruef-foto` (quer, hoch, klein, posen), `pruef-teilen` (seite, rahmen, ohne), `pruef-einstieg` | in Ordnung |
| 1 | eigene Tests: Sprünge oben und unten, Zäune, Einführung und Verstecken in Gebäuden, Netzausfall, Fische, Brücken zu Fuß, Wettlauf, Kratzbaum, Text der Geschichten | siehe Funde |
| 1 | eigene Tests auf drei Drau-Brücken: Kätzchen, Tricks, Ball, Laserpunkt, Pfotenabdrücke, Fischfang, 114 Sprünge aufs Geländer mit und ohne Korrektur, 30-mal schräg gegen das Geländer | siehe Funde; schräg gedrückt läuft die Katze am Geländer entlang, Fische lassen sich von oben nicht fangen |
| 1 | zwei Fenster mit demselben Speicher | siehe Funde |
| 1 | „Zurücksetzen“ mit vollem Spielstand | alles leer, Belohnungen bleiben wie geplant |
| 1 | alle neun Startknöpfe der Minispiele aus neun Lagen: Boden, Dach, Wasser, drei Innenräume, Schlaf, Schleichen, Trick | 78 von 81 in Ordnung, die drei Ausfälle sind „Verstecken“ in den Räumen (Punkt 3) |
| 1 | Geschichte in jedem der drei Gebäude gestartet | keine Anzeige bis zum Hinausgehen (Punkt 3) |
| 1 | neun Zufallsläufe mit echten Klicks (Menü, Knöpfe, Laufen, Foto), zusammen 717 Handlungen | 0 Auffälligkeiten, 0 Fehlermeldungen |
| 2 | 52 Stellen auf Niedrig, Hoch und Sehr hoch (156 Bilder), davon 49 brauchbar: Prešernova, Schule, Stadtpark, Drei Teiche, Piramida, Weinberg, Dom, Burg, Rathaus, Hauptplatz, Lent, Brücken, Südufer, Osten, Höfe, Gassen, Dach, Wald, Fluss; bei Tag, Abend, Nacht, Regen, Schnee, Nebel, Herbst und Frühling | siehe Funde |
| 2 | `shots cat` (Pfotenrutschen), `pruef-foto bild` (fünf Rahmen) | höchstens 1,6 mm je Bild, erlaubt sind 2; Rahmen in Ordnung |
| 2 | Nahbilder von Katze, Menschen, Tieren, Fahrzeugen, Innenräumen, Schule und Adventmarkt | siehe Funde |
| 2 | eigene Messungen: Gelenksprünge bei 34 Handlungen und 8 Bewegungen, Löcher in Autos, freie Blattbüschel, Farben von Himmel und Hügeln, Regen unter Dächern | siehe Funde |
| 3 | `leistung` (4 Stufen), `iphone`, `akku`, `dauer`, `ruckler` (2 Stufen), `stufenwechsel`, `wechsel`, `kosten`, `pruef-automatik` | in den bekannten Grenzen: höchstens 296 Zeichenaufrufe und 1,8 Mio. Dreiecke auf „Sehr hoch“ |
| 3 | eigene Messungen: Rechenzeit und Speicher je Funktion, Shader im Spiel, Lecksuche (Stadt, Räume, Foto, Netze), Grafikspeicher, Startzeit bei 3 und 10 Mbit/s, Startzeit mit gebremstem Rechenkern, Automatik mit sehr langsamen Geräten, erste Berührung und Klänge | siehe Funde |
| 4 | `oberflaeche` (auch `reise`), `texte` (132 Ansichten), `sprachen` | keine Auffälligkeit |
| 4 | eigene Messungen: Lage und Größe aller Tasten auf 8 Displays, Verdeckung auf 12 Displays, Kontrast an 7 Orten, Breite aller Beschriftungen in 3 Sprachen, Zurück-Taste, Bilder von Einführung, Tafel, Tricks, Minispiel, Foto bei 640 × 360 und 360 × 640 | siehe Funde |
| 4 | mehrere Finger zugleich (laufen, Kamera, Springen, Schleichen), Abbruch durch das System, Menü öffnen und Handy drehen mit liegendem Finger | in Ordnung |
| 5 | alle 588 Texte in drei Sprachen gelesen, dazu Rechtschreibprüfung mit den Wörterbüchern de-AT, en-GB und sl-SI | kein Schreibfehler, unbekannt sind nur Namen und Kindersprache; Slowenisch hat kein Muttersprachler gelesen |
| 5 | Knopfnamen in Hinweisen mit den echten Beschriftungen verglichen, Mehrzahl mit 0, 1, 2 und 5 geprüft, ungenutzte Texte gesucht | siehe Funde, nichts ungenutzt bis auf „Höhe“ (`altA`) |
| 5 | zehn Infotafeln mit 15 Suchen gegen Quellen geprüft | neun richtig, eine irreführend |
| 6 | `ton.mjs` (38 Klänge offline gerechnet) | keine Übersteuerung, keine stummen Klänge |
| 6 | eigene Messungen: Pegel mit nachgestelltem Handylautsprecher, Mischung an 5 Orten im laufenden Spiel, Schrittklang auf Brücken und in Räumen bei Regen und Schnee, Läutzeiten, Glocke nach dem Hinausgehen | siehe Funde, in Räumen stimmt der Schrittklang |
| 7 | `npm ci`, `npm audit`, `npm run build`, Typprüfung mit strengen Zusatzregeln, `pruef-wege` | ohne Fehler, 0 bekannte Lücken, 17 ungenutzte Namen |
| 7 | `offline` (haupt, abbruch, rahmen) | in Ordnung |
| 7 | `npm run map` in einer Kopie | 71 s, 248 von 248 Dateien gleich wie eingecheckt |
| 7 | eigene Tests: neue Fassung bei totem und langsamem Netz samt Gegenprobe, Tür ohne Netz, misslungene Schnellreise, Fehler in der Bildschleife, Empfindlichkeit von `wechsel`, tote Teile in Code, Stil und Startseite | siehe Funde |
| 7 | Programm gelesen: Start, Katze, Kamera, Eingabe, Kollision, Tempo, Ton, Kartenlader, Wetter, Jahreszeit, Geschichten, Aufgaben, Minispiele, Tricks, alle Menüs, Texte, Offline-Teil und das ganze Leben in der Stadt | siehe Funde. Nicht Zeile für Zeile gelesen, sondern nur über Bilder und Prüfskripte geprüft: Kartenbau, Gebäude, Dächer, Kleinteile, Markt, Schule innen, Netze der Figuren, Foto-Oberflächen |
| 7 | letzte sechs Veröffentlichungen auf GitHub | alle erfolgreich, eine Warnung |
| 8 | `public/quellen.csv` mit allen Dateien verglichen, Lizenzen nachgesehen | 76 von 76 erfasst; CC0 bestätigt für Poly Haven und alle vier Klangquellen (bei den Wassergeräuschen laut Eintrag in der Datei selbst) |
| 8 | Verbindungen nach außen, Zugangsdaten im gesamten Verlauf, gespeicherte Angaben, unsichere Stellen, Rechte der Veröffentlichung | nichts Auffälliges |
| 8 | Lizenztext im gebauten Programm, Gegenprobe mit geänderter Einstellung, strenge Inhaltsregel in einer Kopie | siehe Funde |
| 8 | Vorgaben zu Impressum, OpenStreetMap, Copernicus, Open-Meteo, MIT und GitHub mit 11 Suchen nachgelesen | siehe Funde |
