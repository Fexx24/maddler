# maddler

Ein atmosphärisches Puzzle-Metroidvania im Browser. Du bist Nim, der letzte Tropfen, der sich noch zwischen
**Wasser, Eis und Dampf** verwandeln kann. Dein Gegner ist **Maddler** (Matter + Riddle), der in Rätseln spricht.

## Starten

```sh
npm install
npm run dev      # Entwicklung
npm test         # Tests, inklusive Lösbarkeit aller Räume
npm run build    # fertige Version in dist/
```

## Steuerung

| | Tastatur | Touch | Controller |
|---|---|---|---|
| Bewegen, springen | A/D oder Pfeile, Leertaste | Tasten links, große Taste rechts | Stick, A |
| Wasser / Eis / Dampf | 1 / 2 / 3 oder J / K / L | drei Symbole | X / B / Y |
| Fähigkeit der Gestalt | dieselbe Zahl noch einmal | dasselbe Symbol noch einmal | dieselbe Taste noch einmal |
| Tauchen, Eisschlag | S | Pfeil nach unten | Stick runter |
| Lesen, handeln | E | eingeblendete Taste | R1 |
| Zurück zum Speicherpunkt | R | Menü | Select |
| Menü, Karten | Esc | Menütaste | Start |
| Landkarte | M | Menü | Menü |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/core` | Spiellogik ohne Grafik: Physik, Zustände, Fortschritt. Alle Zahlenwerte in `tuning.ts` |
| `src/data` | Karten, Gewänder (`skins.ts`), Ware der Sammlerin (`shop.ts`) und alle Texte (Deutsch und Englisch) |
| `src/rooms` | Die Räume im Format des Editors [Tiled](https://www.mapeditor.org) |
| `src/game` | Darstellung mit Phaser. `paint.ts` malt alle Hintergründe per Code |
| `src/ui` | Menüs, Steuerung, Ton, Speichern |
| `tests` | Der Solver in `solver.ts` spielt jeden Raum mit echten Eingaben durch |

## Räume bauen

`src/rooms/maddler.world` in Tiled öffnen. Räume, die sich berühren, sind automatisch verbunden, wenn die Öffnungen
am Rand zusammenpassen.

- **Kapitel 1** ist von Hand gebaut. Neue Räume brauchen eigene Fälle in `tests/solvable.test.ts`.
- **Kapitel 2 bis 5** entstehen aus `tools/sea.py`, `glacier.py`, `clouds.py` und `question.py`. `python3 tools/rooms.py`
  schreibt sie neu und überschreibt dabei Änderungen aus Tiled. `--show raum` zeigt einen Raum als Text.
- Den Lösungsweg jedes Kapitels beschreibt `tests/routes.ts`. `node tools/play.mjs route sea` nimmt ihn neu auf, die Tests
  spielen die Aufnahme nach. `node tools/play.mjs try raum x,y ziel ...` probiert einzelne Stellen aus.
- `tests/stranded.test.ts` sucht von jeder begehbaren Stelle einen Ausweg. Für einzelne Räume:
  `ROOMS=hafen,mole npx vitest run tests/stranded.test.ts`
- `node tools/play.mjs traps sea 0 4` geht weiter: Es probiert in jedem Kapitel viele Zustände aus (Kisten verschoben, Hebel
  umgelegt, gescheitert, zurückgesetzt) und meldet Stellen ohne Ausweg. `traps again datei 20 0 4` sieht sich Funde länger an.

Kacheln: fest, Gitter (nur Eis steht darauf), Dornen (nur für Wasser tödlich), brüchig (bricht unter fallendem Eis),
gesprungen (nur mit Eisschlag), Wasser, lose Wand (nur mit Gleitstoß), Wolke (trägt nur Wasser und Kisten),
Rohr (nur für Dampf, kühlt darin nicht ab), Schleier (sieht aus wie Fels, Nim kann hinein: eine verborgene Kammer).

Schalter heißen im Raum nach ihrem Namen, für das ganze Kapitel nach dem Muster `sea:tide`. Fast jedes Objekt kann
`when` tragen und ist dann nur aktiv, wenn der Schalter an ist (`!name`: wenn er aus ist).

| Objekt (`type`) | Eigenschaften |
|---|---|
| `start`, `well`, `coin`, `fire`, `shop` | keine. `well` ist ein Speicherpunkt |
| `door` | `needs`: Namen der Schalter, mit Komma getrennt |
| `plate` (Eis, Kisten, Blöcke) | `time`: Sekunden an, `hold`: nur solange etwas darauf liegt, ohne beides dauerhaft. Der Objektname ist der Schaltername |
| `wheel` | `form`: `water`, `steam` oder `any`, `time` wie oben |
| `lever` | `flag`: Schalter, der bei jeder Berührung umspringt. `again`: beim Betreten des Raums wieder aus |
| `latch` | unsichtbar hinter einer Tür: Wer durch die offene Tür kommt, lässt sie dauerhaft offen. Der Name steht in `needs` der Tür |
| `nimling` | ein verlorener kleiner Tropfen, vier in jedem Kapitel. Wer alle findet, bekommt das Gewand `source` |
| `zone` | `kind`: `heat` oder `cold` |
| `wind`, `current` | `x`, `y`: Stärke in Pixeln pro Sekunde, `current` wirkt nur im Wasser |
| `tide` | Wasser, das steigt und fällt: `low`, `high` in Kacheln, `full`: Schalter für Flut |
| `crate`, `stone`, `block` | Kiste (schwimmt), Fels (nur mit Gleitstoß), Eisblock (gleitet, schmilzt) |
| `sponge` | `tall`: Höhe in nassem Zustand |
| `lift` | `needs`, `dx`, `dy`: Weg in Kacheln, `speed`. Kommt von selbst zu Nim und fährt los, wenn er daraufsteht. Mit `needs` erst, wenn der Schalter an ist |
| `sun`, `mirror`, `glass`, `lens` | Lichtquelle mit `dir`, schiebbarer und fester Spiegel mit `turn`, Ziel des Strahls |
| `lake` | gefrorener See, taut mit `needs` |
| `bolt`, `drifter` | Blitz (`period`, `on`, `offset`), stechendes Licht (`dx`, `dy`, `period`) |
| `chest` | `card`, `coins` oder `slot` (zusätzliche Fassung für Karten) |
| `ability` | `ability`: `stomp`, `jet`, `ram` oder `hover` |
| `tablet`, `voice` | `key`: Schlüssel in `src/data/text.ts` |
| `arena`, `orb`, `duel`, `memory` | Begegnungen mit Maddler und Ende eines Kapitels |

## Die Sammlerin

Jedes Stück in `src/data/shop.ts` hat einen Preis und die Zahl der Kapitel, nach denen sie es mitbringt (`after`). Tests prüfen, dass sie nie ausverkauft ist, bevor das letzte Kapitel gelöst ist, und dass alle Münzen des Spiels zusammen für alles reichen. Spielt man ein Kapitel noch einmal, liegen seine Münzen wieder da.

## Der letzte Kampf

`src/core/duel.ts` enthält alles: die vier Phasen (`PHASES`), die Plätze im Raum (`SPOTS`, passend zum Raum `frage`) und die Antworten auf die Fragen (`ANSWERS`, in der Reihenfolge von `duel.ask` in `src/data/text.ts`).
`node tools/play.mjs attacks 8 1` prüft, ob sich jeder Angriff der Phase 1 ohne Treffer überstehen lässt und wie lange das dauert.

## Maddlers Stimme

Alles, was Maddler sagt, steht in `src/data/text.ts` und ist unter `public/voice` aufgenommen. Nach einer Textänderung nimmt
`python3 tools/voice.py MODELLE` die geänderten Sätze neu auf, ein Test meldet fehlende Aufnahmen. Gesprochen wird mit
[Piper](https://github.com/rhasspy/piper)-Stimmen: Deutsch „thorsten“ (Thorsten Müller, CC0), Englisch „norman“
(LibriVox-Aufnahmen, gemeinfrei). Alles Düstere daran rechnet `tools/voice.py` dazu.

## GitHub Page

`npm run pages` baut das Spiel nach `docs/`. Diesen Ordner zeigt GitHub Pages an, die öffentliche Seite ändert sich also erst, wenn ein neuer Build darin gepusht wird.

## Als Programm und App

Beide verwenden dasselbe Spiel wie die Webseite. Zahlen und Namen der Fassung stehen in `desktop/package.json` und `mobile/android/app/build.gradle`.

- **Windows:** `cd desktop && npm install && npm run windows`. Das fertige Programm liegt danach in `desktop/out/maddler-win32-x64`. Spielstände liegen als Dateien unter `%APPDATA%/maddler/saves`, das ist auch der Ordner für die Steam Cloud.
- **Android:** `cd mobile && npm install && npm run android`. Das braucht Node 24, Java 21 und das Android SDK 37 (`ANDROID_HOME`). Die Testdatei liegt danach in `mobile/android/app/build/outputs/apk/debug`.
