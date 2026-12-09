#!/usr/bin/env python3
"""Datenpflege für die DCBB Teamcaptain-App.

Befehle (aus dem Projektordner aufrufen):

  python3 scripts/dcbb_data.py check
      Prüft alle Dateien in data/. Fehler -> Exit-Code 1.

  python3 scripts/dcbb_data.py add schnipsel.json [--dry-run] [--replace]
      Spielt einen JSON-Schnipsel ein (Format siehe DATENPFLEGE.md):
        {"reports": {"rXYZ1": {...}}, "matches": {"mXYZ": {...}}, "kader": {...},
         "best": {"rXYZ1": {"best": [...], "best_seiten": ["h", "g"]}},
         "logos": {"Vereinsname": "logos/datei.png"}}
      Jeder Bericht wird geprüft (12 Spiele, gültige Legs, Namenanzahl,
      optional "_pruefung": {"ergebnis": "7:5", "legs": "25:18"}).
      Gibt es denselben Bericht (Heim/Gast) schon und fehlt dort eine Seite,
      wird die fehlende Seite ergänzt (eigene Berichte enthalten oft nur unsere Spieler).
      Bestleistungen im Schnipsel werden dabei ebenfalls übernommen.
      "best" trägt Bestleistungen in vorhandene Berichte nach (nach ID).
      --dry-run zeigt nur, was passieren würde. --replace überschreibt vorhandene IDs.

  python3 scripts/dcbb_data.py remove ID [ID ...]
      Löscht Berichte oder Spiele (z. B. das Testspiel mAHLB2).

  python3 scripts/dcbb_data.py export [datei.json]
      Schreibt alles in eine Datei im Format von dcbb_daten_export.json.

  python3 scripts/dcbb_data.py import dcbb_daten_export.json
      Ersetzt den kompletten Datenbestand durch einen Export (Vorsicht).

  Anderer Datenordner (z. B. im Claude-Chat):  --data ORDNER  vor dem Befehl, z. B.
  python3 dcbb_data.py --data /tmp/dcbb check
"""
import argparse
import datetime as dt
import difflib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"  # mit --data ORDNER änderbar (z. B. im Claude-Chat)
CLUB = "DC Board Bros NBG"
OUR_TEAMS = [f"{CLUB} {t}" for t in "ABCD"]
DOUBLES = {4, 5, 10, 11}
LIGEN_HINT = ["Bezirksklasse", "Kreisliga", "Kreisklasse"]
BEST_ARTEN = ["Highscore", "Highfinish", "Bullfinish", "Shortgame", "Shortgame Doppel"]


# ---------------------------------------------------------------- Laden/Speichern
def load():
    def rd(name, default):
        p = DATA / f"{name}.json"
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default
    return {
        "reports": rd("reports", {}),
        "matches": rd("matches", {}),
        "kader": rd("kader", {"teams": {t: [] for t in "ABCD"}, "fest": {}}),
        "meta": rd("meta", {}),
    }


def j(v):
    return json.dumps(v, ensure_ascii=False)


def dump_reports(reports):
    """Ein Spiel bzw. eine Bestleistung pro Zeile – gut lesbare Diffs im Repository."""
    out = ["{"]
    items = list(reports.items())
    for n, (rid, r) in enumerate(items):
        out.append(f" {j(rid)}: {{")
        keys = [k for k in r if k not in ("games", "best")]
        for k in keys:
            out.append(f"  {j(k)}: {j(r[k])},")
        if "best" in r:
            bs = r["best"]
            if not bs:
                out.append('  "best": [],')
            else:
                out.append('  "best": [')
                for i, b in enumerate(bs):
                    out.append("   " + j(b) + ("," if i < len(bs) - 1 else ""))
                out.append("  ],")
        out.append('  "games": [')
        gs = r.get("games", [])
        for i, g in enumerate(gs):
            out.append("   " + j(g) + ("," if i < len(gs) - 1 else ""))
        out.append("  ]")
        out.append(" }" + ("," if n < len(items) - 1 else ""))
    out.append("}")
    return "\n".join(out) + "\n"


