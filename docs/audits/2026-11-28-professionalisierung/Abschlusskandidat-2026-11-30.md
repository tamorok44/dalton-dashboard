# Technischer Abschlusskandidat vom 30. November 2026

Quellstand `1ddebcc99be59f5749063aca6726397ddd512c72` auf `audit-remediation/p0-20261126`. Ausgangspunkt war `1aab63dd`. Der Nachweiscommit dokumentiert den geprüften Quellstand gesondert. PR #116 bleibt Draft. Der Branch ist in Vercel von automatischen Deployments ausgenommen. [PR #116](https://github.com/tamorok44/dalton-dashboard/pull/116)

## Änderungen und Grenzen der Nachweise

| Bereich | Umgesetzt und geprüft | Abnahmegrenze |
| --- | --- | --- |
| Beide Bridges | Der lokale Leser lehnt Links, mehrfach verlinkte Dateien und Sonderdateien ab. POSIX schützt den verwalteten Ordner und die Geheimnisdateien vor Zugriff über Gruppen-/Weltmodi. Windows versieht den verwalteten Ordner, die Installationssperre und bestehende Geheimnisdateien mit einer DACL für Benutzer und SYSTEM. Synthetische Kopien der beiden Commit-Dateien wurden gelesen. Der Test verwirft beschädigten oder unsicheren Zustand. Die Journalphasen und Wiederaufnahme sind im Companion-Handbuch dokumentiert. | Eine lokal gelesene Kopie attestiert keinen weiterhin gültigen Gerätezugang. Reale Rechte anderer Benutzer, physische Installations-/Update-Läufe und Plattformsignaturen bleiben ausstehend. Unsichere oder möglicherweise noch aktive Sperren werden nicht automatisch übernommen. |
| Backend und Datenhaltung | Repository-Inventar für 11 Domänen und 93 Datenpfade, maschinenlesbares Lückeninventar am vorhandenen Talentgate, 20.000 Aufbewahrungseinträge und 20.000 Datenpaare durch den tatsächlichen Restore-Inventurprüfer. Die unabhängige SHA-256-Inventur erkennt einen veränderten Schlussdatensatz. Die synthetische Aufbewahrung trennt physischen Erhalt unter Referenz/Hold von Lesbarkeit nach Ablauf. | Fallzahl, CPU-Zeit und lokale Redis-Befehle sind keine Providergrenzen. Die Aufbewahrungsprobe arbeitet im Speicher. Sie erteilt keine Löschanweisung oder Freigabe für reale Daten und ersetzt keine Datenrechte. |
| Frontend/PWA | Erhöhte Systemkontrastpräferenz erhält deckende Textflächen für Kopfbereich, Status und Hauptnavigation. In Chromium wurden acht Elemente je Viewport mit mindestens 13,29:1 gemessen. In den übrigen 10 axe-Scans wurden keine bestätigten Verstöße festgestellt. Der Service Worker lädt die neue CSS-Version. Zwei lokale Browserläufe bestanden je vier Varianten, darunter WPE WebKit mit iPhone-Profil. | Standardmodus auf Illustrationen und die Bedienung mit tatsächlicher Hilfstechnik bleiben offen. Emulation entspricht keiner physischen PWA-Installation. |
| Add-on | Add-on 0.1.0-beta.3 und die versionierten Relay-/SavedVariables-Verträge sind im Kandidaten enthalten. Lua-5.1- und Paketsuite überprüfen das vorhandene Verhalten. | Aktueller Spielbuild, Relay mit tatsächlichen Spielern und CurseForge-Verteilung des exakten Artefakts bleiben getrennte Nachweise. |

Die zwei lokalen Netz-isolierten Gesamtläufe bestanden **188/188** unter Node 22.23.5 mit Redis 7 und **188/188** unter Node 26.13.1 mit Redis 8. Die Datenpaar-Probe einschließlich Ablehnung eines manipulierten Datensatzes dauerte 620 bzw. 468 ms. Die macOS-Wrappergegenprobe unter Linux Zsh bestand neun Fälle, einschließlich fehlgeschlagener Binärwiederherstellung und Fortsetzung nach fehlender Autostartbestätigung. Die simulierte Umgebung ersetzt keinen nativen macOS-Lauf.

