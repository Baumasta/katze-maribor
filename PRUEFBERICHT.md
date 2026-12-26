# Prüfbericht „Katze in Maribor“

Stand: 26. 12. 2026, geprüft wurde `main` bei Commit `47a4632` (Etappe 16). Am Spiel selbst ist nichts geändert, dieser Bericht ist die einzige neue Datei.

**In Arbeit:** Der Bericht wird nach jedem Prüfbereich ergänzt. Bisher fertig: Bereich 1 (Fehler, die ein Spieler merkt).

**So wurde geprüft:** im Browser Chromium mit nachgebildeter Grafikkarte (Software-Rendering), dazu alle vorhandenen Prüfskripte und eigene Tests mit echten Klicks. Ein echtes Handy stand nicht zur Verfügung. Jeder Punkt mit der Art „Fehler“ ist selbst nachgestellt. Vermutungen stehen getrennt weiter unten.

**Zahlen aus Software-Rendering** taugen zum Vergleichen, nicht als Bildrate eines Handys.

## Übersicht

| Nr. | Punkt | Bereich | Art | Aufwand | Ohne Rückfrage |
|---|---|---|---|---|---|
| 1 | In der ganzen unteren Stadt springt die Katze auf nichts hinauf | Spielfehler | Fehler | klein | ja |
| 2 | Einführung aus einem Gebäude heraus gestartet: Katze steht am Kartenrand | Spielfehler | Fehler | klein | ja |
| 3 | „Verstecken“ in einem Gebäude gestartet: Spiel verschwindet ohne Meldung | Spielfehler | Fehler | klein | ja |
| 4 | Kein Internet beim Nachladen: grüne Wiese statt Stadt, kein Hinweis | Spielfehler | Fehler | klein | ja |
| 5 | Geschichtentext schließt nach 14 Sekunden und kommt nie wieder | Spielfehler | Verbesserung | klein | ja |
| 6 | Kurze Meldungen überschreiben einander | Spielfehler | Fehler | klein | ja |
| 7 | Wettlauf mit Stadtkatzen ist selten zu gewinnen | Spielfehler | Geschmackssache | klein | nein |

## Funde im Einzelnen

### 1. In der ganzen unteren Stadt springt die Katze auf nichts hinauf

*Spielfehler · Fehler*

- **Was:** Der Knopf „Springen“ findet in der Altstadt, in Lent, am Hauptplatz und im Osten kein Ziel. Die Katze hüpft vor Bank, Auto, Mauer oder Zaun nur kurz hoch und landet wieder am Boden. Rund um die Prešernova und im Stadtpark klappt es.
- **Wo:** `src/collision.ts:97` (`ledge`) und `src/cat/cat.ts:54–57` (`launch`). Im Spiel überall, wo die Oberkante eines Gegenstands tiefer liegt als die Prešernova 24 (Höhe 0).
- **Beleg:** `ledge` liefert die absolute Höhe, „nichts gefunden“ ist aber −1, und `launch` prüft `h > 0`. Unterhalb von Höhe 0 ist jede Kante negativ und gilt als „nichts da“. Eigener Test aus dem Stand: oben 14 von 14 Bänken, 12 von 13 Autos, 14 von 14 Mauern; unten 0 von 14, 0 von 14, 0 von 14. Mit dem echten Springen-Knopf: Parkbank bei −193/−2 → Katze sitzt 0,45 m höher; Bank in Lent bei −551/796 → 0,00 m. Betroffen sind 47 % der Landfläche, 1445 von 1871 geparkten Autos, 103 von 228 Parkbänken, 222 von 244 Ladenbänken und 586 von 2018 Mauern und Zäunen. Der Fehler besteht seit dem Höhenmodell (Etappe 2b, Commit `0b2501a`).
- **Auswirkung:** Sehr deutlich: Wer in die Altstadt reist, erlebt, dass Springen dort „kaputt“ ist. Auch das Laufen über niedrige Zäune fällt dort aus.
- **Vorschlag:** „Nichts gefunden“ als `null` (oder −∞) zurückgeben und an den drei Stellen in `launch` darauf prüfen statt auf `> 0`. Dazu einen Prüflauf für Sprünge unten in der Stadt, siehe Punkt zu den Prüfskripten.
- **Aufwand:** klein · **Risiko:** gering (vier Stellen, danach Sprünge oben und unten prüfen) · **Ohne Rückfrage:** ja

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

- **Was:** Im Haus, im Café und in der Schule zählt das Minispiel 3-2-1 herunter und ist dann weg. Keine Ergebnisseite, kein Hinweis.
- **Wo:** `src/game/mini.ts` (`start('hide')`, `play`, Abbruch bei `far > 60`). Drinnen ruhen die Stadtkatzen (`life.update`), die versteckte Katze ist deshalb noch die von draußen, rund 2990 m entfernt.
- **Beleg:** In allen drei Gebäuden nachgestellt: etwa 0,3 s nach dem Herunterzählen ist kein Spiel mehr aktiv. Gegenprobe draußen: läuft normal, versteckte Katze 20,7 m entfernt.
- **Auswirkung:** Der Spieler glaubt, das Spiel sei abgestürzt.
- **Vorschlag:** Ist die Katze drinnen, wie bei „zu hoch“ oder „im Wasser“ zum üblichen Startplatz im Park gehen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 4. Kein Internet beim Nachladen: grüne Wiese statt Stadt, kein Hinweis

*Spielfehler · Fehler*