def save(db, touch=True):
    if touch:
        db["meta"]["stand"] = dt.date.today().isoformat()
        db["meta"]["hinweis"] = f"DCBB Teamcaptain-App, Stand {dt.date.today().strftime('%d.%m.%Y')}"
    (DATA / "reports.json").write_text(dump_reports(db["reports"]), encoding="utf-8")
    for name in ("matches", "kader", "meta"):
        (DATA / f"{name}.json").write_text(json.dumps(db[name], ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


# ---------------------------------------------------------------- Prüfungen
class Log:
    def __init__(self):
        self.err, self.warn = [], []

    def e(self, m):
        self.err.append(m)

    def w(self, m):
        self.warn.append(m)

    def show(self):
        for m in self.err:
            print("  FEHLER  ", m)
        for m in self.warn:
            print("  Hinweis ", m)


def is_ours(team):
    return team in OUR_TEAMS


def club_of(team):
    """Verein = Teamname ohne angehängten Buchstaben (A, B, C, D …)."""
    return re.sub(r"\s+[A-Z]$", "", team)


def legs_ok(a, b):
    return isinstance(a, int) and isinstance(b, int) and max(a, b) == 3 and 0 <= min(a, b) < 3


def check_best(rid, r, log):
    """Bestleistungen: Liste von {seite, spieler, art, wert, anzahl}; best_seiten = vollständig erfasste Seiten."""
    p = f"Bericht {rid}:"
    if "best" not in r and "best_seiten" not in r:
        return
    bs, sides = r.get("best", []), r.get("best_seiten", [])
    if not isinstance(sides, list) or any(s not in ("h", "g") for s in sides) or len(set(sides)) != len(sides):
        log.e(f"{p} best_seiten muss eine Liste aus 'h' und/oder 'g' sein.")
        return
    if not isinstance(bs, list):
        log.e(f"{p} best muss eine Liste sein.")
        return
    names = {"h": set(), "g": set()}
    for g in r.get("games", []):
        for s in ("h", "g"):
            names[s].update(g.get(s, []))
    for i, b in enumerate(bs):
        q = f"{p} Bestleistung {i + 1}:"
        if not isinstance(b, dict):
            log.e(f"{q} muss ein Objekt sein.")
            continue
        if b.get("seite") not in ("h", "g"):
            log.e(f"{q} seite muss 'h' oder 'g' sein.")
            continue
        if b["seite"] not in sides:
            log.e(f"{q} Seite '{b['seite']}' steht nicht in best_seiten.")
        sp = b.get("spieler")
        if not isinstance(sp, list) or not sp or not all(isinstance(n, str) and n.strip() for n in sp):
            log.e(f"{q} spieler muss eine Liste mit Namen sein.")
            continue
        if b.get("art") not in BEST_ARTEN:
            log.e(f"{q} art '{b.get('art')}' unbekannt (erlaubt: {', '.join(BEST_ARTEN)}).")
        if b.get("art") == "Shortgame Doppel" and len(sp) != 2:
            log.e(f"{q} Shortgame Doppel braucht 2 Spieler.")
        if not isinstance(b.get("wert"), int) or b["wert"] <= 0:
            log.e(f"{q} wert muss eine positive Zahl sein.")
        if not isinstance(b.get("anzahl", 1), int) or b.get("anzahl", 1) < 1:
            log.e(f"{q} anzahl muss mindestens 1 sein.")
        for n in sp:
            if names[b["seite"]] and n not in names[b["seite"]]:
                log.w(f"{q} '{n}' spielt in diesem Bericht nicht auf Seite {b['seite']}.")


def check_report(rid, r, log, known_teams=None):
    p = f"Bericht {rid}:"
    for k in ("heim", "gast", "liga", "datum", "games"):
        if k not in r:
            log.e(f"{p} Feld '{k}' fehlt.")
    if log.err and any(m.startswith(p) for m in log.err):
        return
    for side in ("heim", "gast"):
        t = r[side]
        if not t or not isinstance(t, str):
            log.e(f"{p} {side} ist leer.")
        elif "board bros" in t.lower() and not is_ours(t):
            log.e(f"{p} {side} '{t}' – unsere Teams heißen exakt '{CLUB} A' … 'D'.")
        elif known_teams is not None and t not in known_teams and not is_ours(t):
            near = difflib.get_close_matches(t, known_teams, n=1, cutoff=0.8)
            if near:
                log.w(f"{p} Team '{t}' ist neu – gemeint '{near[0]}'?")
    if r["heim"] == r["gast"]:
        log.e(f"{p} Heim und Gast sind gleich.")
    if r["datum"] and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["datum"]):
        log.e(f"{p} Datum '{r['datum']}' bitte als JJJJ-MM-TT oder leer.")
    if r["liga"] not in LIGEN_HINT:
        log.w(f"{p} Liga '{r['liga']}' ist ungewöhnlich.")
    gs = r["games"]
    if not isinstance(gs, list) or len(gs) != 12:
        log.e(f"{p} {len(gs) if isinstance(gs, list) else '?'} statt 12 Spiele.")
        return
    for i, g in enumerate(gs):
        q = f"{p} Spiel {i + 1}:"
        for k in ("h", "g", "lh", "lg", "ah", "ag"):
            if k not in g:
                log.e(f"{q} Feld '{k}' fehlt.")
                break
        else:
            if not legs_ok(g["lh"], g["lg"]):
                log.e(f"{q} Legs {g['lh']}:{g['lg']} ungültig (einer muss genau 3 haben, der andere 0–2).")
            need = 2 if i in DOUBLES else 1
            for s, lab in (("h", "Heim"), ("g", "Gast")):
                names = g[s]
                if not isinstance(names, list):
                    log.e(f"{q} {lab}-Namen müssen eine Liste sein.")
                    continue
                if names and len(names) != need:
                    log.e(f"{q} {lab}: {len(names)} Namen, erwartet {need} ({'Doppel' if need == 2 else 'Einzel'}).")
                for n in names:
                    if not isinstance(n, str) or not n.strip():
                        log.e(f"{q} {lab}: leerer Name.")
                    elif len(n.split()) < 2:
                        log.w(f"{q} {lab}: '{n}' – bitte Vor- und Nachname.")
                if need == 2 and len(names) == 2 and names[0] == names[1]:
                    log.e(f"{q} {lab}: gleicher Spieler zweimal im Doppel.")
                a = g["a" + s]
                if a is not None and not (isinstance(a, (int, float)) and 10 <= a <= 120):
                    log.e(f"{q} {lab}-Average {a!r} unplausibel (null oder Zahl 10–120).")
                if a is not None and not names:
                    log.w(f"{q} {lab}-Average ohne Spielername.")
    # Positionsregeln je Seite (nur wenn vollständig erfasst)
    for s, lab in (("h", "Heim"), ("g", "Gast")):
        if not all(gs[i][s] for i in range(12)):
            continue
        up = [gs[i][s][0] for i in range(4)]
        lo = [gs[i][s][0] for i in range(6, 10)]
        if s == "g":  # Gast rotiert unten: Spiel 7..10 = G2,G3,G4,G1
            lo = [lo[3], lo[0], lo[1], lo[2]]
        for k in range(4):
            if lo[k] != up[k] and lo[k] in up:
                log.w(f"{p} {lab}: {lo[k]} spielt unten auf einer anderen Position als oben – bitte Reihenfolge prüfen.")
    hs = sum(1 for g in gs if isinstance(g.get("lh"), int) and isinstance(g.get("lg"), int) and g["lh"] > g["lg"])
    pr = r.get("_pruefung")
    if pr:
        if "ergebnis" in pr:
            want = pr["ergebnis"].replace(" ", "")
            got = f"{hs}:{12 - hs}"
            if want != got:
                log.e(f"{p} Ergebnis laut Bericht {want}, aus den Spielen {got}.")
        if "legs" in pr:
            lh = sum(g["lh"] for g in gs if isinstance(g.get("lh"), int))
            lg = sum(g["lg"] for g in gs if isinstance(g.get("lg"), int))
            want = pr["legs"].replace(" ", "")
            if want != f"{lh}:{lg}":
                log.e(f"{p} Legs laut Bericht {want}, aus den Spielen {lh}:{lg}.")
    check_best(rid, r, log)


def check_match(mid, m, db, log):
    p = f"Spiel {mid}:"
    if m.get("team") not in list("ABCD"):
        log.e(f"{p} team muss A, B, C oder D sein.")
    if m.get("ort") not in ("Heim", "Auswärts"):
        log.e(f"{p} ort muss 'Heim' oder 'Auswärts' sein.")
    if not m.get("opp"):
        log.e(f"{p} Gegner (opp) fehlt.")
    d = m.get("datum", "")
    if d and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d):
        log.e(f"{p} Datum '{d}' bitte als JJJJ-MM-TT.")
    if not d:
        log.w(f"{p} kein Datum.")
    opp = m.get("opp", "")
    n = sum(1 for r in db["reports"].values() if opp in (r["heim"], r["gast"]))
    if opp and n == 0:
        teams = sorted({t for r in db["reports"].values() for t in (r["heim"], r["gast"])})
        near = difflib.get_close_matches(opp, teams, n=1, cutoff=0.7)
        log.w(f"{p} keine Berichte von '{opp}'" + (f" – gemeint '{near[0]}'?" if near else "."))
    e = m.get("einschaetzung")
    if e is not None:
        if not isinstance(e, dict) or not e.get("text"):
            log.e(f"{p} einschaetzung braucht ein Feld 'text'.")


