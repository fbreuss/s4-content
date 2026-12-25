# Sprachaufnahmen und Videos

Sprachaufnahmen und Videos für alle Sprachen außer Englisch und Deutsch. Der Launcher lädt nur die Dateien der eingestellten Sprache und kopiert sie in den Spielordner. Wie das geht, steht in [LAUNCHER.md](LAUNCHER.md).

Die **Texte** liegen nicht hier, weil sie Balancing-Werte enthalten: Sie stehen für alle Sprachen in `bin/s4_artifacts/BalanceConfigs.zip`. Gebaut werden sie in `s4-helper/The Settlers IV Balance Texts`.

| Sprache | Ordner | Nummer | Sprachaufnahmen | Videos |
|---|---|---|---|---|
| Französisch | `fr` | 2 | – | im Spiel (`VideoFR`) |
| Spanisch | `es` | 3 | – | – |
| Italienisch | `it` | 4 | – | – |
| Polnisch | `pl` | 5 | 55 | 7 |
| Koreanisch | `ko` | 6 | – | – |
| Schwedisch | `sv` | 8 | – | – |
| Dänisch | `da` | 9 | – | – |
| Norwegisch | `no` | 10 | – | – |
| Ungarisch | `hu` | 11 | 55 | – |
| Hebräisch | `he` | 12 | – | – |
| Tschechisch | `cs` | 13 | – | – |
| Japanisch | `ja` | 18 | – | – |

Was fehlt, bleibt im Spiel auf Englisch. `original` enthält die Originaldateien, die ersetzt werden. Der Launcher braucht sie zum Zurückwechseln.

## Eine Sprache nachreichen

1. Dateien in den Ordner der Sprache legen, so wie sie im Spielordner liegen sollen, mit den Namen des englischen Spiels:

   ```
   languages/<Ordner>/VideoEN/Intro_US.bik
   languages/<Ordner>/Snd/CampaignEN/dark01.mp3
   languages/<Ordner>/Snd/Campaign/AO_picture1.mp3
   ```

2. Fehlende Originale zum Zurückwechseln holen: `node tools/languages.mjs originals --game U:/UbisoftGames/thesettlers4`
3. Prüfen: `node tools/languages.mjs check`
4. Committen und pushen. Den Rest macht dieselbe Action wie bei `bin/`.

Steht die Sprache noch nicht in [config.json](config.json), dort eintragen. `gameLanguage` ist die Nummer der Sprache im Spiel, dieselbe wie bei `s4_texts.dat<Nummer>`.

Es gibt immer nur den aktuellen Stand, ohne Versionsnummer. Er gilt sofort für Stable, Preview und Testing, egal von welchem Branch er kommt. Maßgeblich ist der Branch, auf dem `languages/` zuletzt geändert wurde. Ein Push auf einen älteren Branch dreht also nichts zurück.

## Im Spiel testen, ohne Launcher

```
node tools/languages.mjs apply --game U:/UbisoftGames/thesettlers4 --language pl
node tools/languages.mjs apply --game U:/UbisoftGames/thesettlers4 --language original
```

`--dry-run` zeigt nur an, was passieren würde, `--no-video` lässt die Videos weg. Die Spielsprache selbst wird weiter im Launcher eingestellt.

Tests der Umschaltlogik: `node --test tools/`

## Herkunft

- Polnisch: Ordner „The Settlers IV Polnish version 2“. Ungarische Aufnahmen: `CampaignEN.rar` aus „The Settlers IV Hungarian version“.
- Originale: eine Installation über Ubisoft Connect. `original-files.json` enthält nur Dateien, deren Prüfsummen mit Ubisofts Installationsliste übereinstimmen.

Die Rechte an Videos und Sprachaufnahmen liegen bei Ubisoft und den jeweiligen Herausgebern.
