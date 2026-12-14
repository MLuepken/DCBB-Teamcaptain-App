# DC.BB.NBG

App der **DC Board Bros NBG**: anstehende Spiele, Einschätzung zum Gegner, Mannschafts-Kennzahlen, Setzlisten-Planung mit Siegchancen und ein Checkout Trainer.
Statische Web-App (PWA): kein Login, kein Server, kein Tracking. Auf Android installierbar und offline nutzbar.

## Für die Captains

1. Link in **Chrome** öffnen.
2. Menü **⋮ → „Zum Startbildschirm hinzufügen“** (oder „App installieren“).
3. Danach startet die App wie eine normale App, auch ohne Internet (mit dem zuletzt geladenen Datenstand).

Beim ersten Öffnen fragt die App nach dem **Zugangscode** (bekommst du von Marco). Auf jedem Handy nur einmal nötig.

Die Setzlisten-Planung wird nur **auf dem eigenen Handy** gespeichert. Die gemeinsamen Daten ändert nur Marco.

## Bereiche

- **Spiele:** anstehende und vergangene Spiele mit beiden Vereinslogos. Ein Tipp auf ein Spiel öffnet Einschätzung, Vergleich und Setzliste.
- **Mannschaften:** Kennzahlen, Bestleistungen (180er, Highscores, Finishes, Shortgames), Spieler mit aufklappbaren Details, Doppel und Setzlisten.
- **Duell:** zwei beliebige Spieler vergleichen. Zeigt die Siegchance im Einzel (dasselbe Modell wie in der Setzliste), Kennzahlen und direkte Duelle.
- **Training:** Übersicht mit fünf Übungen (Einstellungen und Bestwerte nur auf dem eigenen Handy, läuft ohne Spielberichte und offline):
  - **Checkout-Trainer:** 10 zufällige Zahlen (41–130 oder 41–170, Double Out). Den Weg auf das Board tippen, jeder Tipp ist ein Dart; geht die Zahl nicht mit drei Darts, „Bogey“ drücken. Danach Bewertung (Richtig / Geht, aber schwach / Falsch / Zu langsam), empfohlener Weg auf dem Board (1–2–3), Begründung und Fehlwurf-Tipp.
  - **Neuer Rest:** Rest 40–350, drei Darts erscheinen nacheinander auf dem Board, neuen Rest eintippen; überworfen → „Bust“.
  - **Scoring mit Checkout:** Rest 2–170, geworfenen Score eintippen; ausgecheckt → grüner Knopf „Check“.
  - **Scoring ohne Checkout:** Anfängerübung, drei zufällige Darts, nur zusammenzählen.
  - **Stell dich:** Start mit Rest über 170 (171–280, 280–350 oder 171–350), Aufnahmen eintippen (Schnelltasten zählen sofort, Ziffern + ✓ = Score, Ziffern + „Rest-Score“ = neuer Rest). Bis 170 wird der Rest grün, Bogey orange; weiterspielen und auschecken erlaubt. Statistik zum ersten Übergang auf ≤ 170, optionaler Timer (10/15/20 Min.). Freies Training ohne Runde und Bestwert.
  Die ersten vier Übungen haben 10 Aufgaben pro Runde und einen Bestwert je Übung und Einstellung.
  Während einer Aufgabe passt alles auf einen Handy-Bildschirm. „‹ Zurück“ bzw. „Training beenden“ bricht die Runde ab (zählt nicht für den Bestwert).

Logos: `data/meta.json` → `logos` ordnet dem **Vereinsnamen** (Teamname ohne Buchstaben am Ende) eine Datei in `data/logos/` zu. Fehlt ein Logo, zeigt die App die Initialen.
Bestleistungen: `best` und `best_seiten` je Bericht (siehe `data/DATENPFLEGE.md`). Sie werden nur angezeigt und fließen nicht in Prognosen ein.

## Aufbau

```
index.html              Seite
css/app.css             Design (Hell/Dunkel automatisch)
js/app.js               Logik (1:1 aus dem Prototyp: Kennzahlen, Prognose, Vorschläge, Regelprüfung)
js/checkout.js          Checkout-Logik (Finish-Wege, Bewertung, Board-Geometrie) – ohne Oberfläche, testbar mit Node
js/board.js             gemeinsames Dartboard für alle Übungen (Zeichnen, Trefferpunkte mittig im Feld)
js/trainer.js           Checkout-Trainer: Einstellungen, Runde, Ergebnis
js/rechnen.js           Rechen-Übungen Neuer Rest / Scoring mit und ohne Checkout (aus dem Prototyp)
js/stelldich.js         Übung „Stell dich“ (aus dem Prototyp)
js/training.js          Bereich „Training“: Übersicht und Umschalten (#training, #training-checkout, -rest, -score, -frei, -stell)
sw.js                   Offline-Modus (bei Änderungen an App-Dateien VERSION erhöhen)
manifest.webmanifest    Installierbarkeit
data/reports.json       Spielberichte  (ID → Bericht, 12 Spiele je Bericht)
data/matches.json       Spiele mit Einschätzung
data/kader.json         Kader A–D und Festgespielte
data/meta.json          Datenstand (setzt das Skript automatisch)
scripts/dcbb_data.py    Daten prüfen und einspielen
tests/                  Abgleich mit dem Prototyp
img/, fonts/            Logo, App-Icons, Schriften (selbst gehostet)
```