def check_logos(db, log):
    logos = db["meta"].get("logos")
    if logos is None:
        return
    if not isinstance(logos, dict):
        log.e("meta.json: logos muss ein Objekt {Verein: Datei} sein.")
        return
    for club, f in logos.items():
        if not isinstance(f, str) or not f.startswith("logos/") or not f.endswith(".png"):
            log.e(f"Logo {club}: Pfad '{f}' bitte als logos/name.png.")
        elif not (DATA / f).exists():
            log.w(f"Logo {club}: Datei {f} fehlt im Datenordner.")
    clubs = {club_of(t) for r in db["reports"].values() for t in (r["heim"], r["gast"])}
    for c in sorted(clubs - set(logos)):
        log.w(f"Kein Logo für Verein '{c}'.")


def check_names(db, rid, r, log):
    """Warnt bei neuen Namen, die einem vorhandenen sehr ähnlich sind (Tippfehler)."""
    known = {}
    for oid, o in db["reports"].items():
        if oid == rid:
            continue
        for g in o["games"]:
            for s, team in (("h", o["heim"]), ("g", o["gast"])):
                for n in g[s]:
                    known.setdefault(team, set()).add(n)
    kader = {n for t in db["kader"]["teams"].values() for n in t}
    for g in r["games"]:
        for s, team in (("h", r["heim"]), ("g", r["gast"])):
            pool = (known.get(team, set()) | (kader if is_ours(team) else set()))
            for n in g[s]:
                if n in pool:
                    continue
                near = difflib.get_close_matches(n, list(pool), n=1, cutoff=0.82)
                if near:
                    log.w(f"Bericht {rid}: '{n}' ({team}) ist neu – Tippfehler für '{near[0]}'?")
                elif is_ours(team) and n not in kader:
                    log.w(f"Bericht {rid}: '{n}' steht in keinem Kader.")