- **Was:** Fällt das Netz aus, bevor die App alles gespeichert hat, „gelingt“ eine Schnellreise trotzdem. Die Katze steht dann auf leerem Boden zwischen glatten Klötzen. Das Spiel fragt die fehlenden Teile in jedem Bild neu an.
- **Wo:** `src/world/city.ts` (`fetch`, `update`): Eine misslungene Kachel wird sofort wieder auf „nicht geladen“ gesetzt, ohne Wartezeit und ohne Meldung.
- **Beleg:** Kacheln gesperrt, Schnellreise zum Hauptplatz: 94 Anfragen in 12 s und 146 in 20 s bei nur etwa 5 Bildern je Sekunde, bis zu 27 je Kachel. Auf einem echten Handy mit 60 Bildern wären es entsprechend mehr. Kommt das Netz zurück, steht in Chrome nach 9 s alles da.
- **Auswirkung:** Betrifft den ersten Besuch unterwegs (Zug, Funkloch) und den privaten Link ohne App. Dazu unnötiger Akku- und Datenverbrauch.
- **Vorschlag:** Nach einem Fehlversuch mit wachsender Pause neu versuchen (1, 2, 4 … höchstens 15 s) und die vorhandene kurze Meldung nutzen: „Keine Verbindung, Stadt lädt weiter, sobald das Netz da ist.“ (drei Sprachen).
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 5. Geschichtentext schließt nach 14 Sekunden und kommt nie wieder

*Spielfehler · Verbesserung*

- **Was:** Was die Katzen erzählen, steht 14 s im Bild und verschwindet dann von selbst. Danach gibt es keine Möglichkeit, es noch einmal zu lesen, nur das kurze Ziel bleibt.
- **Wo:** `src/game/story.ts:64` (`talk = 14`) und `:130`.
- **Beleg:** Im Spiel gemessen: Text mit 22 Wörtern stand 14,1 s. Danach bietet dieselbe Stelle keine Taste mehr an, die Seite „Geschichte“ zeigt nur das Ziel. Der längste Stationstext hat 27 Wörter, für ihn bräuchte man rund 116 Wörter je Minute.
- **Auswirkung:** Leseanfänger und Kinder verpassen den Zusammenhang der Geschichte.
- **Vorschlag:** Text stehen lassen, bis man ihn schließt oder weiter als 14 m weggeht (diese Regel gibt es schon). Zusätzlich auf der Seite „Geschichte“ statt nur des Ziels auch den letzten Text zeigen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 6. Kurze Meldungen überschreiben einander

*Spielfehler · Fehler*

- **Was:** Es gibt nur eine Meldungszeile. Kommen zwei Meldungen zugleich, sieht man nur die zweite.
- **Wo:** `src/game/quests.ts:30–31` (`note`, `got`), `src/game/progress.ts:19` (`add`), `src/game/nooks.ts` (`find`).
- **Beleg:** Beim Wettlauf mit einer Stadtkatze stand am Ende nur „New title: Backyard Cat“. Ob man gewonnen oder verloren hat, erfuhr man nicht, weil der neue Titel die Ergebniszeile ersetzt hat. Dasselbe passiert beim letzten Fundstück und beim Erreichen eines Aufgabenziels (zwei `note`-Aufrufe direkt nacheinander).
- **Auswirkung:** Gerade bei schönen Momenten (neuer Titel, Aufgabe geschafft) fehlt die Hälfte.
- **Vorschlag:** Meldungen nacheinander zeigen: kleine Warteschlange, höchstens drei, je rund 2 s.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** ja

### 7. Wettlauf mit Stadtkatzen ist selten zu gewinnen

*Spielfehler · Geschmackssache*

- **Was:** Selbst mit voller Geschwindigkeit und auf der idealen Linie verliert man die meisten Läufe.
- **Wo:** `src/game/mini.ts:93` (`5.2 + Math.random() * 0.95` m/s für die andere Katze, die Spielerkatze schafft 6,2 m/s).
- **Beleg:** Automatischer Läufer auf der idealen Linie: 1 von 3 und 2 von 6 gewonnen, im vorhandenen Prüfskript 0 von 3. Kleine Stichprobe.
- **Auswirkung:** Für Kinder eher frustrierend. Es gibt aber auch bei einer Niederlage 10 Punkte.
- **Vorschlag:** Tempo der anderen Katze auf 4,8 bis 5,6 m/s senken, dann sollte ein guter Lauf meist reichen.
- **Aufwand:** klein · **Risiko:** gering · **Ohne Rückfrage:** nein, Geschmackssache

## Gut, so lassen

- **Geschichten:** Alle drei lassen sich vom ersten bis zum letzten Schritt durchspielen, auch ganz zu Fuß (Wege 3211 m, 2729 m und 247 m ohne Hängenbleiben).
- **Minispiele:** Alle elf Spielarten laufen von Anfang bis Ergebnis durch, Bestwerte werden gespeichert.
- **Aufgaben:** alle 24 goldenen Pfoten, 8 Orte, 12 Fundstücke und 10 Infotafeln sind erreichbar.
- **Bewegung:** in rund 20 Minuten Zufallslauf durch das ganze Gebiet kein Steckenbleiben, kein Versinken, nie im Haus. Ausstieg aus dem Wasser an 60 von 60 Stellen.
- **Klettern:** 35 von 35 Bäumen bis oben, 78 von 78 gezielten Sprüngen vom Baum getroffen, auch unten in der Stadt 21 von 22 Bäumen.
- **Verkehr:** kein einziger Treffer der Katze, keine Fahrzeuge ineinander, keine Staus.
- **Speichern:** übersteht App-Wechsel, defekte Spielstände und den Verlust des Grafikkontexts.
- **Fotomodus und Teilen:** alle Werkzeuge, Rahmen, Speichern, Teilen und die Ersatzwege funktionieren.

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
