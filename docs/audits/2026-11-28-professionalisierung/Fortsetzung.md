# Fortsetzungsstand für PR #116

## Aktuelle Weiterentwicklung

Aufbau auf `be5177a`. Die [Weiterentwicklung vom 30. November](Weiterentwicklung-2026-11-30.md) enthält den bewerteten Kandidaten, den neuen Start- und Absturzschutz der Bridges, die PWA-Gegenprobe sowie den kompakten Ablauf der noch ausstehenden physischen Tests. Der [Bewertungsvergleich](Weiterentwicklungsvergleich.md) führt die seit `1202ef8` geänderten Kriterien mit Nachweisen. Backend-Programmcode, Datenformat, Add-on-/Relay-Protokoll und produktive Infrastruktur sind unverändert. Dafür gelten die früheren unabhängigen Nachweise weiter.

## Unveränderte Nachweise aus der vorherigen Abnahme

Geprüfter Produktstand `1202ef87a5647ad0ee3eb2a538b49de6161c2a24`, Zweig `audit-remediation/p0-20261126`. Der Arbeitszweig bleibt ein Entwurf und ist in `vercel.json` von automatischen Deployments ausgenommen. Keine Tests mit produktiven Daten oder Zugängen. Kein Merge nach `main` und keine Veröffentlichung. [PR #116](https://github.com/tamorok44/dalton-dashboard/pull/116)

| Bereich | Wiederverwendbarer Nachweis | Wann erneut prüfen |
| --- | --- | --- |
| Datenhaltung und Restore | 15 unabhängige Gruppen je Redis-Version auf `2d5c4c5`, vier unverkürzte Fristgruppen je Version auf `a2fd249`. Der Diff bis `1202ef8` enthält keine Backend-Produktänderung. Die exakte Offline-CI ist grün. | Redis-Befehle, Sperren, Profil-/Gerätegeneration, Archivbelege oder Restore verändern. Provider-Abnahme bleibt bis zur attestierten Umgebung offen. |
| Bridge und Add-on | Exakte Paket-CI für `1202ef8`, einschließlich nativer Windows-Probe für GUI-Exitcodes, Rollback, Wiederaufnahme und verweigerten Widerruf. Lua 5.1, Node und Paketnachweise stehen im Bericht. | Bei Änderungen an Wrappern zunächst nur den jeweiligen Plattformtest starten. Bei Änderungen am gemeinsamen Kern beide Plattformen und Relay einbeziehen. |
| Frontend und PWA | Fünf Browser-Jobs am exakten Kandidaten und unabhängiger Offline-Upgrade-Test für den unveränderten App-Shell-Stand. Der zusätzliche Linux-WebKit-Lauf wurde zunächst abgebrochen und bestand im Wiederholungslauf mit unveränderten Offline-Assertions. | Bei einem erneut beobachteten Linux-WebKit-Offline-Fehler zuerst den Worker und den Testserver isoliert prüfen. Für die Gerätefreigabe bleiben physische iOS- und Android-Läufe erforderlich. |
| Qualitätsmatrix | 55 Kriterien mit unveränderten Gewichten und getrennten Produktwertungen. | Nur betroffene Kriterien bei neuen konkreten Belegen bewerten. Den Generator mit `node docs/audits/2026-11-28-professionalisierung/qualitaetsmatrix.mjs --check` prüfen. |

Für einen Modellwechsel oder eine neue Sitzung zuerst `git status --short --branch`, `git log -8 --oneline` und den PR-Head prüfen. Den [technischen Abnahmestand](Technischer-Abnahmestand.md) mit seinem Belegregister lesen. Für eine Korrektur zunächst die betroffenen Regressionen ausführen. Die Gesamtsuite und Release-Builds am nächsten Kandidatenmeilenstein bündeln. Externe Voraussetzungen und Zuständigkeiten stehen im Bericht und im [Cutover-Verfahren](platform/Cutover.md).


## Autonome Fortsetzung nach c63b1a9

[55-Kriterien-Grenzanalyse und vier Teilmatrizen](Autonomiepotenzial-2026-11-30.md) · [Maschinenlesbare Bewertungsgrundlage](Autonomiepotenzial-2026-11-30.json) · [Offline-Abnahmeakte](Abnahmepaket.md). Der technische Kandidat und seine CI-Nachweise sind dort verankert; die historischen Matrizen bleiben nachvollziehbar. Kein Produktionsfreigabebeschluss.

## Technischer Kandidat nach 1aab63dd

Der [Abschlusskandidat vom 30. November](Abschlusskandidat-2026-11-30.md) verweist auf Quellcommit, lokale Belege, CI-Artefakte und die aktualisierte 55-Kriterien-Matrix. Bei unverändertem Code diese Tests nicht wiederholen. Für die nächste Abnahme die vorbereitete Akte und die sieben Gruppentermine aus [Abnahmepaket.md](Abnahmepaket.md) verwenden. Zuerst die isolierte kostenfreie Betriebsumgebung und die Rollen attestieren. Fehlende Geräte, Anbieter- und WoW-Nachweise bleiben offen. Keine Produktionsfreigabe.


## Technische Gegenprüfung

Die [Gegenprüfung von 1ddebcc](Gegenpruefung-1ddebcc.md) führt die korrigierten Bridge-Pakete, die Bindung der externen Prüfbelege und die Browser-Gegenprobe zusammen. Der [Abnahmebogen für b333486](Abnahmevorlage-b333486.json) ist die aktuelle Vorlage. Die 55 Bewertungskriterien bleiben unverändert. Externe Abnahmen beginnen nach bestätigter kostenfreier Testumgebung.
