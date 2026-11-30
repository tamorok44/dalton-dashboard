# Autonome Fortsetzung – vollständige 55-Kriterien-Grenzanalyse

Basis: `c63b1a919b8a41d5165c99fc7661a1d723f3bdd6`. Bewerteter technischer Kandidat: `ef868b0d4db19423033f31d213c98b28b94530fc`. Die vorherigen generierten Matrizen bleiben als historische Referenz unverändert. Dieses Dokument schreibt sie mit den unten einzeln ausgewiesenen Nachweisen fort. Die Gesamtwertung verwendet die unveränderten 55 Gewichte, Produktwertungen jeweils nur anwendbare Kriterien. Keine Mittelung der Produkte. Keine Freigabe.

**I/T/E:** I = aktuell belegbarer Punktwert von 20, T = konservativer bedingter technischer Zielwert ohne externe Abnahme, E = 20 − T (verbleibender Nachweis-/Verbesserungsbedarf, überwiegend extern). N/A bleibt N/A. T ist eine Planungsannahme, keine bereits erzielte Punktzahl oder garantierte mathematische Obergrenze. Nicht vollständig umgesetzte technische Verbesserungen sind explizit getrennt. Auch erfolgreiche externe Tests garantieren keine automatische Aufwertung; diese erfordert Befund und Review.

| Umfang | Vorher | Belegbar | Bedingtes technisches Ziel | Weitere Technik | Extern/Rest bis 95 | Rest bis 100 |
|---|---:|---:|---:|---:|---:|---:|
| Gesamt | 74,05 | 74,05 | 76,15 | 2,10 | 18,85 | 23,85 |
| Frontend | 77,05 | 77,05 | 84,65 | 7,61 | 10,35 | 15,35 |
| Backend | 72,27 | 72,27 | 74,66 | 2,39 | 20,34 | 25,34 |
| Windows | 63,54 | 65,16 | 72,22 | 7,06 | 22,78 | 27,78 |
| macOS | 64,00 | 65,63 | 72,22 | 6,60 | 22,78 | 27,78 |

## Nachgewiesene Änderungen