def check_all(db):
    log = Log()
    teams = None
    for rid, r in db["reports"].items():
        check_report(rid, r, log, teams)
    seen = {}
    for rid, r in db["reports"].items():
        k = (r["heim"], r["gast"], r.get("datum") or "")
        if k in seen:
            log.w(f"Bericht {rid} und {seen[k]}: gleiche Paarung {r['heim']} – {r['gast']} (Duplikat? Rückspiel ohne Datum?).")
        seen[k] = rid
    for mid, m in db["matches"].items():
        check_match(mid, m, db, log)
    k = db["kader"]
    allk = [n for t in "ABCD" for n in k.get("teams", {}).get(t, [])]
    dup = {n for n in allk if allk.count(n) > 1}
    for n in sorted(dup):
        log.e(f"Kader: {n} steht in mehreren Teams.")
    for n, t in k.get("fest", {}).items():
        if t not in list("ABCD"):
            log.e(f"Kader: festgespielt '{n}' = '{t}' – Team muss A–D sein.")
    check_logos(db, log)
    return log


# ---------------------------------------------------------------- Zusammenführen
def find_same(db, r, rid):
    for oid, o in db["reports"].items():
        if oid != rid and o["heim"] == r["heim"] and o["gast"] == r["gast"] and (
                not o.get("datum") or not r.get("datum") or o["datum"] == r["datum"]):
            return oid, o
    return None, None


def merge_best(old, new):
    """Übernimmt Bestleistungen der Seiten, die in new vollständig erfasst sind. Gibt True zurück, wenn sich etwas ändert."""
    if "best" not in new and "best_seiten" not in new:
        return False
    sides = list(new.get("best_seiten", []))
    keep = [b for b in old.get("best", []) if b["seite"] not in sides]
    add = [b for b in new.get("best", []) if b["seite"] in sides]
    best = keep + add
    seiten = sorted(set(old.get("best_seiten", [])) | set(sides), key="hg".index)
    changed = best != old.get("best") or seiten != old.get("best_seiten")
    old["best"], old["best_seiten"] = best, seiten
    return changed