Die Ansicht **Datenstand** (Link unten auf jeder Seite, `#daten`) zeigt alle Berichte mit Auffälligkeiten, den Kader und bietet einen Export im alten Format.

## Veröffentlichen (GitHub Pages)

1. Neues Repository anlegen (z. B. `dcbb-teamcaptain`) und diesen Ordner hochladen bzw. pushen.
2. Auf GitHub: **Settings → Pages → Source: „Deploy from a branch“, Branch `main`, Ordner `/ (root)`**.
3. Nach ca. 1 Minute ist die App unter `https://<benutzer>.github.io/dcbb-teamcaptain/` erreichbar. Diesen Link an die Captains schicken.

**Zugangscode:** Die App ist mit einem einfachen Code gesperrt (in `js/app.js` steht nur dessen SHA-256-Hash, `CODE_HASH`). Groß-/Kleinschreibung spielt keine Rolle. Neuen Code setzen:

```bash
echo -n "neuercode" | sha256sum
```

Den Hash in `js/app.js` bei `CODE_HASH` eintragen und in `sw.js` die `VERSION` erhöhen. Alle Geräte müssen den neuen Code dann einmal eingeben. Der Code ist **kein echter Schutz**: Wer die Adressen kennt, kann die Dateien in `data/` direkt abrufen.

Hinweis: Bei einem öffentlichen Repository sind die Daten (Spielernamen, Averages aus öffentlichen Ligaportalen) für jeden mit dem Link einsehbar. Suchmaschinen werden per `noindex` ausgeschlossen. Wer das nicht möchte: privates Repository mit GitHub Pages (kostenpflichtiger Plan) oder ein anderes Hosting.

Lokal testen: `python3 -m http.server 8000` im Ordner, dann `http://localhost:8000` öffnen.

## Neue Daten einspielen

Ablauf wie bisher: Marco lädt im Claude-Chat die Screenshots der Gegnerberichte hoch, Claude prüft sie und liefert einen **JSON-Schnipsel**. Den speichern (z. B. `neu.json`) und einspielen:

```bash
python3 scripts/dcbb_data.py add neu.json --dry-run   # nur prüfen
python3 scripts/dcbb_data.py add neu.json             # einspielen
git add data && git commit -m "Daten: Viktoria gegen Eiche Wehm" && git push
```

Nach dem Push haben alle Captains beim nächsten Öffnen der App den neuen Stand.

### Format des Schnipsels

```json
{
  "reports": {
    "rVIK6": {
      "heim": "Viktoria Darters A", "gast": "SV Eiche Wehm X Darts im Emsland B",
      "liga": "Kreisklasse", "datum": "2026-12-12",
      "_pruefung": { "ergebnis": "8:4", "legs": "28:19" },
      "games": [
        { "h": ["Vorname Nachname"], "g": ["Vorname Nachname"], "lh": 3, "lg": 1, "ah": 52.3, "ag": 47.0 },
        "… genau 12 Einträge in Spielbericht-Reihenfolge, Doppel (Spiel 5, 6, 11, 12) mit 2 Namen …"
      ]
    }
  },
  "matches": {
    "mVIKD": { "einschaetzung": { "text": "Absatz 1 …\n\nAbsatz 2 …", "stand": 7, "at": "13.12.2026" } }
  }
}
```

- **Reihenfolge der 12 Spiele:** 1–4 Einzel (H1–G1 … H4–G4), 5–6 Doppel, 7–10 Einzel (H1–G2, H2–G3, H3–G4, H4–G1), 11 HD1–GD2, 12 HD2–GD1.
- `ah`/`ag` = Average oder `null`. `h`/`g` leer (`[]`), wenn die Seite unbekannt ist.
- `_pruefung` (optional, empfohlen): Endergebnis und Legs-Summe vom Bericht – das Skript rechnet nach und lehnt bei Abweichung ab. Wird nicht gespeichert.
- Unsere Teams heißen exakt `DC Board Bros NBG A` … `D`. Gegnernamen exakt wie in den Daten, Spielernamen immer mit Vor- und Nachname.
- IDs: eigene Berichte `A07`, `B09` …, Gegnerberichte `rXXXn`, Spiele `mXXXX`.
- Ein **neues Spiel** braucht `team`, `ort` (`Heim`/`Auswärts`), `opp`, `datum`, `liga`. Bei einem vorhandenen Spiel reicht das geänderte Feld (z. B. nur `einschaetzung`).
- Ein neuer **Kader** kann als `"kader": {"teams": {"A": [...], …}, "fest": {"Name": "A"}}` mitgeschickt werden (ersetzt den alten komplett).

