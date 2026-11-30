# Technisches Freigabegutachten vom 30. November 2026

**Entscheidung:** Produktkandidat `819dc2fa103f7cae12983f80ee4df5e3d16856f5` ist für die vorbereitete isolierte Abnahme geeignet. Die Produktionsfreigabe bleibt gesperrt. Die Produktprüfung hat keinen neuen P0/P1 im geprüften Delta bestätigt. Die behobenen Lab-Befunde betreffen ausschließlich den Recovery-Prototyp und stehen im getrennten Commit `4d41f98eba15e46b001ef44f03cbbd295b6c9e07`. Der Lab-Stand erteilt keine Backup-, Restore-, Aktivierungs- oder Cutover-Freigabe. Die 37 externen Fälle bleiben offen. [PR #116](https://github.com/tamorok44/dalton-dashboard/pull/116) · [Unveränderter Prüfauftrag](Codex-Abschlussauftrag-819dc2f.md)

## Produktprüfung und Freigabe je Bereich

| Bereich | Ergebnis | Empfehlung |
| --- | --- | --- |
| Backend beta.3, Gesamtdeployment beta.6 | Die private Blob-Gegenprobe reproduzierte unterschiedliche DNS-Groß-/Kleinschreibung für dasselbe Objekt. Der Kandidat kanonisiert nur den Host. Pfad, Authority, SHA-256 und Größenbindung bleiben getrennt geprüft. Der exakte lokal isolierte Redis-7/8-Lauf besteht die Negativfälle einschließlich explizitem HTTPS-Standardport. Ein erneuter realer Blob-Roundtrip **nach** dem Fix ist noch offen. Die Upstash-Korrektur arbeitet mit lokalen Kopien von KEYS und ARGV. Der reale Redis-Harness am exakten Kandidaten und die lokale HTTPS-Kette belegen die Korrektur. Lock, Deadline, Permit, exakte Gerätezustandsbindung, Widerruf, Wiederholung und Versionen wurden erneut mit echten lokalen Redis-Instanzen geprüft. | Isolierte B1–B7-Abnahme nach bestätigten Zielen, Rollen und Kosten. |
| Frontend beta.5 | Kein Frontend-Diff seit der unabhängigen Bewertung. Browserprüfung des exakten Kandidaten einschließlich Intel-WebKit im Ersatzlauf belegt cachegebundene Offline-Neustarts. Physische Geräte und Assistenztechnik fehlen. | Isolierte M1–M3- und Assistenzabnahme. |
| Windows Bridge beta.7 | Kern und Wrapper sind im Delta unverändert. Nativer CI-Paketlauf, rund einstündige synthetische Laufzeitprobe und unveränderte Vertragsversionen. Die reale isolierte HTTPS-Kette verwendet die Node-CLI, nicht die native EXE. | Physische N1–N6 auf Windows einschließlich Installations-/Signierungsweg. |
| macOS Bridge beta.6 | Intel erfolgreich, inklusive Laufzeit und LaunchAgent; arm64 kompiliert. Der abgebrochene ARM-Job liefert keinen Ausführungsbeleg. Der Intel-Ersatzworkflow hat einen anderen Workflow-SHA und prüft explizit den Produktcheckout `819dc2f`. | Getrennte N1–N6 für Intel und ARM einschließlich Gatekeeper. |
| Gemeinsames Add-on beta.3 | Add-on, SavedVariables, Relay und Bridge-Kern sind gegenüber dem Vorgänger unverändert. Paketbytes stimmen in beiden CI-Vergleichen überein. Echtes WoW, Spielregeln und Relay sind offen. Keine Neubewertung des ergänzenden Add-on-Scores 63,06. | Lokale Ingame-Abnahme W1–W5. |

Die kostengebundene Lab-Vorgängerversion ersetzt weder eine geschützte vollständige Kandidaten-API noch ein reales PWA-Upgrade. Die 5 USD waren ein einmaliger Genehmigungsrahmen. Die Rechnung nach dem vollständigen Nutzungsfenster fehlt. Es wurden für diese Gegenprüfung keine Provider-Builds, Provider-Schreibzugriffe oder kostenpflichtigen Ressourcen veranlasst. [Reales Upstash-Ergebnis am Kandidaten](https://github.com/tamorok44/dalton-dashboard/actions/runs/46475248870) · [Isolierte HTTPS-Kette](https://github.com/tamorok44/dalton-dashboard/actions/runs/46482801512) · [Intel-Ersatzlauf](https://github.com/tamorok44/dalton-dashboard/actions/runs/46482610669) · [Provider- und Kostenbelege](Lab-Nachweise-2026-11-30.json)

## Befunde des getrennten Lab-Prototyps

| Priorität | Befund und Stellen im Ausgangsstand | Gegenprobe, Behebung und Rest |
| --- | --- | --- |
| P1 | `scripts/isolated-backup-engine.mjs:90–118`: Der Hash bestätigte die DUMP-Bytes. Der unabhängige Inhaltswert wurde erst nach der Zielmutation herangezogen. Ein intern inkonsistenter Export konnte das Ziel teilweise verändern. | Zwei lokale Regressionen auf Redis 7 und 8 dekodieren fünf Typen einschließlich Binärstring in einem getrennten Redis mit privatem Unix-Socket. Eine inkonsistente Zeile wird vor **jedem** Redis-/Blob-Zielschreiben abgewiesen. Unterbrechung, Wiederanlauf und idempotente Wiederholung sind getestet. Cloud-Route `api/recovery.js` des Review-Branches antwortet vor jeglichem Providerkontakt mit 503. Historische Cloud-Ergebnisse bleiben auf ihren damaligen Stand beschränkt. |
| P1 | `scripts/qa-archive-relocation.mjs:22–58`: Es wurden referenzierte Archive geprüft, jedoch kein vollständiges physisches Inventar verlangt. Vorschlagsbefehle konnten den Tag mit der neuesten Zeile als Zeiger auswählen, auch bei fehlgeschlagenem Archiv. | Quelle und Ziel müssen die vollständigen erwarteten Pfadmengen angeben; fehlende, doppelte und nicht referenzierte Einträge werden abgewiesen. Die Projektion erzeugt keine ausführbaren Index-/Zeigermutation. Neun lokale Gruppen mit exakten Kandidatenmodulen bestanden. Betreiber müssen die unabhängigen vollständigen Auflistungen und ursprünglichen Zeiger separat authentifizieren. |
| P2 | `scripts/product-recovery-policy.mjs:15–49` und `scripts/isolated-backup-engine.mjs:14`: Schlüsselfamilien, Redis-Typ und TTL waren unvollständig gekoppelt. Gültige Prozentkodierung war zwischen Komponenten inkonsistent. | Autoritative Typen und persistente TTL sind verbindlich, Legacy- und Quarantänefamilien respektieren ihre enge Rolle. Gültige kanonische Prozentkodierung im Beobachtungs-Build wird akzeptiert, fremder Scope, Steuerzeichen und nicht kanonische Schreibweisen werden verworfen. Zehn Offline-Gruppen bestanden. Die typisierte Quarantäne-Policy ist keine Freigabe der quarantänisierten Kataloge oder alten Geräteberechtigungen. |
| P2 | `scripts/persist-isolated-backup.mjs:26–36`: Nach Abbruch zwischen atomarer Veröffentlichung und Bereinigung konnte das veröffentlichte verschlüsselte Backup wegen des zweiten Links nicht gelesen werden. | Nur der passende private temporäre Link desselben Inodes wird als unterbrochene Veröffentlichung anerkannt. Fremde Links bleiben gesperrt. Zehn lokale Datei- und Authentifizierungschecks bestanden. |
| P2 | `scripts/isolated-backup-engine.mjs:62–117`: Der Sammelumfang war erst bei der Verschlüsselung als Gesamtbytes begrenzt. Die Wiederaufnahme prüfte Mitgliedschaft mehrfach in linearen Listen. | Inkrementelles Gesamtbudget während der Inventur, begrenzte Ziele und Sets zur Mitgliedschaftsprüfung. TTL wird auch vor verspätetem Schlüsselimport geprüft. Große vollständige Bestände und Streaming-/RTO-Grenzen werden erst im isolierten B4-Lauf beurteilt. |
| P3 | Native GitHub-Workflows melden die auslaufende Node-20-Runtime gepinnter Actions. | Wartungspunkt. Kein Anlass, in dieser Abnahme weitere Produktänderungen oder CI-Läufe auszulösen. |

### Grenzen der Vertrauenskette

Der Bundle-Hash benötigt eine vertrauenswürdige externe Übergabe, der Schlüssel eine getrennte Verwahrung. Der unabhängige Decoder vergleicht DUMP-Inhalt und Typ mit dem separat gelesenen Inhalt. Die Laufzeit kann externe Angaben zu Rollenzuordnung, Ziel-IDs, Writer-Freeze, stillgelegten Zugangsdaten und Vollständigkeit des physischen Inventars nicht selbst bezeugen. Bei den historischen Lab-Läufen standen zwei Redis-Datenbanken, aber nur ein physischer privater Blob-Store mit getrennten Präfixen zur Verfügung. Die jetzige Korrektur wurde ausschließlich lokal gegen synthetische Daten getestet. Das Verfahren ist ein **isolierter Restore-Prototyp**. Zum belastbaren Backup gehören zusätzlich vollständiger Export, unabhängige Inventur, physisch getrenntes Blob-Ziel, überprüfte Schlüsselverwahrung, versionierte Katalog- und Relocation-Policy sowie beobachtete RPO/RTO, Regrant und Folgewriter. Aktivierung und Veröffentlichungsfreigabe sind gesperrt.

## Nachweise und Artefaktidentität

- Lokal am exakten Produktstand: `test-audit-p0.mjs` mit Redis 7 und 8 bestanden. `test-acceptance-packet.mjs` und `test-product-release.mjs` bestanden. Im Lab-Review Redis-7/8-DUMP-Vorabprüfung, zehn Policy-, zehn Verschlüsselungs-/Datei- und neun Archivprüfungen bestanden. Das sind gezielte Wiederholungen, keine wiederholte Vollinventur.
- Reguläre Produkt-CI: Dashboard, isolierte Datenabnahme und Geräteberechtigungen erfolgreich. Add-on- und Browser-Gesamtläufe blieben wegen abgebrochener Mac-Jobs formal fehlgeschlagen. Die ausgeführten Windows-/Linux-/Add-on-Bereiche und der anschließend erfolgreiche Intel-Ersatzlauf decken die beobachteten Plattformen ab. Die Ursache des ARM-Abbruchs ist unbelegt. [Fortschreibung mit getesteten Grenzen](Fortschreibung-819dc2f-HTTPS-Policy.md) · [Exakter Intel-Ersatzlauf](https://github.com/tamorok44/dalton-dashboard/actions/runs/46482610669)
- Die gesonderte Prüfung der GitHub-Originaldateien bestätigte zehn äußere Archive, acht innere ZIPs und 14 Belege. Alle sechs aktuellen inneren Bridge-/Companion-/Add-on-ZIPs stimmen mit den jeweiligen CI-Nutzlasten von `a78cae9` überein. Die äußeren Archive können aufgrund anderer Evidenzdateien abweichen. Beim Mac-Ersatzlauf lautet der Workflow-SHA `73d8dae4a1c3adae34481d0022593940fe85324a`, Checkout und Metadaten nennen `819dc2f`. [GitHub-Originalprüfung](https://github.com/tamorok44/dalton-dashboard/actions/runs/46484163223) · [Maschinenlesbarer Originalnachweis](CI-Originalpakete-819dc2f.json)
- Separater Hashvergleich mit den vorhandenen lokalen ZIPs aus `b333486`: Beide macOS-Varianten sind bytegleich mit den aktuellen CI-Innenarchiven. Beide Windows-Varianten weichen ab. Dies belegt die macOS-Paketgleichheit über die unveränderten Paketquellen hinweg. Es belegt keinen vollständigen unabhängigen Rebuild des exakten Produktstands. Ohne Originaldateien auf dem Vergleichshost bleibt die Windows-Ursache offen. Keine CRLF- oder Toolchain-Ursache unterstellen.

## Bewertung der Qualitätsmatrizen

Die unveränderten 55 Gewichte summieren sich auf 100. Die Produktwerte verwenden jeweils nur die anwendbaren Kriterien und dieselben Gewichte. Von 20 Rubrikpunkten pro Kriterium wird auf die Prozentpunkte des betreffenden Bereichs umgerechnet. Neue Punkte gibt es nur in DB04 und SEC02 für begrenzte reale Backend-Nachweise sowie in PERF04 und QA04 für die Bridge-Langzeit- und Paketprüfungen. Kein externer Prüffall wurde dadurch geschlossen. [Maschinenlesbare Bewertungsmatrix](Qualitaetsmatrix-819dc2f.json) · [Zuordnung der Lab-Teilbelege](Qualitaetszuordnung-2026-11-30.md)

| Bereich | Kriterien | Vorher | Jetzt | Fehlend bis 95 |
| --- | ---: | ---: | ---: | ---: |
| Gesamt | 55 | 75,75 | 77,20 | 17,80 |
| Frontend | 46 | 78,20 | 78,20 | 16,80 |
| Backend | 47 | 74,20 | 75,85 | 19,15 |
| Windows | 47 | 66,84 | 67,59 | 27,41 |
| macOS | 47 | 66,38 | 67,13 | 27,87 |

**T** bezeichnet einen technisch auswertbaren Rest. **E** setzt einen externen Nachweis voraus. Die Zeilen nennen jeweils den kleinsten sinnvollen nächsten Nachweis zum Schließen der jeweiligen Lücke. Die späteren Punkte ergeben sich aus dem beobachteten Ergebnis, keine Abnahmehandlung vergibt automatisch die Maximalpunkte.

| Kriterium | Gewicht | Gesamt | Frontend | Backend | Windows | macOS | Fehlender Nachweis |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| ARC01 Zerlegung | 2,00 | 20 | 20 | 20 | 20 | 20 | Maximalpunkte beibehalten. |
| ARC02 gemeinsame Master | 2,00 | 20 | 20 | 20 | 15 | 15 | E · Bridge- und Add-on-Quellenregister gegen das tatsächlich installierte Spielpaket und dessen aktivierte Datenadapter abgleichen (W1/N1). |
| ARC03 Versionierung | 2,00 | 20 | 20 | 20 | 15 | 15 | T+E · Für Windows die Byteabweichung mit Original- und Rebuild-ZIP je Datei aufschlüsseln. Für beide Plattformen die installierten Vorgänger-/Kandidatenversionen und den Übergang in N3 belegen. |
| ARC04 Grenzen/Isolation | 2,00 | 15 | 15 | 15 | 15 | 15 | E · Redis und Blob je mit physisch getrennter Ziel-ID attestieren. Zweite Rolle liest zurück und scheitert am Schreiben. Geschützte Bridge-HTTPS-Origin und Geräte-Scope nachweisen (B1/N1). |
| ARC05 Betriebsverträge | 2,00 | 15 | 15 | 15 | 15 | 15 | E · Einen vollständigen festgehaltenen Restore mit Zielvertrag, Abnahmekriterien, Operator und unabhängigem Prüfer ausführen (B4/B7). |
| CODE01 Syntax | 1,60 | 20 | 20 | 20 | 20 | 20 | Maximalpunkte beibehalten. |
| CODE02 Lesbarkeit/Wiederverwendung | 1,60 | 15 | 15 | 15 | 15 | 15 | E · Im vollständigen Inventur-/Restore-Lauf den Pfad je Schlüssel- und Archivfamilie nachvollziehen. Erst konkrete unklassifizierte Laufzeitverzweigung bearbeiten (B4). |
| CODE03 Fehlerpfade | 1,60 | 15 | 15 | 15 | 15 | 15 | E · Unterbrechung während echtem Vercel-Refresh und während realer Installation auslösen. Neustart mit Journal und verifiziertem Endzustand beobachten (B2/N4). |
| CODE04 Konkurrenz/Monotonie | 1,60 | 15 | 15 | 15 | 15 | 15 | E · Zwei kontrollierte konkurrierende Schreiber an der isolierten Zielumgebung mit altem Writer gesperrt beobachten. Generationen und Ablehnungen protokollieren (B2/B7). |
| CODE05 Eingabeverträge | 1,60 | 15 | 15 | 15 | 15 | 15 | E · Altes und aktuelles Bridge-Paket am isolierten API-Endpunkt nacheinander koppeln. Abweichenden Scope und alte widerrufene Bindung ablehnen (N1/N3/N5). |
| DB01 Modell | 2,60 | 15 | – | 15 | 15 | 15 | E · Vollständige physische Schlüssel-/Typ-/TTL-Inventur mit v1/v2-Abgleich und zugeordnetem Blob-Manifest aufnehmen (B4/B7). |
| DB02 Transaktionen | 2,60 | 15 | – | 15 | 15 | 15 | E · Produkt-Synchronisation und Tageslauf mit realen Test-Anbieterrollen vom Fencing bis zum bestätigten Wiederanlauf ausführen (B2/B3). |
| DB03 Cache/Kompression | 2,60 | 15 | 15 | 15 | 15 | 15 | E · Kalte und warme Lesewege sowie Schreib-, Retry-, Netzwerk- und Archivkosten unter derselben Test-Inventur messen (B5). |
| DB04 Live-/Restore-Beleg | 2,60 | 5 → 10 | – | 5 → 10 | 5 | 5 | E · Vollständigen isolierten Export in separate Redis-/private Blob-Ziele wiederherstellen. Unabhängige Byte-, Inventur-, Typ-, TTL- und Referenzprüfung plus RPO/RTO und Folgewriter belegen (B4). |
| DB05 Aufbewahrung/Datenschutz | 2,60 | 15 | 10 | 15 | 10 | 10 | E · Datenverantwortliche bestätigen Klassen, Löschfristen und Rechte. Reale Altarchiv-Inventur und isolierte Frist-/Löschprobe gegen die Regel abzeichnen (B6). |
| SRC01 Zuordnung | 1,60 | 20 | 20 | 20 | 20 | 20 | Maximalpunkte beibehalten. |
| SRC02 Übersetzungs-/Buildbelege | 1,60 | 15 | 15 | 15 | – | – | E · Die offenen Rohstrukturzeilen und zwölf quantitativen Talenttexte am exakten WoW-Build mit Originalquelle/Spielmessung auflösen (W4). |
| SRC03 Aktualität | 1,60 | 15 | 15 | 15 | 15 | 15 | E · Einen frischen realen WoW-Stand und aktuelle Armory-/Archivbelege über Sync und Tageslauf erfassen (B3/W1/W2). |
| SRC04 Nutzungsrechte/Live-Rohprofile | 1,60 | 5 | 5 | 5 | 5 | 5 | E · Nutzungsrechte für die tatsächlich eingesetzten Quellen schriftlich bestätigen und ein autorisiertes Profil je benötigter Datenfamilie belegen (B6/W2). |
| SRC05 Lückenführung | 1,60 | 20 | 20 | 20 | 15 | 15 | E · Offene Spiel- und Quellenlücken am exakten Clientbuild mit realen Versions-/Typdaten bestätigen und den Installationsumfang je Bridge verifizieren (N1/W4). |
| FACH01 Basisabläufe | 2,80 | 20 | 20 | 20 | 15 | 15 | E · Auf normalen physischen Testkonten installieren, koppeln und synchronisieren. Erfolgreichen Codepfad und Widerruf erfassen (N1/N5). |
| FACH02 Quellenkontrolle | 2,80 | 15 | 15 | 15 | – | – | E · Reale Serverfreischaltungen und Referenzprofile mit Quellen- und Buildbindung erfassen und gegeneinander prüfen (W2/W4). |
| FACH03 Regelmodell | 2,80 | 15 | 15 | 15 | – | – | E · Wirksame Frost-/Vermächtnis-/Pet-Regeln über reproduzierbare Beobachtungen am aktuellen Build belegen (W4). |
| FACH04 Grenzfälle | 2,80 | 15 | 15 | 15 | 15 | 15 | E · Reale negative Antworten und Ausfallfälle für Restore, Tageslauf und WoW-Grenzwerte erfassen (B3/B4/W4). |
| FACH05 Spiel-/Personevidenz | 2,80 | 10 | 10 | 10 | 0 | 0 | E · Autorisierte Spielteilnehmer melden tatsächliche Servergrants, Ränge, Frost- und Pet-Werte samt Build (W2/W4). |
| SEC01 Auth-Bausteine | 3,20 | 20 | – | 20 | 20 | 20 | Maximalpunkte beibehalten. |
| SEC02 tatsächliche Zugriffsgrenzen | 3,20 | 10 → 15 | 10 | 10 → 15 | 15 | 10 | E · Redis- und Blob-Rollen auf physisch getrennten Zielen mit zweitem Konto prüfen. Native Benutzer- und Dateigrenzen auf realen Geräten nachweisen (B1/N1/N5). |
| SEC03 Validierung/Secrets | 3,20 | 15 | 15 | 15 | 15 | 15 | E · Verwahrung und Rotation des Schlüssels für den realen Backup-Satz sowie echte OS-Schutz-/Dateirechte je Gerät unabhängig prüfen (B4/N1). |
| SEC04 Archiv-/Replaygrenzen | 3,20 | 15 | – | 15 | 15 | 15 | E · Privatarchiv-Referenz und DUMP-Inhalt vor Restore binden und Altgrants nach Rückspielen und Neukopplung am Ziel nachweislich abweisen (B4/N3/N5). |
| SEC05 Scope/Rechte | 3,20 | 10 | – | 10 | 10 | 10 | E · Schreib-/Lesekonten und ihre Provider-Ziel-IDs getrennt attestieren. Ein ausgeschiedener Altwriter und ein widerrufenes Gerät müssen abgewiesen werden (B1/B7/N5). |
| PERF01 App-Warmtest | 1,60 | 15 | 15 | – | – | – | E · Kalt-/Warmstart sowie wiederholte PWA-Navigation auf echten iOS-/Android-Geräten mit demselben Artefakt messen (M1/M3). |
| PERF02 DOM-Effizienz | 1,60 | 20 | 20 | – | – | – | Maximalpunkte beibehalten. |
| PERF03 Cache/Budget | 1,60 | 15 | 15 | 15 | 15 | 15 | E · Lesen, Schreiben und Retry bei Tageslauf und realem Gerätewechsel erfassen. Cache- und Providerbudget mit demselben Zeitfenster vergleichen (B3/B5/N2). |
| PERF04 Nutzergeräte/Serverlast | 1,60 | 10 | 10 | 10 | 10 → 15 | 10 → 15 | E · Backend-Mischlast mit Fehlern und pro Lastgruppe belastbarer Stichprobe, ARM nativ sowie Ressourcenmessung auf realen Spielergeräten und im Spiel (B5/N2/M3/W5). |
| PERF05 Kostenbelege | 1,60 | 5 | – | 5 | 5 | 5 | E · Endgültige Providerabrechnung inklusive Abnahmezeitraum gegen freigegebenen einmaligen Rahmen und unveränderte Fixkosten abgleichen (B5). |
| UI01 Struktur/Wiedererkennung | 1,60 | 20 | 20 | – | 15 | 15 | E · Auf realen Windows-/Mac-Geräten Installer/Update-Dialoge und OS-Schutztexte prüfen (N1/N3). |
| UI02 Barrierefreiheit | 1,60 | 15 | 15 | – | 5 | 5 | E · Screenreader, Tastatur, Fokus und Kontrast auf illustrierten Flächen mit echter Assistenztechnik prüfen. Bridge-Statusmeldungen in den Bedienablauf einbeziehen. |
| UI03 responsive Stichproben | 1,60 | 20 | 20 | – | – | – | Maximalpunkte beibehalten. |
| UI04 Update/Offline-Breite | 1,60 | 20 | 20 | – | 10 | 15 | E · Native Update-/Offline-Folge vom echten Bundle und bestehenden Journal bis zum bestätigten Wiederanlauf belegen (N3/N4/M2). |
| UI05 native Plattformabdeckung | 1,60 | 10 | 10 | – | 15 | 15 | E · Echte Windows-, Intel- und ARM-Installationen sowie iPhone-/Android-Shell auflisten. ARM-CI deckt zusätzlich Laufzeit ab, physische Geräte bleiben erforderlich (N1/N2/M1). |
| OPS01 Deployment-Identität | 1,40 | 20 | 20 | 20 | 15 | 15 | E · Binärpaket und OS-Vertrauensnachweis auf realen Bridge-Geräten zur installierten Version binden (N1/N3). |
| OPS02 Cron-Stabilität | 1,40 | 15 | – | 15 | 15 | 15 | E · Tageslauf mit realer Scheduler-Konfiguration, Reserve und tatsächlichem Archivbeleg messen. LaunchAgent/Task Scheduler nach echter Anmeldung prüfen (B3/N2). |
| OPS03 CI/Beobachtbarkeit | 1,40 | 15 | 15 | 15 | 15 | 15 | E · Alert-/Quotensignal bei isoliertem Fehler tatsächlich auslösen und persistente Abnahmebelege zuordnen (B2/B5). |
| OPS04 Wiederherstellungspraxis | 1,40 | 15 | 15 | 15 | 15 | 15 | E · Kompletten Produkt-Restore und kontrollierten Wiederanlauf mit beobachteten RPO/RTO und geprüftem Cutover-Fragebogen durchführen (B4/B7/N4). |
| OPS05 reale Kontingente | 1,40 | 5 | – | 5 | 5 | 5 | E · Kontingent vor und nach B1–B7 und die nachgelagerte Rechnung mit Zeitraum, Projektbindung und zweiter Rolle erfassen (B5). |
| QA01 Node-Matrix | 1,00 | 20 | 20 | 20 | 20 | 20 | Maximalpunkte beibehalten. |
| QA02 Module/Negativfälle | 1,00 | 20 | 20 | 20 | 15 | 15 | E · Native Negativfälle auf physischen Geräten einschließlich abgebrochener Installation, Offline-Widerruf und fehlerhaftem Autostart (N4–N6). |
| QA03 Browsertests | 1,00 | 20 | 20 | – | – | – | Maximalpunkte beibehalten. |
| QA04 unabhängige Referenztests | 1,00 | 20 | 15 | 20 | 10 → 15 | 10 → 15 | T+E · Windows-Byteabweichung auf Mitgliedsebene eingrenzen und einen unabhängigen exakten Rebuild vergleichen. Für macOS zusätzlichen ARM-Lauf und fachlich unabhängige physische Wiederholung dokumentieren. |
| QA05 echte Storage-/Gameplay-Tests | 1,00 | 15 | 15 | 15 | 10 | 10 | E · Produktdaten- und Archivpfade auf zwei real getrennten Storage-Zielen sowie den tatsächlichen WoW-Client-/Relay-Pfad attestieren (B1/B4/W1–W5). |
| FUT01 Spielklassen | 0,60 | 20 | 20 | 20 | – | – | Maximalpunkte beibehalten. |
| FUT02 versionsgebundene Regeln | 0,60 | 15 | 15 | 15 | 10 | 10 | E · Versionierten Vertrag mit realer alter/neuer Kopplung, Geräte-Regrant und tatsächlicher Spieldatenversion nachspielen (N3/W1). |
| FUT03 Roster/Bridge | 0,60 | 15 | 15 | 15 | 15 | 15 | E · Einen zusätzlichen autorisierten Charakter und einen nicht autorisierten Charakter kontrolliert registrieren und im Relay unterscheiden (W3). |
| FUT04 Code-/Datenwachstum | 0,60 | 20 | 15 | 20 | 15 | 15 | E · Bridge-/Frontend-Grenzen mit einem großen wirklich zugelassenen Bestand auf normalem Client messen (N2/M3/W5). |
| FUT05 Übergabe | 0,60 | 15 | 15 | 15 | 15 | 15 | E · Operator und Prüfer führen die Akte vom isolierten Restore bis zur Geräte- und Spielabnahme aus und signieren getrennt (B4/N/W). |

## Verbindliche Restfolge

1. **B1–B7 zuerst.** Betreiber und unabhängiger Reviewer bestätigen getrennte Providerressourcen, Rollen und ein belastbares Kostenfenster. In der isolierten Teststrecke folgen die vollständige physische Inventur, korrigierter privater Blob-Roundtrip, gemessener Tageslauf und Restore, RPO/RTO, Regrant, Retention und Writer-Freeze. B4 und B7 sind zwingende Release-Gates. Eine Rechnung oder lesende Verwaltungsansicht allein belegt keinen bestandenen Test.
2. **N1–N6 auf Windows, Intel und ARM, 18 Fälle.** Originale Vorgänger-/Kandidatenpakete und OS-Schutz attestieren. Normale Konten, Start nach Anmeldung, Update, offline unterbrochene Installation, bestätigter Gerätewiderruf und sichere Deinstallation gemeinsam prüfen. Die Original-Windows-ZIPs beim selben Termin für den technischen Datei-/ZIP-Vergleich sichern. Kein zusätzlicher Provider-Build hierfür.
3. **M1–M3 auf iOS und Android, sechs Fälle, plus einmal Assistenztechnik.** Dieselbe geschützte HTTPS-Origin für Vorgänger und Kandidat verwenden. Installieren, umschalten, offline erneut öffnen und wieder online synchronisieren. Screenreader, Tastatur und Kontrast mit tatsächlicher Hilfstechnik dokumentieren.
4. **W1–W5 im echten WoW-Client.** Build, Version und autorisierte Spielkombination dokumentieren. Relay, SavedVariables, Grenzen der Spielregeln und Ressourcenwirkung messen. Eine öffentliche CurseForge-Verteilung gehört zu einer getrennten späteren Freigabe.

Die vier Gruppen ergeben weiterhin 37 offene Fälle. Die bestehende Akte bindet die aktuellen Produkt- und die Vorgängerpakete; fehlende Provider-, Rollen-, Kosten- und Deploymentatteste bleiben sichtbar. Kein Merge, keine Veröffentlichung. [Abnahmevorlage Schema 3](Abnahmevorlage-819dc2f.json) · [Ergebnis der Vollständigkeitsprüfung](Abnahmebereitschaft-819dc2f.json)
