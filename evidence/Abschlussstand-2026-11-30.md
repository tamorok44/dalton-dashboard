# Konsolidierter Abschlussstand der isolierten Vorprüfungen – 30.11.2026

Laufzeitkandidat a78cae924d07e4022f334806a92e35b1f20e97ce; Abnahmewerkzeugstand 557cd85c3e4b9e2a444aba495d4bd0aea9ac2d0b. Letzte unabhängig bewertete Gesamtqualität 75,75/100; keine neue Bewertung vorwegnehmen. PR #116 Draft, keine Produktionsfreigabe. Die folgenden Nachweise werden nicht mit den 37 vollständigen externen Fällen gleichgesetzt.

## Abgeschlossene Vorprüfungen

- Reale Redis-REST- und Profilstore-Prüfungen: 14/14 Gruppen, 55 Requests. [Grundbefehle](https://github.com/tamorok44/dalton-dashboard/actions/runs/46377448408), [Profilstore](https://github.com/tamorok44/dalton-dashboard/actions/runs/46377821736).
- Privater Blob: URL-Schreibweisenfehler im Laufzeitkandidaten behoben, reale Gegenprobe 9/9, HTTP 200, 1675 ms; dpl_4cNDcbswWMtUCnebkAp39xYeu7HM.
- Gemeinsamer Tageslauf: 7/7, 59 Redis-Anfragen, 3682 ms, dpl_FrAQzqrwof6x26vd6BGCwZ61qX8R. Synthetische Unterbrechungen, echte Redis-/Blob-/Functions-Ausführung.
- Dauerhafte Free-Lab-Datenbank: 6/6 Rechteprüfungen, 30 Requests, dpl_6wbKwkGkCLJdDXFbfpRUxVyGiHvU. Separater Read-only-Token verweigerte SET/HSET/DEL/EVAL, Originalbytes unverändert. Fixture anschließend gezielt auf Generation 2 geändert; nach Meldung der Tarifgrenze vollständig gelöscht, DBSIZE 0.
- Logischer Klon: [46464706276](https://github.com/tamorok44/dalton-dashboard/actions/runs/46464706276), Commit 5cd3268f21913fcae04380da270ba291f1f83e54. 8/8, 101 REST-Requests, beide temporären Datenbanken bereinigt, 6 Inventarplätze (5 vorhandene Schlüssel, 1 fehlender). Export und unabhängige Quellinventur 2863 ms, Restore und Inventur 2373 ms. Werte/Typen/Existenz exakt; zuvor festgestellte PEXPIREAT-Providerabweichung 16 ms. Bewusst konservativer Sicherheitsabstand 1 s, maximale zulässige Abweichung 2 s: Widerrufsmarker +991 ms, Grant -1009 ms. Kein Anspruch auf identische Ablaufzeit. Nur String-/Hash-Fixture, keine vollständige Produktinventur, kein nativer Providerbackup. Kein Tarifwechsel.
- Native Windows-Dauerprüfung: [46395546558](https://github.com/tamorok44/dalton-dashboard/actions/runs/46395546558), 3612,905 s, native CPU 0,703125 s, final 16539648 RSS-Bytes, tatsächliche Datei-I/O, synthetische Netzwerkantworten. Mac-Jobs vor Start abgebrochen, keine physische Prüfung.
- Mobile Vorbereitungsstrecke: [46404602139](https://github.com/tamorok44/dalton-dashboard/actions/runs/46404602139), zwei exakte Shells, synthetische APIs, Cachewechsel und Offline-CSS in Chromium-Emulation, kein externes Netzwerk. Noch keine HTTPS-Gerätebereitstellung.
- Originale CI-Archive: [46465128318](https://github.com/tamorok44/dalton-dashboard/actions/runs/46465128318), Prüfcommit c8b60043e8c6c5f88a1fc5217d94368866f445e4. Tatsächlicher Download und SHA-256-/CRC-Prüfung, 10/10 äußere Archive, 8/8 innere ZIPs, 14/14 Evidence-Datensätze mit Version, Verträgen und exaktem Commit. Bericht `CI-Originalpakete-a78cae9.json` aus Joblogs. Das ist kein Vergleich mit lokal separat gebauten ZIPs. Frühere Behauptungen über einen belegten lokalen/CI-Bitvergleich oder CRLF-Ursache sind nicht durch diesen Lauf belegt. Die Vorgänger-Hashes sind jetzt in der Vorlage eingetragen; frühere Dashboard-Lab-Deployment-ID und lokale Originaldateien bleiben erforderlich.

## Verbleibende Abschlussbedingungen

| Gruppe | Anzahl | Erforderlich |
| --- | ---: | --- |
| B1–B7 | 7 | unabhängige zweite Rolle und Identitätsattestierung, vollständiger Provider-/Produktrestore mit Blob-Manifest und RTO/RPO (alternatives Verfahren nur nach fachlicher Zustimmung), vollständige Frist-/Last-/Retention-/Altwriter-Gates, Kostenabrechnung |
| N1–N6 pro Plattform | 18 | Windows, Apple Silicon und Intel-Mac mit echten Installationen, Anmeldung, Update, Widerruf, Deinstallation und erforderlichen Signierungsnachweisen |
| M1–M3 pro Plattform | 6 | geschützte gleiche HTTPS-Origin für Vorgänger und Kandidat, iOS/Android physisch |
| Assistenztechnik | 1 | realer Screenreader-/Tastaturtest |
| W1–W5 | 5 | WoW-Client, SavedVariables, Relay, Fachregeln, Ressourcenmessung |
| **Summe** | **37** | **Alle formal offen; Teilnachweise sind keine Freigabe.** |

Kein weiterer allgemeiner Refactoring-Zyklus. Laufzeitstand eingefroren bis gezielte bestätigte P0/P1-Korrektur oder externe Abnahme. CI für a78cae9: vier von fünf Workflows grün (native Paketjobs erfolgreich, macOS-Browserjob abgebrochen); 557cd85: drei von fünf grün, Mac-Paket-/Browserjob auch bei Wiederholung abgebrochen, Windows/Linux erfolgreich. Mac-Runnerursache nicht bestätigt. Kein weiterer kostenpflichtiger Build in diesem Durchlauf; Vercel-Abrechnung zuletzt nur bis 30.11. 08:00 UTC sichtbar, tatsächlicher Zusatzaufwand innerhalb 500-Cents-Planungsrahmen nicht abschließend attestiert. Keine neuen Fixkosten oder produktive Änderungen.

Nächste praktische Abnahme: geschützte mobile Bereitstellung nach Kostenprüfung, danach koordinierte Geräte-/Spieltermine; vollständige Recovery-Strategie unabhängig bewerten. Freigabe nur nach dokumentiertem Abschluss und erneuter 55-Kriterien-Bewertung.
