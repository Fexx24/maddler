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
| Tauchen, Eisschlag | S | Pfeil nach unten | Stick runter |
| Lesen, handeln | E | eingeblendete Taste | R1 |
| Zurück zur Quelle | R | Menü | Select |
| Menü, Karten | Esc | Menütaste | Start |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/core` | Spiellogik ohne Grafik: Physik, Zustände, Fortschritt. Alle Zahlenwerte in `tuning.ts` |
| `src/data` | Karten, Shop und alle Texte (Deutsch und Englisch) |
| `src/rooms` | Die Räume im Format des Editors [Tiled](https://www.mapeditor.org) |
| `src/game` | Darstellung mit Phaser. `paint.ts` malt alle Hintergründe per Code |
| `src/ui` | Menüs, Steuerung, Ton, Speichern |
| `tests` | Der Solver in `solver.ts` spielt jeden Raum mit echten Eingaben durch |

## Räume bauen

`src/rooms/maddler.world` in Tiled öffnen. Räume, die sich berühren, sind automatisch verbunden, wenn die Öffnungen
am Rand zusammenpassen. Nach dem Speichern zeigt `npm test`, ob noch alles lösbar ist.
Neue Räume brauchen eigene Fälle in `tests/solvable.test.ts`.

Kacheln: fest, Gitter (nur Eis steht darauf), Dornen (nur für Wasser tödlich), brüchig (bricht unter fallendem Eis),
gesprungen (nur mit Eisschlag), Wasser.

| Objekt (`type`) | Eigenschaften |
|---|---|
| `start`, `well`, `coin`, `fire`, `shop` | keine |
| `door` | `needs`: Namen der Schalter, mit Komma getrennt |
| `plate` (Eis) | `time`: Sekunden offen, ohne Angabe dauerhaft. Der Objektname ist der Schaltername |
| `wheel` | `form`: `water`, `steam` oder `any`, `time` wie oben |
| `zone` | `kind`: `heat` oder `cold` |
| `wind` | `x`, `y`: Stärke in Pixeln pro Sekunde |
| `chest` | `card`, `coins` oder `spark` (dauerhafter Funke) |
| `ability` | `ability`: `stomp` |
| `tablet`, `voice` | `key`: Schlüssel in `src/data/text.ts` |
| `arena`, `orb` | Begegnung mit Maddler, `index` ist die Nummer des Rätsels |

## GitHub Page

`npm run pages` baut das Spiel nach `docs/`. Diesen Ordner zeigt GitHub Pages an, die öffentliche Seite ändert sich also erst, wenn ein neuer Build darin gepusht wird.