Ein vollständiges Beispiel liegt in `docs/beispiel_schnipsel.json`.

### Was das Skript prüft

- genau 12 Spiele, jedes mit gültigen Legs (einer genau 3, der andere 0–2)
- Einzel 1 Name, Doppel 2 verschiedene Namen; Average plausibel (10–120)
- Ergebnis und Legs-Summe gegen `_pruefung`
- Teamnamen: unsere exakt, neue Gegnernamen mit Tippfehler-Verdacht („gemeint …?“)
- Spielernamen: Tippfehler-Verdacht gegenüber bekannten Namen, eigene Spieler ohne Kader
- Duplikate: gibt es Heim–Gast schon, wird abgelehnt – **außer** im vorhandenen Bericht fehlt eine Seite (eigene Berichte enthalten oft nur unsere Spieler): dann wird sie ergänzt, sofern die Legs übereinstimmen.

Weitere Befehle:

```bash
python3 scripts/dcbb_data.py check            # alles prüfen
python3 scripts/dcbb_data.py remove mAHLB2    # z. B. das Testspiel löschen
python3 scripts/dcbb_data.py export           # alles in eine Datei (altes Exportformat)
```

## Tests

`node tests/board_test.js` prüft, dass jeder Trefferpunkt auf dem Board im richtigen Feld liegt (auch der 2. und 3. Treffer im selben Feld).

`node tests/checkout_test.js` prüft die Checkout-Logik: Finish möglich/unmöglich für 2–170 (gegen eine unabhängige Nachrechnung, Bogeys 159, 162, 163, 165, 166, 168, 169), die Abnahmefälle (170 T20 T20 Bull, 167 T20 T19 Bull, 164 T20 T18 Bull, 161 T20 T17 Bull, 160 T20 T20 D20, 100 T20 D20, 60 S20 D20, 41 S9 D16 = Richtig), Überwerfen/Rest 1/ohne Doppel und den Board-Treffer für jedes Feld.

Bewertung der Wege (`js/checkout.js`, Strafpunkte – kleiner ist besser): je Dart über der Mindestzahl +3; Doppel D16 0, D20 0,2, D8 0,6, D18/D12/D10 1, D4 1,2, sonst 2–3, Bull 2,5; Aufbau-Dart T20–T17 0, T16–T10 0,5, kleinere Triple 0,9, Einfach 0,2, Doppel/Bull als Aufbau 2,5; +1, wenn ein Triple-Aufbau im Einfach-Feld kein Finish mehr übrig lässt. „Richtig“ = höchstens 1 Punkt schlechter als der beste Weg, sonst „Geht, aber schwach“. Sicherheitsregel für Zwei-Dart-Wege: Braucht der Rest nach einem Single-Fehlwurf des Triples wieder ein Triple (90 über T18: Single 18 → 72), es gibt aber einen Zwei-Dart-Weg, bei dem dann noch Single + Doppel bleibt (90 über T20: Single 20 → 70 → 20 Bull), ist der unsichere Weg „Geht, aber schwach“ und der sichere „Richtig“. So: 90 T20 D15, 88 T20 D14 oder T18 D17. Ausnahme: Ein Weg, der mit **25 oder Bull startet**, ist immer „Richtig“, wenn der Rest danach gut gespielt ist (z. B. 132 Bull Bull D16, 92 25 T17 D8).

`tests/compare_prototype.js` vergleicht die App mit dem Prototyp (gleiche Eingaben → gleiche Setzlisten, Prognosen und Regelprüfung) in 6 Szenarien: Heim-Maximin (mit und ohne Einschränkungen), Gast-Vorschlag, Wechsel-Vorschlag, Aushilfe/Festspielen. Benötigt Node mit Playwright; der Prototyp muss mit einem Daten-Mock laufen (siehe Kopf der Datei).

Hinweis zur Abnahme-Stichprobe: Sebastian Reckmann hat in DCBB A **Ø 57,7** – identisch im Prototyp. Die 58,1 aus der Spezifikation entsprechen dem Stand ohne Bericht A06.