Die längere lokale Bridge-Probe lief 608,33 Sekunden unter Linux/Node 22 mit echten Dateioperationen und simulierten Serverantworten. Sie belegt fünf Anwendungsanfragen, darunter einen begrenzten Retry, sowie keine zusätzlichen Uploads während unveränderter Ruhephasen. Die Daten- und CPU-Messwerte stehen im [maschinenlesbaren Nachweis](Abschlussnachweis-2026-11-30.json). Ein mehrstündiger nativer Dauerlauf bleibt offen.

## CI und Paketstände
Alle fünf Workflows des Quellcommits waren erfolgreich. Der Paketworkflow bestand unter Windows und macOS, einschließlich nativer Hintergrunddienste, Wiederanlauf und dreiminütiger Ressourcenproben.

- [Dashboard-Gesamtsuite und getrennte Frontend-/Backend-Identitäten](https://github.com/tamorok44/dalton-dashboard/actions/runs/46370071658)
- [Browser und Performance](https://github.com/tamorok44/dalton-dashboard/actions/runs/46370071722)
- [Netzwerkisolierte Datenabnahme](https://github.com/tamorok44/dalton-dashboard/actions/runs/46370071710)
- [Geräteberechtigungen mit lokalem Redis](https://github.com/tamorok44/dalton-dashboard/actions/runs/46370071638)
- [Add-on, macOS- und Windows-Pakete](https://github.com/tamorok44/dalton-dashboard/actions/runs/46370071716)

Produktversionen des Quellstands: Windows **0.1.0-beta.6**, macOS **0.1.0-beta.5**, Frontend **0.1.0-beta.5**, Backend **0.1.0-beta.2**, Add-on **0.1.0-beta.3**. Die Auslieferung des Dashboards trägt **0.1.0-beta.5**.

Auf Linux wurden alle drei Bun-Zielbinärdateien zweimal bitgleich kompiliert. Sechs ZIP-Varianten wurden jeweils zweimal bytegleich archiviert und auf Inhalt und Integrität geprüft. Die [Nachweisdatei](Abschlussnachweis-2026-11-30.json) nennt die lokalen SHA-256-Werte und getrennt davon die GitHub-Artefakt-IDs. Der Artefakt-Endpunkt von GitHub verweigerte in dieser Umgebung den unabhängigen Download. CI- und lokale ZIP-Bytes werden deshalb nicht als identisch attestiert. Die [vorausgefüllte Abnahmeakte](Abnahmevorlage-1ddebcc.json) führt die GitHub-Pakete für Geräte, Add-on und Dashboard-Quellidentitäten sowie die bekannten Vorgänger-IDs zusammen.

## Bewertung und Freigabe

Die [aktualisierte Matrix](Abschlussmatrix-2026-11-30.md) übernimmt alle 55 Kriterien und Produktgewichte. Belegt sind **75,75** für das Gesamtsystem, **78,20** für das Frontend, **74,20** für das Backend, **66,84** für Windows und **66,38** für macOS. Der Punktestand enthält weder eine Aufwertung für ungeprüfte Anbieterfähigkeiten noch eine Anerkennung physischer Geräte- und Spielprüfungen.

Der Stand dient der Vorbereitung einer isolierten, nachweisbar kostenfreien Betriebs- und Geräteabnahme. Vor der produktiven Freigabe sind Zielressourcen und Rollen zu attestieren: Upstash-Berechtigungen und Fristen, Vercel-Blob-Rechte und Integrität, Restkontingente, verifizierter Tageslauf, Bestandsinventur, Aufbewahrungsrechte, Backup/Restore und Stilllegung alter Writer. Danach erfolgen in abgestimmten Terminen die nativen Windows-/macOS-Läufe, mobile PWA, Assistenztechnik und WoW/Relay. Für Endanwenderpakete fehlen die anwendbaren Signierungs-/Notarisierungs- und physischen Nachweise. Die externen 37 Fälle bleiben offen. [Terminplan und Nachweisakte](Abnahmepaket.md)