def merge(old, new, log, oid):
    """Ergänzt in old die Seite, die dort fehlt. Legs müssen übereinstimmen."""
    for i, (a, b) in enumerate(zip(old["games"], new["games"])):
        if (a["lh"], a["lg"]) != (b["lh"], b["lg"]):
            log.e(f"Zusammenführen mit {oid}: Spiel {i + 1} Legs {a['lh']}:{a['lg']} vs {b['lh']}:{b['lg']} – passt nicht.")
    if log.err:
        return None
    out = json.loads(json.dumps(old))
    filled = 0
    for a, b in zip(out["games"], new["games"]):
        for s in ("h", "g"):
            if not a[s] and b[s]:
                a[s] = b[s]
                filled += 1
            elif a[s] and b[s] and a[s] != b[s]:
                log.w(f"Zusammenführen mit {oid}: {a[s]} ≠ {b[s]} – vorhandene Namen bleiben.")
            if a["a" + s] is None and b["a" + s] is not None:
                a["a" + s] = b["a" + s]
    if not out.get("datum") and new.get("datum"):
        out["datum"] = new["datum"]
    merge_best(out, new)
    return out, filled


# ---------------------------------------------------------------- Befehle
def cmd_check(_):
    db = load()
    log = check_all(db)
    print(f"{len(db['reports'])} Berichte · {len(db['matches'])} Spiele · Stand {db['meta'].get('stand', '–')}")
    log.show()
    print("OK" if not log.err else f"{len(log.err)} Fehler")
    return 1 if log.err else 0


def cmd_add(a):
    db = load()
    snip = json.loads(Path(a.file).read_text(encoding="utf-8"))
    if "config" in snip and "kader" in snip["config"]:
        snip["kader"] = snip["config"]["kader"]
    log = Log()
    known_teams = sorted({t for r in db["reports"].values() for t in (r["heim"], r["gast"])})
    actions = []
    for rid, r in (snip.get("reports") or {}).items():
        r.setdefault("datum", "")
        n_err = len(log.err)
        check_report(rid, r, log, known_teams)
        if len(log.err) > n_err:
            continue
        r = {k: v for k, v in r.items() if k != "_pruefung"}
        oid, old = find_same(db, r, rid)
        if rid in db["reports"] and not a.replace:
            log.e(f"Bericht {rid} gibt es schon – andere ID wählen oder --replace.")
            continue
        if old is not None and rid not in db["reports"]:
            sides_old = {s for s in ("h", "g") if all(g[s] for g in old["games"])}
            sides_new = {s for s in ("h", "g") if all(g[s] for g in r["games"])}
            if sides_new - sides_old:
                m = merge(old, r, log, oid)
                if m:
                    merged, filled = m
                    check_names(db, oid, merged, log)
                    db["reports"][oid] = merged
                    actions.append(f"Bericht {oid} ergänzt um {filled} Einträge ({r['heim']} – {r['gast']})")
                continue
            if "best" in r or "best_seiten" in r:
                if merge_best(old, r):
                    actions.append(f"Bericht {oid}: Bestleistungen nachgetragen ({r['heim']} – {r['gast']})")
                continue
            log.e(f"Bericht {rid}: {r['heim']} – {r['gast']} gibt es schon als {oid} (Duplikat).")
            continue
        check_names(db, rid, r, log)
        actions.append(("Bericht ersetzt" if rid in db["reports"] else "Bericht neu") + f" {rid}: {r['heim']} – {r['gast']}")
        db["reports"][rid] = r
    for rid, b in (snip.get("best") or {}).items():
        if rid not in db["reports"]:
            log.e(f"Bestleistungen für {rid}: Bericht gibt es nicht.")
            continue
        tmp = json.loads(json.dumps(db["reports"][rid]))
        merge_best(tmp, b)
        n_err = len(log.err)
        check_best(rid, tmp, log)
        if len(log.err) > n_err:
            continue
        if tmp != db["reports"][rid]:
            db["reports"][rid] = tmp
            actions.append(f"Bericht {rid}: Bestleistungen nachgetragen ({len(tmp['best'])} Einträge, Seiten {'/'.join(tmp['best_seiten'])})")
    for mid, m in (snip.get("matches") or {}).items():
        if mid in db["matches"] and not a.replace and "einschaetzung" not in m:
            log.e(f"Spiel {mid} gibt es schon – --replace zum Überschreiben.")
            continue
        base = dict(db["matches"].get(mid, {}))
        base.update(m)
        e = base.get("einschaetzung")
        if isinstance(e, dict):
            opp = base.get("opp", "")
            e.setdefault("stand", sum(1 for r in db["reports"].values() if opp in (r["heim"], r["gast"])))
            e.setdefault("at", f"{dt.date.today().day}.{dt.date.today().month}.{dt.date.today().year}")
        check_match(mid, base, db, log)
        actions.append(("Spiel aktualisiert" if mid in db["matches"] else "Spiel neu") + f" {mid}: DCBB {base.get('team')} {base.get('ort')} gegen {base.get('opp')}")
        db["matches"][mid] = base
    if "kader" in snip:
        k = snip["kader"]
        db["kader"] = {"teams": {t: list(k.get("teams", {}).get(t, [])) for t in "ABCD"}, "fest": dict(k.get("fest", {}))}
        actions.append("Kader ersetzt")
    if "logos" in snip:
        logos = dict(db["meta"].get("logos", {}))
        logos.update(snip["logos"])
        db["meta"]["logos"] = dict(sorted(logos.items(), key=lambda x: x[0].lower()))
        actions.append(f"Logos: {len(snip['logos'])} Zuordnungen")
    for x in actions:
        print("  +", x)
    log.show()
    if log.err:
        print("Nichts gespeichert – bitte Fehler beheben.")
        return 1
    if a.dry_run:
        print("Probelauf – nichts gespeichert.")
        return 0
    save(db)
    total = check_all(db)
    if total.err:
        total.show()
    print(f"Gespeichert. {len(db['reports'])} Berichte · {len(db['matches'])} Spiele.")
    return 0


