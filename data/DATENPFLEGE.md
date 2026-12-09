# DCBB Teamcaptain – Datenformat und Regeln

## Zentrale Datenpflege

- **Neue Spielberichte werden nur im Chat „Datenpflege“ eingepflegt.** Nur dort werden Screenshots aus dem 3K-Portal hochgeladen.
- **Alle anderen Chats im Projekt** (Setzliste, Gegneranalyse, Grafiken, Festspielcheck usw.) fordern keine Screenshots an. Sie verwenden ausschließlich die Dateien im Projektwissen (`reports.json`, `matches.json`, `kader.json`, `meta.json`). Fehlt ein Spiel, kurz darauf hinweisen und auf den Chat „Datenpflege“ verweisen.
- Maßgeblich ist immer der Stand im Projektwissen (`meta.json` → `stand`).
- Vor jedem neuen Spiel schickt Marco sämtliche fehlenden Spielberichte des Gegners (Reiter „Spielbericht“ und, falls vorhanden, „Bestleistungen“). Ziel: vollständige Datenlage für das anstehende Spiel.
- **Dateien erst nach Marcos ausdrücklicher Freigabe erstellen.** Vorher gleicht Marco das Erfasste mit der Ligatabelle ab (Anzahl Spiele, Sets, Legs) – Claude rechnet die Bilanz je Team aus den Berichten nach und stellt sie gegenüber.

### Ablauf im Chat „Datenpflege“

1. Die vier Daten-Dateien und `dcbb_data.py` aus dem Projektwissen in einen Arbeitsordner kopieren (z. B. `/tmp/dcbb/`). Logos liegen nur auf GitHub (`data/logos/`), nicht im Projektwissen.
2. Jeden Screenshot genau auslesen: Heim, Gast, Liga, Datum, 12 Spiele mit Namen (Vor- und Nachname), Legs und Averages, dazu die Bestleistungen. Endergebnis und Legs-Summe als `_pruefung` mitgeben.
3. JSON-Schnipsel schreiben und prüfen: `python3 dcbb_data.py --data /tmp/dcbb add schnipsel.json --dry-run`. Bei FEHLER Screenshot erneut prüfen. Tippfehler-Verdacht bei Namen mit Marco klären. Ohne Fehler dasselbe ohne `--dry-run`, danach `check`.
4. Wenn ein Spiel genannt ist: Spiel in `matches.json` anlegen oder Einschätzung aktualisieren.
5. **Geänderte Dateien direkt ins Projektwissen schreiben** (gleicher Dateiname, alte Fassung wird ersetzt): immer `meta.json`, dazu `reports.json` und/oder `matches.json` bzw. `kader.json`. Marco muss im Projektwissen nichts mehr von Hand löschen oder hochladen.
6. Dieselben Dateien zusätzlich zum Herunterladen ausgeben und kurz zusammenfassen: neue Berichte, Gesamtzahl Berichte, Spiele, Datenstand.
7. Marco erinnern: Dateien **auf GitHub** im Ordner `data` hochladen (Add file → Upload files → Commit changes). Das bleibt Handarbeit.

## Dateien

| Datei | Inhalt |
|---|---|
| `reports.json` | Spielberichte: `{ "<id>": Bericht, … }` |
| `matches.json` | Spiele unserer Teams mit Einschätzung: `{ "<id>": Spiel, … }` |
| `kader.json` | `{"teams": {"A": [...], "B": [...], "C": [...], "D": [...]}, "fest": {"Name": "A"}}` |
| `meta.json` | `{"stand": "JJJJ-MM-TT", "hinweis": "…", "logos": {"Verein": "logos/datei.png"}}` – `stand` setzt das Skript automatisch |
| `logos/*.png` | Vereinslogos, 512 × 512 px, transparenter Hintergrund |

## Spielbericht

