# Sprachen im Launcher

Zwei Dinge sind zu tun:

1. **Texte:** `s4settings` **1.0.9** oder neuer ausliefern (liegt in `bin/s4_settings`). Es installiert vor jedem Spielstart die Texte aller Sprachen aus `BalanceConfigs.zip`, passend zur Einstellung `UBOTooltip`. Ältere Versionen installieren nur Englisch und Deutsch, die anderen Sprachen bleiben dann so lückenhaft, wie Ubisoft sie liefert.
2. **Sprachaufnahmen und Videos:** Wählt ein Spieler eine Sprache, lädt der Launcher deren Dateien und kopiert sie in den Spielordner. Darum geht es im Rest dieser Datei.

Am Spiel, am Plugin und an der `s4.dll` ändert sich nichts.

Fertige Vorlage der Umschaltlogik: [tools/languages-apply.mjs](../tools/languages-apply.mjs) (rund 110 Zeilen, ohne Abhängigkeiten), Tests dazu in [tools/languages-apply.test.mjs](../tools/languages-apply.test.mjs).

## Warum Kopieren genügt

Das Spiel kennt keine eigenen Ordner für Polnisch oder Ungarisch:

| Was | Deutsch | Französisch | alle anderen Sprachen |
|---|---|---|---|
| Videos | `Video` | `VideoFR` | `VideoEN` |
| Sprachausgabe | `Snd\Campaign` | `Snd\CampaignEN` | `Snd\CampaignEN` |
| `AO_picture*.mp3` | `Snd\Campaign` | `Snd\Campaign` | `Snd\Campaign` |

Die Dateien überschreiben also die englischen Dateien und sechs deutsche. Deshalb gibt es auch die Originale zum Herunterladen (`original` im Index). Sie werden nur gebraucht, wenn jemand die Sprache wieder wechselt. Hat eine Sprache keine Videos oder Aufnahmen, liegen durch dieselben Regeln die englischen da.

## Index

`https://fbreuss.github.io/s4-content/languages.json` und `languages.json.sig`

- Signatur: Ed25519 über die genauen Bytes der Datei, Base64, derselbe Schlüssel wie bei `releases.json`. Erst prüfen, dann parsen.
- Es gibt nur den aktuellen Stand, er gilt für alle Releases (Stable, Preview, Testing). `version` ist der Zeitpunkt der letzten Änderung (Unix-Sekunden). Eine kleinere als die zuletzt gesehene ignorieren.
- `path`, `sha256`, `size` und `url` haben dieselbe Bedeutung wie in den Manifesten. `path` ist hier relativ zum **Spielordner**.

```json
{
  "format": 1,
  "version": 1798000000,
  "original": [{ "path": "VideoEN/Cut03.bik", "sha256": "…", "size": 12507596, "url": "…" }],
  "languages": {
    "pl": {
      "name": "Polski",
      "gameLanguage": 5,
      "parts": { "voice": ["…"], "video": ["…"] }
    },
    "es": { "name": "Español", "gameLanguage": 3, "parts": {} }
  },
  "former": [{ "path": "…", "sha256": "…", "size": 1 }]
}
```

`gameLanguage` ist der Wert `Language` unter `HKCU\Software\Settlers United\S4\Game`, den der Launcher heute schon schreibt. Die meisten Sprachen haben noch keine Dateien, `parts` ist dann leer. `former` sind früher veröffentlichte Dateien, die der Launcher beim Aufräumen erkennen muss.

## Ablauf

Für jeden Pfad, der bei irgendeiner Sprache vorkommt:

1. **Die gewählte Sprache hat den Pfad:** Die Datei muss genau diese sein, sonst laden und ersetzen.
2. **Sie hat ihn nicht, aber auf der Platte liegt die Datei einer anderen Sprache** (auch aus `former`): das Original zurückholen. Gibt es für den Pfad kein Original, die Datei löschen.
3. **Alles andere nicht anfassen.** Manche Spieler haben zum Beispiel die Intros entfernt oder ersetzt.

Bei Englisch, Deutsch und Sprachen ohne Dateien gelten nur die Regeln 2 und 3. Wer nie eine andere Sprache hatte, lädt nichts.

Der Launcher braucht dafür keinen gespeicherten Zustand. Dadurch repariert sich ein abgebrochener Download beim nächsten Start von selbst, ebenso wenn Ubisoft Connect seine Dateien wiederhergestellt hat.

**Wann:**
- sofort nach dem Ändern der Sprache, mit Fortschrittsanzeige
- vor jedem Spielstart, nach `s4settings.exe /Silent` und vor `s4u.exe`
- nie, während `S4_Main.exe` läuft

**Geschwindigkeit:** Zuerst nur die Größe vergleichen und nur bei gleicher Größe die Prüfsumme bilden. Für den Start lohnt sich zusätzlich der Zwischenspeicher aus Größe und Änderungszeit, wie ihn der Launcher für `bin/` hat.

## Wichtig

- **Pfade prüfen.** Der Launcher läuft als Administrator. Nur diese Ziele zulassen (`isAllowedPath` in der Vorlage): `VideoEN/*.bik`, `Snd/Campaign/*.mp3` und `Snd/CampaignEN/*.mp3`.
- **Keine zweite Kopie behalten.** Nicht den `objects`-Ordner benutzen, sondern neben das Ziel laden (`<Datei>.su-part`), die Prüfsumme prüfen und umbenennen.
- **Nie den Spielstart verhindern.** Ohne Internet oder bei einem Fehler startet das Spiel mit den Dateien, die da sind.
- **Nicht in den ModHash aufnehmen.** Sprachdateien dürfen pro Spieler verschieden sein.

## Oberfläche

- Sprachauswahl: Englisch (`0`), Deutsch (`1`) und alles aus `languages` im Index, mit `name` und `gameLanguage`. Dann braucht eine neue Sprache kein Launcher-Update. Im Electron-Launcher endet die Liste heute bei Polnisch (`5`).
- Schalter „Videos in der Spielsprache“, sinnvoll an, nur sichtbar, wenn die Sprache den Teil `video` hat. Ist er aus, entfällt dieser Teil.
- Download-Größe vorher anzeigen:

| Wechsel | Download |
|---|---|
| auf Polnisch | 136 MB, ohne Videos 40 MB |
| auf Ungarisch | 59 MB |
| auf eine der anderen Sprachen | nichts |
| von Polnisch zurück auf eine Sprache ohne Dateien | 122 MB, ohne Videos 24 MB |
| von Ungarisch zurück auf eine Sprache ohne Dateien | 23 MB |

## Prüfliste

- [ ] Englisch, nie eine andere Sprache gehabt: kein Download
- [ ] Auf Polnisch wechseln, Spiel starten: Texte, Intro und eine Kampagnenmission auf Polnisch
- [ ] Auf Spanisch wechseln: Texte auf Spanisch, Intro und Sprachausgabe auf Englisch
- [ ] Zurück auf Englisch: wieder genau die ursprünglichen Dateien, in `Snd\CampaignEN` liegen 21
- [ ] Download mittendrin abbrechen und neu starten: macht weiter
- [ ] In Ubisoft Connect „Dateien überprüfen“, dann über den Launcher starten: wieder die eingestellte Sprache
- [ ] Ohne Internet starten: Spiel startet