def cmd_remove(a):
    db = load()
    for i in a.ids:
        if i in db["reports"]:
            r = db["reports"].pop(i)
            print(f"  - Bericht {i}: {r['heim']} – {r['gast']}")
        elif i in db["matches"]:
            m = db["matches"].pop(i)
            print(f"  - Spiel {i}: DCBB {m['team']} gegen {m['opp']}")
        else:
            print(f"  ? {i} nicht gefunden")
            return 1
    save(db)
    return 0


def cmd_export(a):
    db = load()
    out = {"_info": f"Export DCBB Teamcaptain-App, Stand {db['meta'].get('stand', '')}",
           "reports": db["reports"], "matches": db["matches"], "config": {"kader": db["kader"]},
           "logos": db["meta"].get("logos", {})}
    Path(a.file).write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("Geschrieben:", a.file)
    return 0


def cmd_import(a):
    src = json.loads(Path(a.file).read_text(encoding="utf-8"))
    meta = load()["meta"]
    if "logos" in src:
        meta["logos"] = src["logos"]
    db = {"reports": src["reports"], "matches": src.get("matches", {}),
          "kader": src.get("config", {}).get("kader", {"teams": {}, "fest": {}}), "meta": meta}
    log = check_all(db)
    log.show()
    if log.err:
        print("Nicht importiert.")
        return 1
    save(db)
    print(f"Importiert: {len(db['reports'])} Berichte · {len(db['matches'])} Spiele.")
    return 0


def main():
    global DATA
    ap = argparse.ArgumentParser(description="Datenpflege DCBB Teamcaptain", formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument("--data", help="Ordner mit reports.json, matches.json, kader.json, meta.json (Standard: data/ im Projekt)")
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("check").set_defaults(f=cmd_check)
    p = sp.add_parser("add")
    p.add_argument("file")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--replace", action="store_true")
    p.set_defaults(f=cmd_add)
    p = sp.add_parser("remove")
    p.add_argument("ids", nargs="+")
    p.set_defaults(f=cmd_remove)
    p = sp.add_parser("export")
    p.add_argument("file", nargs="?", default="dcbb_daten_export.json")
    p.set_defaults(f=cmd_export)
    p = sp.add_parser("import")
    p.add_argument("file")
    p.set_defaults(f=cmd_import)
    a = ap.parse_args()
    if a.data:
        DATA = Path(a.data).resolve()
    sys.exit(a.f(a))


if __name__ == "__main__":
    main()