```json
"rVIK6": {
  "heim": "Viktoria Darters A", "gast": "SV Eiche Wehm X Darts im Emsland B",
  "liga": "Kreisklasse", "datum": "2026-12-12",
  "_pruefung": {"ergebnis": "8:4", "legs": "28:19"},
  "best_seiten": ["h", "g"],
  "best": [
    {"seite": "h", "spieler": ["Christoph Brinkhaus"], "art": "Highscore", "wert": 180, "anzahl": 1},
    {"seite": "g", "spieler": ["Felix Thien", "Fabian Walter"], "art": "Shortgame Doppel", "wert": 17, "anzahl": 1}
  ],
  "games": [
    {"h": ["Vorname Nachname"], "g": ["Vorname Nachname"], "lh": 3, "lg": 1, "ah": 52.3, "ag": 47.0},
    … genau 12 Einträge …
  ]
}
```

- `h`/`g` = Namen Heim/Gast: Einzel 1 Name, Doppel 2 Namen. Leer `[]`, wenn die Seite unbekannt ist (eigene Berichte enthalten teils nur unsere Seite).
- `lh`/`lg` = Legs (Best of 5: einer hat genau 3, der andere 0–2). `ah`/`ag` = Average oder `null`.
- `_pruefung` (optional, empfohlen): Endergebnis und Legs-Summe laut Bericht. Das Skript rechnet nach und speichert das Feld nicht.
- Teamnamen immer exakt wie in den Daten, auch wenn das Portal anders schreibt (z. B. „Heidjer DC A“ statt „Heidjer DC - A“, „VfL Rütenbrock C“ statt „VFL Rütenbrock C“). Spielernamen genau wie im Spielbericht.
- IDs: eigene Berichte `A07`, `B09`, … (fortlaufend je Team), Gegnerberichte `r` + 3 Buchstaben des Gegners + Nummer (z. B. `rVIK6`). Vorhandene IDs nicht wiederverwenden.

### Bestleistungen

- `best` = Liste der Bestleistungen, je Eintrag: `seite` (`h`/`g`), `spieler` (Liste, beim Doppel 2 Namen), `art`, `wert`, `anzahl`.
- `art`: `Highscore`, `Highfinish`, `Bullfinish`, `Shortgame`, `Shortgame Doppel` – so wie im Reiter „Bestleistungen“. Zeilen genauso übernehmen, wie sie dort stehen (zwei Zeilen „Highscore 180“ = zwei Einträge).
- `best_seiten` = Seiten, deren Bestleistungen **vollständig erfasst** sind. Steht eine Seite drin und hat keine Einträge, gab es dort keine Bestleistung. Fehlt die Seite, ist es **nicht erfasst** (unbekannt).
- Fahne im Spielbericht = in diesem Spiel gab es eine Bestleistung.
- Regel für die Erfassung:
  - Bestleistungen-Screenshot geliefert → beide Seiten vollständig: `["h", "g"]`.
  - Kein Screenshot, aber Fahnen im Bericht → das Team, um das es geht, hatte keine; die Fahnen gehören dem anderen Team. Nur die Seite des Teams eintragen, um das es geht (z. B. `"best": [], "best_seiten": ["g"]`).
  - Keine Fahnen und kein Screenshot → keine Bestleistungen: `"best": [], "best_seiten": ["h", "g"]`.
- Nachtragen für vorhandene Berichte über den Abschnitt `best` im Schnipsel (siehe unten). Ein vorhandener Bericht mit denselben Teams nimmt die Bestleistungen auch direkt aus einem neuen Bericht im Schnipsel auf.

### Reihenfolge der 12 Spiele (DVWE-Spielbericht)

| Nr | Heim | Gast |
|---|---|---|
| 1–4 | H1, H2, H3, H4 | G1, G2, G3, G4 |
| 5 | Doppel HD1 | GD1 |
| 6 | Doppel HD2 | GD2 |
| 7 | H1 | G2 |
| 8 | H2 | G3 |
| 9 | H3 | G4 |
| 10 | H4 | G1 |
| 11 | HD1 | GD2 |
| 12 | HD2 | GD1 |

Ergebnis z. B. 7:5. Sieg > 6, Remis = 6.

## Spiel (matches.json)

```json
"mVIKD": {
  "team": "D", "ort": "Auswärts", "opp": "Viktoria Darters A",
  "datum": "2026-12-18", "liga": "Kreisklasse",
  "einschaetzung": {"text": "Absatz 1 …\n\nAbsatz 2 …", "stand": 7, "at": "13.12.2026"}
}
```

