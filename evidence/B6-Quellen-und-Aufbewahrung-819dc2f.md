# B6: Quellenrechte, Aufbewahrung und konkrete Codepfade

Stand 30.11.2026, exakter Kandidat 819dc2fa103f7cae12983f80ee4df5e3d16856f5. Bestehende [Datenherkunft und Aufbewahrung](https://github.com/tamorok44/dalton-dashboard/blob/819dc2fa103f7cae12983f80ee4df5e3d16856f5/docs/audits/2026-11-28-professionalisierung/Datenherkunft-und-Aufbewahrung.md) ergänzt. Keine produktiven Daten abgefragt, keine Dateien gelöscht, keine Produktquellen verändert.

## Quellenprüfung

- [Blizzard API-Nutzungsbedingungen (DE)](https://www.blizzard.com/de-de/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/nutzungsbestimmungen-fur-die-entwickler-api-von-blizzard): öffentliche indexierte offizielle Texte bestätigen höchstens 30 Tage für über die API bezogene Daten, sowie eine Aktualisierungsregel für WoW. [FAQ](https://us.forums.blizzard.com/en/blizzard/t/data-protection-notice-and-faq/609). Direkter Abruf der vollständigen englischen Vertragsseite HTTP403. Kein pauschales Recht auf dauerhafte Roh-, abgeleitete oder historische Daten; konkrete Ausnahmeregeln und individuelle Freigaben müssen noch bestätigt werden. Neuerstellungsdatum ist nicht zwingend Originalherkunftsdatum.
- [ForeverDB Entwicklerbedingungen](https://foreverdb.net/developers), [Quellen](https://foreverdb.net/about#data-sources-and-licences): indexierte Anbietertexte bestätigen sichtbare Quellenverlinkung, GPLv3 mit Attribution für eigene Daten und getrennte Lizenzen in sources für Fremdbestände. Vollständiger direkter Abruf nicht verfügbar. Keine pauschale Lizenz für alle Daten oder Medien aus der Quellenkette; tatsächliche Datensätze/Notices sind zu prüfen.
- ForeverSpec, CMaNGOS, Clientextraktionen und sonstige Bildquellen bleiben je konkretem Import getrennt zu bewerten. Die bestehende Architektur beschreibt die fachlichen Quellen, nicht automatisch ein Nutzungsrecht. Für ForeverSpec waren die direkten Abrufe nicht verfügbar.
- Eigene Dalton-Berechnungen bleiben von externen Daten und direkt beobachteten Spielerinformationen getrennt zu dokumentieren. Eine freiwillige Spielerfreigabe ersetzt keine Anbieterrechte.

## Neue konkrete Befunde am Produktstand

| Pfad | Beobachtung | Erforderliche Maßnahme |
| --- | --- | --- |
| [history-store.mjs:158–183](https://github.com/tamorok44/dalton-dashboard/blob/819dc2fa103f7cae12983f80ee4df5e3d16856f5/scripts/history-store.mjs#L158-L183) | Änderungschronik enthält Vorher-/Nachher-Werte, schreibt per RPUSH; diese Funktionen wenden keine Altersgrenze je Eintrag an. | Herkunftszeit und zulässige Dauer je Datenart, referenzbewahrende Bereinigung und Lesergrenze attestieren. |
| [daily-snapshot-store.mjs:129–166](https://github.com/tamorok44/dalton-dashboard/blob/819dc2fa103f7cae12983f80ee4df5e3d16856f5/scripts/daily-snapshot-store.mjs#L129-L166) | Roharchive werden unveränderlich gespeichert und ohne Altersprüfung in diesen Funktionen gelesen. | Rohdatenfrist, physische private und frühere öffentliche Inventur, konsistenter Index und Löschung/Restore-Filter. |
| [character-store.mjs:77–114](https://github.com/tamorok44/dalton-dashboard/blob/819dc2fa103f7cae12983f80ee4df5e3d16856f5/scripts/character-store.mjs#L77-L114) | Bundled Fallback und gespeicherter Profilstand prüfen Generation, nicht die maximale Herkunftsaltergrenze. | Alte Fallbacks und fehlende frische Quelldomänen sperren oder eindeutig als zulässige Referenz klassifizieren. |
| [refresh-service.mjs:19–118](https://github.com/tamorok44/dalton-dashboard/blob/819dc2fa103f7cae12983f80ee4df5e3d16856f5/scripts/refresh-service.mjs#L19-L118) | Vorherige Felder können erhalten bleiben und neue Generationen werden geschrieben. | Je Domäne ursprünglichen Erhebungszeitpunkt/Quellenrecht nachweisen, nicht nur letzte Generation. |

Die getrackte Datei data/characters.json ist im öffentlichen Repository vorhanden; Stand 20.11.2026 09:05 UTC, vier Datensätze, Profil- und player-Felder. Nur Struktur, Anzahl und Datum erfasst, keine Spielerwerte in diesem Beleg. Die Datei ist zum Prüfzeitpunkt etwa zehn Tage alt; die 30-Tage-API-Regel darf nicht ohne Herkunftsnachweis auf sämtliche Armory-Felder übertragen werden. Ob ältere Git-Versionen, Kopien oder Archive existieren und welche Rechte gelten, ist separat festzustellen. Kein bestehender tatsächlicher Verstoß aus diesen Codepfaden allein ableitbar.

## Vollständigkeit des statischen Registers

45/45 bekannte Redis-Schlüsselliterale sind der vorläufigen Datenklasse und erforderlichen Rechte-/Fristentscheidung zugeordnet. Zusätzlich private Tagesarchive, öffentliche Altarchive, Backups und der Repository-Fallback. **Statisch vollständig bezüglich des bisherigen Registers, nicht hinsichtlich physischer Daten.** Keine pauschale Restore-Freigabe; bestehende Quarantäne bleibt bindend. Auch eine erfolgreiche DUMP-Integrität beweist keine rechtmäßige Speicherung.

## Freigabe und nächster Schritt

Datenverantwortliche bestätigen konkrete Quellenrechte, Spielerfreigaben, Herkunfts-/Ablaufregeln je Klasse und zulässige Behandlung bestehender Daten einschließlich Kopien und Git-Historie. Erst danach physische Inventur, Lösch-/Leser-/Restore-Probe und gegebenenfalls gezielte Produktkorrektur. Keine automatische Löschung aufgrund dieses Dokuments. B6 bleibt offen; kein neuer Score. Maschinenlesbare Zuordnung: B6-Datenklassen-819dc2f.json.
