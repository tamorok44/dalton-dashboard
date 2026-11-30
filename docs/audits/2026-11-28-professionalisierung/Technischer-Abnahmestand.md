# Technischer Abnahmestand des Dalton-Ökosystems

Stand 29.–30. November 2026. Technischer Kandidat `1202ef87a5647ad0ee3eb2a538b49de6161c2a24` auf `audit-remediation/p0-20261126`. Ausgangscommit `915153579659503a58cabf006cef90673a17ec61`. Produktive Anwendung und Daten blieben außerhalb der Prüfung. [Kandidat](https://github.com/tamorok44/dalton-dashboard/commit/1202ef87a5647ad0ee3eb2a538b49de6161c2a24) · [Draft PR #116](https://github.com/tamorok44/dalton-dashboard/pull/116) · [Issue #121](https://github.com/tamorok44/dalton-dashboard/issues/121)

## Umsetzung und Architektur

| Bereich | Umsetzung | Entscheidung |
| --- | --- | --- |
| Beide Bridges | Wiederanlauf mit gestaffeltem Retry bei Verbindungsfehlern, Sperrkonflikten und ausstehenden Beobachtungen. Dateiwächter erholen sich nach Änderungen an der SavedVariables-Struktur. Eine verlorene Bestätigung verwendet beim Retry dieselbe Übertragungs-ID. Eine neue Rückkehr zu früheren Spielwerten wird übertragen. Einmalübertragungen melden unbestätigte Übertragungen als Fehler. | Inhaltsvergleich dient dem lokalen Sparen von Uploads. Die Übertragungs-ID umfasst den Erfassungsstand. Offline verwendet die Bridge den letzten verfügbaren gültigen SavedVariables-Stand, da überschriebenen Zwischenständen die Quelldatei fehlt. |
| macOS Bridge | Das Installationsverzeichnis wird dem ausführenden Benutzer mit Modus `0700` zugeordnet. Die `.command`-Dateien und beide Mach-O-Dateien haben ausführbare ZIP-Rechte. | Apple Silicon und Intel bleiben in einem Spielerpaket mit Auswahl durch den vorhandenen Installer. |
| Windows Bridge | Reproduzierbare PE32+-Zielvorgabe. Installation, Wiederaufnahme, Bestätigung und Widerruf warten auf das Ende der GUI-Binärdatei und werten ihren Exitcode aus. Der Hub prüft eine einzelne gültige Codezeile vor der Zwischenablage. | Native Pakete deaktivieren das automatische Laden fremder `.env`- und Bun-Konfigurationen. Absichtlich gesetzte Startparameter behalten ihre Bedeutung. |
| Dashboard Frontend und PWA | Installations- und Übertragungshinweise vor bestätigter Add-on-Synchronisation. Der Übergang von ausstehend zu bestätigt wird auch bei unveränderter Sync-ID sichtbar. Fehlende Orts-, Zauber-, Instanz- und Werkstattwerte erhalten verständliche Bezeichnungen. App-Shell v107 wird geschlossen aktualisiert. | Ein noch ausstehender Stand hält die betroffene Add-on-Ansicht zurück. Unabhängig bestätigte Profildaten bleiben sichtbar. Der Versionsaufruf bleibt kompakt. |
| Backend und Datenhaltung | Tageslauf liest private Archive authentifiziert zurück und bindet SHA-256, Pfad, Roster, Tagesbeleg und die aktuelle Profilgeneration. Der atomare Index-Commit vergleicht die exakten Rosterbytes. Bei unbestätigtem Rücklesen bleibt die bekannte Digest-Referenz für den Wiederanlauf erhalten. Öffentliche Profilleser melden bei einer inkonsistenten Wiederherstellung HTTP 503. | Eine bestätigte Tagesaktualisierung und ein geprüftes Archiv sind eigenständige Belege. Die normale Profilausgabe liest Roster und kompakte Generation in einem MGET. Nur wenn der kompakte Profilbeleg fehlt, prüft sie zusätzlich die Abwesenheit und historische Metadaten. |
| Backup und Wiederherstellung | Versionen, eingebettete Tagesbelege und unabhängige Inventur werden abgeglichen. Die Offline-Abnahme lädt eine physische RDB-Kopie in einen zweiten Redis-Prozess. Der Offline-Archivprüfer prüft die tatsächlichen Gzip-Dateien und die neu berechnete Archivqualität. | Projektion, lokale Dateiverifikation und attestierte Bindung am Provider sind eigenständige Schritte. Offene Belegkonflikte sperren die Aktivierung. |
| Add-on | Relay verarbeitet wiederholte Einträge, veraltete Bestätigungen, historische Konfigurationen und Änderungen der Uhr sicherer. Die regulären Spiel- und alternativen Übertragungswege bleiben verfügbar. | Lua 5.1 und die bestehende SavedVariables-Schnittstelle bleiben die Kompatibilitätsbasis. |
| Versionierung und CI | Getrennte Frontend- und Backend-Quellnachweise binden dieselbe Dashboard-Revision. Add-on, Node-Companion und beide Bridges erhalten reproduzierbare ZIP-Pakete. Die Offline-CI prüft Netzgrenzen und verwendet feste Redis-Images und Node-Versionen. | Beide Dashboard-Komponenten verwenden weiterhin ein gemeinsames Deployment. Bridges und Add-on tragen `0.1.0-beta.3`. Die Bridge verwendet weiterhin Transportkennung `0.1.0-beta.1`. |

Die Ausgangsbewertung und die vier Produktumfänge bleiben in der gewichteten Matrix nachvollziehbar. Die neue Bewertung zählt nur belegte Verbesserungen. [Gesamtmatrix mit 55 Kriterien](Qualitaetsmatrix-Produktprogramm.md) · [Vier Produktteilmatrizen](Produktteilmatrizen-Produktprogramm.md) · [Versionen und Artefaktregeln](../../releases/README.md)

| Produkt | Ursprünglich | Unabhängige Ausgangsabnahme | Jetzt | Freigabeempfehlung |
| --- | ---: | ---: | ---: | --- |
| Gesamtsystem | 59,70 | 72,65 | **74,05** | Technischer Prüfstand für die isolierte Abnahme dokumentiert. Bis zum Ziel fehlen 20,95 Punkte. |
| Frontend und PWA | 64,71 | 76,53 | **77,05** | Browser- und Offline-Abnahme fortführen. Physische Mobilgeräte und Assistenztechnik bleiben offen. |
| Backend und Dateninfrastruktur | 57,57 | 70,67 | **72,27** | Technisch für die isolierte Provider-Abnahme vorbereitet. Physische Bindungen, Rechte, Quoten und gemeinsamer Restore bleiben offen. |
| Windows Bridge | 56,66 | 62,67 | **63,08** | Native CI und Paketierung bestanden. Installation, Autostart und Signatur im vorgesehenen Benutzerumfeld abnehmen. |
| macOS Bridge | 56,66 | 63,14 | **63,54** | Beide Zielarchitekturen paketiert. Installation und Autostart auf Intel und Apple Silicon sowie Signierung und Notarisierung abnehmen. |

Die gemeinsame Add-on-Schnittstelle erreicht **63,06** Punkte. Ingame-Nachweise fehlen. Der Bewertungszuwachs im Gesamtsystem stammt aus getesteten Fehlerpfaden, lokalen Restore-Belegen und dem abgesicherten Verfahren zur Wiederherstellung. [Begründung der Einzeländerungen](Kandidatenvergleich.md)

## Befunde und Abnahmekriterien

| Befund | Priorität | Ergebnis und nachgewiesenes Abnahmekriterium |
| --- | --- | --- |
| A381-01 | P1 | Tageslauf verwirft fehlende, nicht lesbare und abweichende Archive. Ein verifiziertes Original kann wiederverwendet werden. Ein PUT mit anschließend nicht lesbarem Objekt liefert HTTP 503 und hält die Digest-Referenz. |
| A381-02 | P1 | Restore verweigert Profilversionen und Tagesbelege oberhalb der wiederhergestellten Generation. Fehlende, manipulierte oder widersprüchliche Belege sperren die Projektion. Aus dem konsistenten Klon kann ein neuer Writer die Generation fortschreiben. |
| Folgeprüfung Tageslauf | P1 | Ausstehendes Refresh ersetzt keinen bestätigten Archivbeleg. Bei Rosterwechsel bleiben historische private Pfade erhalten. Ändert sich der Roster parallel, scheitert der Index-Commit ohne Änderung am Tageszeiger. |
| Folgeprüfung Profilleser | P1 | Roster und kompakte Generation konnten nach Teilrestore gleichzeitig widersprüchliche HTTP-200-Antworten liefern. Die erste Profilausgabe verweigert den Konflikt und lässt die Originaldaten unverändert. Nach konsistenter Wiederherstellung wird wieder HTTP 200 geliefert. |
| A381-03 | P2 | Die Offline-Datenabnahme lädt Redis-Daten physisch zurück. Ein historischer Leser und die Archivdateien werden separat geprüft. |
| A381-04 | P2 | OCI-Image-Digests, Node-Versionen, Git-/libatomic-Paketstand, Netz- und Belegpflicht sind hinterlegt. Die Git-/libatomic-Paketauflösung im Containerbuild folgt weiterhin den Debian-Sicherheitsupdates. |
| Windows-Prozessbestätigung | P1 | Der native Runner zeigte, dass PowerShell bei einer GUI-Binärdatei vor dem Prozessende fortfahren konnte. Einrichtung, Abschluss und Widerruf warten jetzt explizit auf den Exitcode. Der CI-Fixture-Prozess prüft tatsächliche Verzögerung, gehaltene Sperre und Erhaltung der lokalen Konfiguration beim verweigerten Widerruf. |
| Windows-Rückfall mit PowerShell 5.1 | P1 | Die neue Gegenprobe deckte auf, dass die Drei-Parameter-Überladung von `File.Replace` einen übergebenen PowerShell-`$null` als ungeeigneten Pfad behandelte. Der Installer übergibt einen typisierten Nullwert. Ein Fehler während des Ersetzens oder Wiederherstellens entfernt den Sicherungsstand nicht. [Vorherige native Gegenprobe](https://github.com/tamorok44/dalton-dashboard/actions/runs/46320720732/job/141527972031) |
| Offline-Archivqualität | P2 | Formell korrekte Redis-Metadaten mit fälschlich als vollständig gemeldeten Gzip-Inhalten werden verworfen. Ältere Archive ohne optionale Detailklassifizierung bleiben bei gültigen Kernbelegen lesbar. |
| Bridge und Relay | P2 | Retry, Abbruch und Wiederanlauf erhalten Belege und erlauben spätere Spielzustandswechsel. Defekte oder veraltete Relay-Zustände können gültige aktuelle Transfers nicht bestätigen. Die bestehende Preview-CLI-Meldung bleibt erhalten. |
| Benutzerführung und Versionsnachweise | P2 | Die Oberfläche unterdrückt Synchronisations-Platzhalter. Das Paket dokumentiert die tatsächlich gemeldete Produktversion und die separate Transportkennung. |

## Verifikation des Kandidaten

Alle fünf GitHub-Workflows des exakten technischen Kandidaten sind erfolgreich abgeschlossen. Ein vorheriger Browserlauf auf `a2fd249` meldete in Linux WebKit einen Offline-Fehler. Beim aktuellen Kandidaten wurde der erste Linux-WebKit-Job abgebrochen. Der Wiederholungslauf hat dieselben Offline-Assertions bestanden. Die Ursache der früheren Abweichung ist offen. [Browser-Wiederholung](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114388/job/141652391319)

| Prüfblock | Ergebnis und Grenze |
| --- | --- |
| Geordnete lokale Tests | Node 22.23.5 mit Redis 7.0.15 und Node 26.13.1 mit Redis 8.0.2 jeweils **179/179**. Null fehlgeschlagene Prüfungen. Die Zählung umfasst Skriptläufe, Syntax- und Datengates. |
| Datenintegrität und Geräte-API | Unabhängige Prüfung mit **15/15** Gruppen je Redis-Version für den identischen Backend-Quellstand, vier weitere Gruppen je Redis-Version in echter Laufzeit und separate Geräte-/ACL-Suite. [Backend-Quellvergleich](https://github.com/tamorok44/dalton-dashboard/compare/2d5c4c504c5ee804131b450dc259e275df15ba96...1202ef87a5647ad0ee3eb2a538b49de6161c2a24) · [Geräte-Workflow](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114399) · [Offline-Workflow](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114475) |
| Browser und PWA | **19/19** Browser- und Gerätevarianten sowie **5/5** PWA-Läufe. Geprüft wurden ausstehende und bestätigte Übertragungen, Lazy Loading, Tastaturnavigation und Leerdaten. Unabhängiger Upgrade-Test v106 → v107 auf Chromium und WebKit mit 23 Shell-Dateien und ohne API-Daten im Cache. Die unabhängige Probe lief auf `72f16ec` mit übereinstimmenden Frontend-Bestandteilen. Mobile Geräte wurden emuliert. [Browser-Workflow](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114388) |
| Paketierung und Lua | Add-on- und ZIP-Fixtures einschließlich **10/10** Lua-5.1-Prüfgruppen und **3/3** Python-ZIP-Tests. macOS-Kompilate und ZIP-Rechte für Apple Silicon und Intel. Auf einem Windows-Runner liefen die echte GUI-Binärdatei und PowerShell 5.1 mit synthetischen Eingaben, Sperr-/Sicherungskontrollen und einer simulierten Zwischenablage. [Paket-Workflow](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456) · [Nativer Windows-Nachweis](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/job/141529216427) |
| Release-Identität | Frontend und Backend führen getrennte Quellverträge für `0.1.0-beta.2`. Der gemeinsame Rollout-Nachweis bindet beide. macOS, Windows, Add-on und Companion tragen `0.1.0-beta.3`. [Dashboard-Quellnachweise](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114357) · [Versionsregister](../../releases/products.json) |

### Testpakete

Die folgende Paketliste referenziert die Artefakte des exakten Kandidaten im bestehenden GitHub-Workflow. Die ZIP-Dateien sind für isolierte Abnahmen gebaut. Für die Auslieferung an Endanwender gelten weiterhin Signierung, Geräteprüfung und Freigabe.

| Paket | Artefakt für Spieler oder Tester | Artefakt für Betrieb |
| --- | --- | --- |
| Windows Bridge `0.1.0-beta.3` | [Spielerpaket](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/artifacts/15333743222) | [Betreiberpaket](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/artifacts/15334061709) |
| macOS Bridge `0.1.0-beta.3` | [Spielerpaket](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/artifacts/15333524296) | [Betreiberpaket](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/artifacts/15333579004) |
| WoW-Forever-Add-on `0.1.0-beta.3` | [Add-on-Testpaket](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/artifacts/15334251194) | [Node Sync Companion](https://github.com/tamorok44/dalton-dashboard/actions/runs/46321114456/artifacts/15334081676) |

Die Paket-Inventur enthält die SHA-256-Digests der GitHub-Transportarchive. Innerhalb jedes Archivs liegt die zum Produkt-ZIP gehörende Nachweisdatei mit dessen eigener Prüfsumme und Git-Revision. Der native Windows-Fixture-Lauf maß im Leerlauf 27,6 MB Working Set und im viersekündigen Messfenster keinen CPU-Zuwachs auf Auflösung des Runners. [Paket-Inventur](tests/paketinventur-1202ef8.jsonl)

## Gegenprobe und Reproduktion

Die unabhängigen Datenproben laufen mit realem Redis 7.0.15 unter Node 22.23.5 und Redis 8.0.2 unter Node 26.13.1. Je Kombination bestehen 15 Prüfgruppen. Eine getrennte RDB-Instanz bestätigt Typen, exakte Bytes und absolute Ablaufzeiten. Redis-ACLs bleiben ein separater Wiederherstellungsschritt. Bei einem absichtlich beschädigten Stand darf der kompakte Endpunkt weiterhin einen Versionshinweis liefern. `/api/characters` liefert dazu HTTP 503 ohne Charakterdaten. Eine konsistente Wiederherstellung liefert wieder übereinstimmende Profilgenerationen und gestattet den kontrollierten Folgewriter. [Redis 7](tests/abschluss-2d5c4c5-redis7.jsonl) · [Redis 8](tests/abschluss-2d5c4c5-redis8.jsonl) · [Prüfcode](tests/abschluss-proben-2d5c4c5.mjs)

Die Gegenprobe nutzt einen temporären Checkout des Kandidaten, den historischen Leser `5a577232d4a07ef8cc032e100fccaed97d77c93d`, vorbereitete Node-Abhängigkeiten und einen Linux-C-Compiler. Redis muss über Unix-Sockets arbeiten können. Node und Redis können vor dem Aufruf über `PATH` ausgewählt werden. `AUDIT_REDIS_SERVER` und `AUDIT_REDIS_CLI` akzeptieren alternative lokale Programmpfade.

```sh
audit=docs/audits/2026-11-28-professionalisierung/tests
capture=$(mktemp -d)
cc -O2 "$audit/unix-only-381049f.c" -o "$capture/unix-only"
AUDIT_EXPECT_REV=$(git -C "$candidate" rev-parse HEAD) \
  "$capture/unix-only" node "$audit/abschluss-proben-2d5c4c5.mjs" "$candidate" "$historical"
```

Die Betriebssystemgrenze erlaubt Unix-Sockets und sperrt IP-Sockets im Prüfprozess. Der Redis-HTTP-Transport und die privaten Blob-Streams sind synthetisch. Der zweite Redis-Prozess liest das lokal erzeugte RDB. Keine Probe in diesem Bericht verwendet Produktivzugänge oder ruft einen Provider-Runtime-Endpunkt auf.

Vier Fristgruppen je Redis-Version wurden zusätzlich mit den unverkürzten Zeitgrenzen am Kandidaten `a2fd249` ausgeführt. Sie umfassen SIGKILL mit ausstehender Beobachtung, einen über die Arbeitsfrist hinaus zurückgehaltenen Request-Body, einen serverseitig abgewiesenen verspäteten Profilcommit und verspätete Cache- und Historienmutationen. Die Antwort bei verspätetem Profilcommit und beim verspäteten Request-Body lag lokal bei rund 22 Sekunden. Der Prozessabbruch erhielt die ausstehende Beobachtung bytegenau. Nach dem Lease-Ablauf konnten andere Charaktere, der Tageslauf und der ursprüngliche Sync kontrolliert fortfahren. Die 30-Sekunden-Grenze folgt hier aus dem Konfigurationsvertrag. Ihr Einhalten in Vercel ist Teil der offenen Betriebsabnahme. [Gemessene Zeiten](platform/Fristnachweis-a2fd249.json)

Zur Reproduktion der Fristgruppen den historischen Audit-Commit `3a85be91ac60a7563281cc42ea60bbe79fa6d155` in einen eigenen Checkout übernehmen und den [Fixture-Patch](platform/historische-fristen.patch) anwenden. Die Zeitgrenzen bleiben unverändert. Der Patch bindet die aktuellen Fehlerfelder, Redis-Command-Argumente und synthetischen Klassenstammdaten.

```sh
git -C "$timing_audit" apply "$report_directory/platform/historische-fristen.patch"
for mode in crash-and-shared-lease late-request-body late-core-commit late-cache-and-history; do
  "$capture/unix-only" node "$timing_audit/docs/audits/2026-11-27/pr116-recheck-4e7c1f0/deadline-cases.mjs" "$candidate" "$mode" || exit
done
```

## Voraussetzungen für die Veröffentlichung

| Einstufung | Offene Voraussetzung | Abnahmekriterium |
| --- | --- | --- |
| P1 Betrieb | Isolierte reale Upstash-, Vercel-Blob- und Functions-Abnahme | Vorhandene kostenfreie Testressourcen, physisch getrennte IDs und eng begrenzte Rollen attestieren. Schreib-/Leserechte, anonyme Archivabweisung, Zeitgrenzen, Cron und Restkontingente am Ziel nachweisen. Redis- und Blob-Backups gemeinsam in einem leeren Klon einspielen. RPO und RTO messen. [Betriebsabnahme](platform/Isolierte-Betriebsabnahme.md) |
| P1 Betrieb und Datenschutz | Stilllegung alter Writer, alte öffentliche Archive und verbindliche Aufbewahrung | Serververweigerung für alte Identitäten und einen positiven Lesekontrollbeleg je Bindung vor dem Export festhalten. Archive und Medien getrennt inventarisieren und Aufbewahrungs- und Nutzungsrechte verifizieren. Altbestände bleiben bis zur gesonderten Entscheidung erhalten. [Cutover](platform/Cutover.md) · [Aufbewahrung und Datenherkunft](Datenherkunft-und-Aufbewahrung.md) |
| P1 Endanwenderfreigabe | Native Windows- und macOS-Abnahme | Paket unter einem normalen Benutzerkonto installieren, koppeln, aktualisieren und deinstallieren. Autostart, Abbruch, Wiederanlauf und Entzug prüfen. macOS auf Apple Silicon und Intel, einschließlich Gatekeeper und Notarisierung. Unter Windows Signatur und Aufgabenplanung prüfen. [Geräteabnahme](Geraete-und-Spielabnahme.md) |
| P1 Fachfreigabe | Aktueller WoW-Forever-Client, Frost, Vermächtnis, Pet und Relay | Genaue Build-/Hotfix-ID und nachvollziehbare Beobachtung für Erfrierung, Eisige Finger und effektive Mindeststufen belegen. Geblockte Regeln bleiben bis dahin gesperrt. Add-on, Direkt- und alternativen Übertragungsweg bis in die Oberfläche einschließlich Ressourcen auf schwächerem Gerät verifizieren. [Geräte- und Spielabnahme](Geraete-und-Spielabnahme.md) |
| P2 Produktqualität | Reale Mobile-PWA, Assistenztechnik, Last und Kontingente | Installation und Aktualisierung auf iOS und Android, Bedienung mit Assistenztechnik, Offline-Wiederaufnahme und repräsentative kalte sowie warme Last mit gemessenen Providergrenzen. Vorläufige p95-Werte bleiben an die jeweilige Prüfumgebung gebunden. |
| P3 Wartung | Vorgelagerte Paketquellen und Langzeitwachstum | Paketversionsänderungen und Sonderfall-Raten beobachten. Mit Provider-Nachweis Größe, Alter und Aufbewahrung der Quarantäne sowie die zusätzliche Archivleseoperation messen. |
| P3 Wartung | Verwaiste lokale Verwaltungssperre nach einem harten Abbruch | Wiederanlauf der Kopplungsakte erfolgt nach der Prüfung der laufenden Prozesse und dem kontrollierten Entfernen der verwaisten Sperre. Ein automatischer Rückgewinnungsmechanismus benötigt eine plattformübergreifend eindeutige Zuordnung lebender Eltern- und Kindprozesse. [Bridge-Betrieb](../../dalton-sync-companion.md) |

Die für eine spätere Umschaltung zuständigen Betriebsrollen bestätigen gemeinsam die Zielbindung, die Aufbewahrungsentscheidung, das Wartungsfenster und den kompatiblen Rückfallanker. Nach erfolgreicher Wiederherstellung und ausdrücklicher Freigabe folgt zuerst die kompatible Backend-API, dann die Dashboard-Leser und die überwachten Tages- und Einzelsynchronisationen. Signierte Bridges und das kompatible Add-on folgen nach ihrer jeweiligen Geräte- und Spielabnahme. Auffälligkeiten sperren die neuen Writer und lösen den vorbereiteten Rollback aus. [Veröffentlichungsreihenfolge und Rückfall](platform/Cutover.md)

### Beleglage zu den Spielregeln

Die erneute Quellensuche ergab die offizielle Beschreibung eines maximalen Vermächtnisvorsprungs von fünf Stufen und den bekannten Frostnova-Hotfix. Aus beiden Angaben lassen sich weder die gemeinsam genutzten Auslöser von Erfrierung und Eisige Finger noch die genaue Ladungszahl pro Flächenaktion ableiten. Die auf den Spielbuild gebundene Talentregel und die dokumentierten Praxisprüfungen bleiben maßgeblich. Erwartete Werte für den Produktivbetrieb werden erst nach einem bestätigten Ingame-Nachweis übernommen. [Blizzard zu Vermächtnis](https://news.blizzard.com/en-us/article/24307383/get-to-know-the-world-of-warcraft-forever-legacy-system) · [Blizzard-Hotfixes](https://news.blizzard.com/en-us/article/24315281/wow-forever-hotfixes-november-13-2026) · [Abnahme der Frostpfade](../../talent-planner-frost-final-path-review-2026-11-26.md)