- `ort`: `Heim` oder `Auswärts`. `opp` exakt wie der Teamname in den Berichten.
- `stand` = Anzahl Berichte des Gegners, `at` = Datum der Einschätzung (T.M.JJJJ).
- IDs: `m` + Kürzel des Gegners + Team (z. B. `mPOLA`); Rückspiel mit `2` (z. B. `mPOLA2`).
- Zum Aktualisieren reicht im Schnipsel das geänderte Feld, z. B. nur `einschaetzung`.

## Einschätzung – Stil

3–5 kurze Absätze Fließtext (Absätze mit Leerzeile), sachlich, keine Aufzählungen:
1. Gesamtstärke: Bilanz Siege/Remis/Niederlagen, Einzel-Average im Vergleich zu uns, Ergebnisse gegen gemeinsame Gegner („Rhede 10:2 (wir 5:7)“), ggf. direktes Duell.
2. Schlüsselspieler und Schwachstellen mit Average und Einzelbilanz, typische Positionen, wer wechselt. Auffällige Bestleistungen (180er, hohe Finishes) nennen.
3. Doppelpaarungen mit Bilanz.
4. „Tipp:“ konkret für unsere Setzliste. Als Heim: wir setzen zuerst, Hinweis auf „Gegner, mit denen wir rechnen“ abwählen. Als Gast: wir sehen die Heim-Setzliste zuerst, Wechsel-Vorschlag nutzen. Festgespielte Spieler (`kader.json` → `fest`) beachten. Am Ende eine realistische Punktzahl.
- Gegnernamen immer voll. Nur Zahlen aus den Daten. Bei dünner Datenlage kurz darauf hinweisen (z. B. „Hinweis: Das Spiel vom … fehlt noch“).

## Logos

- Ein Logo je **Verein**, gilt für alle Teams des Vereins. Verein = Teamname ohne den angehängten Buchstaben (z. B. „SV Eiche Wehm X Darts im Emsland B“ → „SV Eiche Wehm X Darts im Emsland“).
- Dateien in `data/logos/`, Name in Kleinbuchstaben mit Bindestrichen (z. B. `bw-lorup.png`), 512 × 512 px, PNG mit transparentem Hintergrund.
- Zuordnung in `meta.json` → `logos`. Zusätzlich `DVWE` für das Verbandslogo.
- „Darts im Emsland“ (Spielgemeinschaft mit Eiche Wehm, Doppel-Logo) und „Emsland-Darts“ sind zwei verschiedene Vereine.
- Neuer Gegnerverein: Logo von Marco anfordern, aufbereiten, im Schnipsel unter `logos` eintragen und die PNG-Datei zum Hochladen ausgeben (die Datei kann nicht ins Projektwissen).

## Prüfskript

```
python3 dcbb_data.py --data ORDNER check
python3 dcbb_data.py --data ORDNER add schnipsel.json [--dry-run] [--replace]
python3 dcbb_data.py --data ORDNER remove ID [ID …]
```

Schnipsel-Abschnitte: `reports`, `matches`, `kader`, `best` (Bestleistungen nach Bericht-ID: `{"rXYZ1": {"best": [...], "best_seiten": ["h"]}}`), `logos` (`{"Verein": "logos/datei.png"}`).

Prüft: 12 Spiele, gültige Legs, Namenanzahl, plausible Averages, Ergebnis/Legs gegen `_pruefung`, exakte Teamnamen, Tippfehler-Verdacht bei Namen, Duplikate (ergänzt fehlende Gegnerseite in eigenen Berichten), Bestleistungen (Art, Wert, Seite, Spieler im Bericht), Logos (Datei vorhanden, Verein ohne Logo). Bei FEHLER wird nichts gespeichert.

## Regeln der App (zur Info)

- Spieler-Ø = Mittel der Einzel-Averages aller Berichte (Doppel zählen nicht).
- Aushelfen nur in höheren Teams (A > B > C > D); 3. Einsatz in höheren Teams = festgespielt. Stammteam aus `kader.json`, `fest` hat Vorrang. Wird ein Spieler festgespielt, in `kader.json` unter `fest` eintragen.
- Bestleistungen und Logos liest die App noch nicht; die Anzeige wird später ergänzt.