- Windows: Task Scheduler mit tatsächlichem Restart binnen Prüfgrenze von 90 s, exakter Prozesspfad, Benutzerkontext, Sperren und Cleanup. [Native CI](https://github.com/tamorok44/dalton-dashboard/actions/runs/46365560103). OPS02 10→15 und UI05 10→15. Physische Anmeldung bleibt ausstehend.
- macOS: echtes LaunchAgent-Bootstrap, hartes Beenden, neuer PID und Bootout. [Native CI](https://github.com/tamorok44/dalton-dashboard/actions/runs/46365560103). OPS02 10→15. UI05 war bereits 15.
- Beide: native CPU/RSS plus echte Datei-I/O im gemeinsamen Node-Kern und synthetisch gemessene Anwendungs-Payloads. [Ressourcen-CI](https://github.com/tamorok44/dalton-dashboard/actions/runs/46366107896). DB03 jeweils 10→15; macOS PERF04 5→10, Windows bleibt 10. Native I/O-Zähler nur Windows. macOS 188,54 s, 0,17 CPU-s, 36.044.800 Byte höchstes abgetastetes RSS, Kern 6 Öffnungen/6546 Byte; Windows 190,82 s, 0,265625 CPU-s, 29.495.296 Byte RSS-Spitze, Kern 6 Öffnungen/6792 Byte; 10 native Leseoperationen/5660 Byte. Je 5 Versuche, 4045/990 Byte Request/Response; kein Upload in den Ruhephasen. Nicht mit Wire-Bytes oder einem stundenlangen Endgerätetest gleichsetzen.
- Frontend: 10 axe-Scans ohne bestätigte WCAG-Verletzung; zunächst 9 ARIA-Fälle zur manuellen Prüfung, danach korrigiert. Kontrast über komplexen Hintergründen verbleibt unentscheidbar. Tastatursprung und erhaltene Hash-Navigation getestet. Drei Offline-Neunavigationen pro WebKit-Runner, Linux und macOS. [Browser-CI](https://github.com/tamorok44/dalton-dashboard/actions/runs/46366673247). UI02 bleibt 15, UI04 bereits 20.
- Offline-Abnahmeakte: 37 Fälle, geprüfte Artefakt-/Beleg-Hashes, getrennte Rollen/Ressourcen, Kostenbestätigung, kein Release-Authority-Bit. [Abnahmeakte](Abnahmepaket.md). Keine externen Fälle als bestanden markiert.
- Zwei ältere HTML-/Inventar-Assertions auf die neue Semantik angepasst, ohne Sortier- oder Levelregression aufzugeben; CI am korrigierten Stand separat auswerten. Keine neue Gesamtwertung für unverändert fehlende Provider-/Spiel-/Endgerätenachweise.

## Alle 55 Kriterien und vier Produktmatrizen

| Kriterium | Gewicht | Gesamt I/T/E | Frontend I/T/E | Backend I/T/E | Windows I/T/E | macOS I/T/E | Technische Bewertung | Externer/weiterer Beleg |
|---|---:|---|---|---|---|---|---|---|
| ARC01 Zerlegung | 2,00 % | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | Keine relevante weitere Zerlegung belegt. | Bei Änderung: neue Architekturgrenzen prüfen. |
| ARC02 gemeinsame Master | 2,00 % | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | Vollständiges Master-/Fallback-Inventar als technisches Ziel. | Echte neue Katalogquellen und Herkunft bestätigen. |
| ARC03 Versionierung | 2,00 % | 20/20/0 | 20/20/0 | 20/20/0 | 15/15/5 | 15/15/5 | Bereits volle Gesamtwertung; Produktsignatur nicht simulieren. | Tatsächliche Deployment-IDs, Paketidentität und Freigabe. |
| ARC04 Grenzen/Isolation | 2,00 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/15/5 | 15/15/5 | Lokale Prozess- und Cache-Grenzen testbar; Task-/LaunchAgent-Sperren ergänzt. | Reale Redis-/Blob-Ressourcentrennung, Rollen, Benutzergrenzen. |
| ARC05 Betriebsverträge | 2,00 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | Offline-Abnahmeakte mit Rollen-/Identitätsgates umgesetzt. | Benannte Rollen, externe Übergabe und reale Artefakte. |
| CODE01 Syntax | 1,60 % | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | Syntaxmatrix vorhanden; keine künstliche zusätzliche Sprache. | Nur bei geänderter Laufzeit neue Gegenprobe. |
| CODE02 Lesbarkeit/Wiederverwendung | 1,60 % | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | Gezielte Dokumentation komplexer Zustände sinnvoll; kein Umbau allein für Punkte. | Neue unabhängige Codebeurteilung bei größerem Umbau. |
| CODE03 Fehlerpfade | 1,60 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/15/5 | 15/15/5 | Native Recovery, Offline-Fehler und PWA-Navigation ergänzt. | Echte Providerfehler, Spiel- und installierte Gerätepfade. |
| CODE04 Konkurrenz/Monotonie | 1,60 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/20/0 | 15/20/0 | Native Watcher-Exklusivität und Sperren geprüft; keine unklare Sperre automatisch stehlen. | Altwriter-Stopp und reale konkurrierende Betriebsprozesse. |
| CODE05 Eingabeverträge | 1,60 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/15/5 | 15/15/5 | Synthetische Eingabeverträge und Paketprüfung vorhanden. | Physische Plattformübergabe und reale Spielprofile. |
| DB01 Modell | 2,60 % | 15/15/5 | N/A | 15/15/5 | 15/15/5 | 15/15/5 | Kein weiteres Modell ohne Bedarf ändern. | Altbestandsinventar und realer Versionsanker. |
| DB02 Transaktionen | 2,60 % | 15/15/5 | N/A | 15/15/5 | 15/15/5 | 15/15/5 | Lokale Redis-Transaktionen und RDB-Belege vorhanden. | Upstash-/Blob-Konsistenz, Fristen, echte Rollen. |
| DB03 Cache/Kompression | 2,60 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/15/5 | 15/15/5 | Native Dateiöffnungen, Wiederholungen und Bytes gemessen; längere skalierte Probe möglich. | Reale Bandbreite, Daten-/Buildvolumen und Cachewachstum. |
| DB04 Live-/Restore-Beleg | 2,60 % | 5/5/15 | N/A | 5/5/15 | 0/5/15 | 0/5/15 | Lokaler RDB-Teilnachweis vorhanden; Bridge-Restore mit Testkonfiguration wäre technisch möglich. | Providerbackup, privater Blob-Klon, RPO/RTO und Rollen. |
| DB05 Aufbewahrung/Datenschutz | 2,60 % | 10/15/5 | 10/15/5 | 10/15/5 | 10/15/5 | 10/15/5 | Offline-Aufbewahrungsinventar und Ablauf-/Auskunftsprüfung technisch ergänzbar; keine echten Archive löschen. | Echte Nutzungsrechte, Bestände, Zugriff und Retention. |
| SRC01 Zuordnung | 1,60 % | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | Zuordnung vollständig bewertet; keine Zusatzpunkte für hypothetische Quellen. | Neue Quellen erst bei tatsächlicher Zuordnung. |
| SRC02 Übersetzungs-/Buildbelege | 1,60 % | 15/15/5 | 15/15/5 | 15/15/5 | N/A | N/A | Keine strittigen Zahlen ohne Quellenbeleg als wahr setzen. | Aktuelle Originaltexte, Ränge, Build, Spiel-/Quellenbelege. |
| SRC03 Aktualität | 1,60 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | Staleness- und Versionsschutz bereits getestet. | Frische real genutzter Spiel- und Providerdaten. |
| SRC04 Nutzungsrechte/Live-Rohprofile | 1,60 % | 5/5/15 | 5/5/15 | 5/5/15 | 5/5/15 | 5/5/15 | Keine Nutzungsrechte aus technischer Verfügbarkeit ableiten. | Bestätigte Nutzungs-/Archivierungsrechte und echte Rohprofile. |
| SRC05 Lückenführung | 1,60 % | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | Vollständiges maschinenlesbares Lückeninventar je Build wäre sinnvoll. | Fehlende Quellinhalte nur mit echter Evidenz schließen. |
| FACH01 Basisabläufe | 2,80 % | 20/20/0 | 20/20/0 | 20/20/0 | 15/15/5 | 15/15/5 | Basisabläufe automatisiert vorhanden; keine Duplikatproben. | Installierte Anwendung, echte WoW-/Provider-E2E. |
| FACH02 Quellenkontrolle | 2,80 % | 15/15/5 | 15/15/5 | 15/15/5 | N/A | N/A | Keine neuen Regeln aus Fixtures ableiten. | Echte Serverfreischaltungen und aktuelle Quellen. |
| FACH03 Regelmodell | 2,80 % | 15/15/5 | 15/15/5 | 15/15/5 | N/A | N/A | Regelmodell belegt; Unsicherheiten bleiben gesperrt. | Aktuelle Frost-/Rang-/Pet-Regeln am Spiel oder Originalbeleg. |
| FACH04 Grenzfälle | 2,80 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/15/5 | 15/15/5 | Fehler- und Wiederanlaufregressionen erweitert; keine Spielrandfälle erfinden. | Aktuelle Spielrandfälle und integrierte Gerätepfade. |
| FACH05 Spiel-/Personevidenz | 2,80 % | 10/10/10 | 10/10/10 | 10/10/10 | 0/0/20 | 0/0/20 | Keine Spielerevidenz simulieren. | WoW-Servergrant, Ränge, Pets, autorisierte Person-/Gerätenutzung. |
| SEC01 Auth-Bausteine | 3,20 % | 20/20/0 | N/A | 20/20/0 | 20/20/0 | 20/20/0 | Auth bereits voll bewertet; alte ungebundene Akten gesperrt. | Betriebsrollen unter SEC02/SEC05 separat. |
| SEC02 tatsächliche Zugriffsgrenzen | 3,20 % | 10/10/10 | 10/10/10 | 10/10/10 | 10/15/5 | 10/15/5 | Lokale Benutzer-/Datei-ACLs weiter prüfbar, aber nicht mit echten Zugriffsrollen gleichsetzen. | Physische Providertrennung, anonyme Blob-Ablehnung, tatsächliche Benutzer. |
| SEC03 Validierung/Secrets | 3,20 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | Validierungs- und Geheimnisgrenzen lokal getestet; native ACL-Tests vertiefbar. | Tatsächliche Deploy-Secrets, Dateirechte und Altbestand. |
| SEC04 Archiv-/Replaygrenzen | 3,20 % | 15/15/5 | N/A | 15/15/5 | 15/15/5 | 15/15/5 | Restore-/Replay-Regression vorhanden. | Echte anonyme Providerabweisung, Altarchive, Restore-Replay. |
| SEC05 Scope/Rechte | 3,20 % | 10/10/10 | N/A | 10/10/10 | 10/15/5 | 10/15/5 | Native Benutzergrenzen lokal prüfbar; keine Produktionsrollen verändern. | Preview-/Produktionsrollen, Altwriter, private Archivrolle, Gerätebefugnisse. |
| PERF01 App-Warmtest | 1,60 % | 15/15/5 | 15/15/5 | N/A | N/A | N/A | Browser-CPU-Drosselung vorhanden; reale Last nicht vortäuschen. | Schwache Endgeräte, echte Daten- und Netzprofile. |
| PERF02 DOM-Effizienz | 1,60 % | 20/20/0 | 20/20/0 | N/A | N/A | N/A | DOM-Effizienz voll bewertet. | Physische Last separat. |
| PERF03 Cache/Budget | 1,60 % | 15/15/5 | 15/20/0 | 15/15/5 | 15/15/5 | 15/15/5 | Cache-first Shell und begrenzte Retry-/I/O-Messung ergänzt; längere Skalierung sinnvoll. | Tarife, Providerverbrauch, reale Bandbreite. |
| PERF04 Nutzergeräte/Serverlast | 1,60 % | 10/10/10 | 10/15/5 | 10/10/10 | 10/15/5 | 10/15/5 | Native Drei-Minuten-Probe bestanden; längere Läufe bis 3600 s konfigurierbar. | Mehrstündige reale Nutzung, Wire-Bytes, schwache Geräte, WoW und Provider-p95/p99. |
| PERF05 Kostenbelege | 1,60 % | 5/5/15 | N/A | 5/5/15 | 5/5/15 | 5/5/15 | Keine Kosten aus synthetischen Nutzungszahlen ableiten. | Projektbezogene Zähler, Preise, kostenlose Restkontingente. |
| UI01 Struktur/Wiedererkennung | 1,60 % | 20/20/0 | 20/20/0 | N/A | 15/15/5 | 15/15/5 | Gesamtwertung bereits voll; Bedienhinweise für Watcher aktualisiert. | Native Übergabe und tatsächliche Installationsoberfläche. |
| UI02 Barrierefreiheit | 1,60 % | 15/15/5 | 15/15/5 | N/A | 5/10/10 | 5/10/10 | 10 axe-Sichten ohne bestätigte Verletzungen, ARIA und Tastatursprung korrigiert. | Kontrast über Bild-/Verlaufshintergründen, Screenreader, native Assistenztechnik. |
| UI03 responsive Stichproben | 1,60 % | 20/20/0 | 20/20/0 | N/A | N/A | N/A | Responsive Browserstichproben vollständig bewertet. | Physische Geräte unter UI05. |
| UI04 Update/Offline-Breite | 1,60 % | 20/20/0 | 20/20/0 | N/A | 10/15/5 | 15/15/5 | WebKit-Offline-Neunavigation und native Wiederanlaufprüfung ergänzt. | Physische PWA-Updates und native vollständige Offline-Upgrades. |
| UI05 native Plattformabdeckung | 1,60 % | 10/10/10 | 10/10/10 | N/A | 15/15/5 | 15/15/5 | Echte Windows-Scheduler- und macOS-LaunchAgent-CI; Produktpunkte angepasst. | Physische Windows-/Mac-Geräte, iPhone, Android, WoW-Client, Intel/Gatekeeper. |
| OPS01 Deployment-Identität | 1,40 % | 20/20/0 | 20/20/0 | 20/20/0 | 15/15/5 | 15/15/5 | Identität automatisiert; Abnahmeakte verifiziert Hashes. | Reale Deployment-/Paketzuordnung und Freigabe. |
| OPS02 Cron-Stabilität | 1,40 % | 15/15/5 | N/A | 15/15/5 | 15/15/5 | 15/15/5 | Native Scheduler/launchd-Wiederanlauf bewiesen. | Realer Cron-Tageslauf, echte Anmeldesitzungen und Dauerbetrieb. |
| OPS03 CI/Beobachtbarkeit | 1,40 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | CI-Reports, neue Messprotokolle und Abnahmeakte vorhanden. | Externe Log-/Artefaktbelege, echte Überwachung. |
| OPS04 Wiederherstellungspraxis | 1,40 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | Lokaler Restore und Recovery bereits nachgewiesen; keine unsichere Sperrübernahme. | Gemeinsamer Providerrestore, Altwriter-Stilllegung, RPO/RTO. |
| OPS05 reale Kontingente | 1,40 % | 5/5/15 | N/A | 5/5/15 | 5/5/15 | 5/5/15 | Keine realen Kontingentwerte aus Fixtures. | Reale Anbieterzähler und bestätigte Restkontingente. |
| QA01 Node-Matrix | 1,00 % | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | 20/20/0 | Node-Matrix vollständig. | Weitere Runtimes nur bei tatsächlichem Bedarf. |
| QA02 Module/Negativfälle | 1,00 % | 20/20/0 | 20/20/0 | 20/20/0 | 15/15/5 | 15/15/5 | Neue Paketnegativfälle automatisiert; Gesamtwertung voll. | Physische Integrationen separat. |
| QA03 Browsertests | 1,00 % | 20/20/0 | 20/20/0 | N/A | N/A | N/A | Browserabdeckung vollständig; WebKit zusätzlich stabilisiert. | Physische Browser-/Geräteprobe separat. |
| QA04 unabhängige Referenztests | 1,00 % | 20/20/0 | 15/15/5 | 20/20/0 | 10/10/10 | 10/10/10 | Vorliegende unabhängige lokale Review nicht durch eigenen Test ersetzen. | Unabhängige erneute Gegenprüfung der geänderten Pfade und echte E2E. |
| QA05 echte Storage-/Gameplay-Tests | 1,00 % | 15/15/5 | 15/15/5 | 15/15/5 | 10/10/10 | 10/10/10 | Echte lokale Redis-Tests vorhanden. | Isolierter Upstash-/Blob-Lauf, tatsächliches Spiel, vollständige E2E. |
| FUT01 Spielklassen | 0,60 % | 20/20/0 | 20/20/0 | 20/20/0 | N/A | N/A | Klassenabdeckung voll bewertet. | Aktuelle Inhaltsgeltung bei neuem Build prüfen. |
| FUT02 versionsgebundene Regeln | 0,60 % | 15/15/5 | 15/15/5 | 15/15/5 | 10/15/5 | 10/15/5 | Versions-/Vertragsakte vorhanden; zusätzliche Upgrade-Kombinationen technisch testbar. | Tatsächlich gelebte Vertragswechsel und Regrants. |
| FUT03 Roster/Bridge | 0,60 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | Wachstum nicht durch Freischalten fremder Charaktere erzwingen. | Reale Registrierung und kontrollierte Rosterfreigabe. |
| FUT04 Code-/Datenwachstum | 0,60 % | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | 15/20/0 | Skalierte synthetische Quarantäne-/Cache- und DOM-Budgets sinnvoll. | Reale Datenvolumina, reale Providerkontingente. |
| FUT05 Übergabe | 0,60 % | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | 15/15/5 | Einheitliche Abnahmeakte mit 37 Prüffällen umgesetzt. | Tatsächliche Rollenzuordnung, Übergabe und unabhängige Freigabe. |

## Grenzen und Entscheidungen

Die bedingten Zielwerte sind bewusst konservativ und überschreiben keine historische Evidenz. ARC02, CODE02, DB05, SRC05 und FUT04 sowie produktbezogene lokale ACL-, Eingabe-, Restore- und Skalierungsproben sind weitere technische Arbeit, soweit sie einen realen Nutzen und einen noch offenen Befund haben. Sie sind mit dieser Iteration nicht vollständig umgesetzt. Die 3-Minuten-Probe ist eine reproduzierbare Dauerstichprobe, kein Stunden-/Tagesbeleg; eine separate längere Probe ist konfigurierbar. Bereits vollständig bewertete Kriterien werden nicht künstlich wiederholt. Sicherheitsgrenzen haben Vorrang: keine automatische Übernahme einer möglicherweise noch aktiven verwaisten Sperre, keine Rechteerweiterung, kein Löschen echter Archive, keine Spielerfreischaltung, kein produktiver Deployment-/Cron-Lauf. Die verbleibende externe Differenz ist nur ein rechnerisches Potential, keine Zusage, dass alle Restpunkte ausschließlich durch einen einzelnen erfolgreichen Test vergeben werden können. Vier Produkte wie in der Matrix; Add-on-Schnittstelle bleibt bei 63,06 bis neuer realer Evidenz. Produktion und PR-Freigabe unverändert gesperrt.
