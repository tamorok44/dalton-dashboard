# Einmalige Vorbereitung der externen Abnahme

Das neue Offline-Werkzeug erzeugt eine gemeinsame, maschinenlesbare Arbeitsakte für 37 Testfälle (Provider, native Geräte, mobile PWA, Spiel und Assistenztechnik). Es ruft keine Infrastruktur auf und enthält keine Zugänge. Die bestehenden detaillierten Abnahmebedingungen sind unverändert verbindlich.

1. Im unveränderten Checkout des zu prüfenden Kandidaten ausführen: `node scripts/acceptance-packet.mjs init "$(git rev-parse HEAD)" abnahme.json`.
2. Der Betreiber ergänzt die getrennten Projekt-, Redis-, Blob- und Deployment-IDs, die geschützte Test-Origin, die zweite Prüferrolle sowie die schriftlich bestätigte Kostenobergrenze der isolierten Teststrecke. Quotenbeleg als bereinigte lokale Datei ablegen und SHA-256 erfassen. Keine Tokens, Share-URLs, Passwörter oder realen Spielerdaten in diese Akte.
3. Die CI-Evidence-Dateien und originalen ZIPs der Spielerpakete sowie die getrennten Dashboard-Quellnachweise in einem lokalen Verzeichnis ablegen. Artefakt-IDs und frühere Upgrade-Paketidentitäten ergänzen. Das Werkzeug prüft Commit, Version, Verträge und tatsächliche ZIP-Hashes.
4. Die verantwortlichen Personen bearbeiten die vorbereiteten Testfälle nach den unveränderten [Betriebs-](platform/Isolierte-Betriebsabnahme.md), [Cutover-](platform/Cutover.md) und [Geräte-/Spielplänen](Geraete-und-Spielabnahme.md). Pro Fall nur bereinigte Nachweisdatei, SHA-256, UTC, Umgebung und Ergebnis dokumentieren. Eine bestandene lokale Fixture darf keinen externen Fall als bestanden markieren.
5. `node scripts/acceptance-packet.mjs check abnahme.json nachweise` listet fehlende oder inkonsistente Belege. Exit 2 bedeutet unvollständig, Exit 1 ungültig. Auch Exit 0 besagt nur strukturelle Vollständigkeit; die manuelle unabhängige Prüfung und ausdrückliche Produktfreigabe bleiben Pflicht.

Die Vorlage kann ausschließlich neu angelegt werden (kein Überschreiben bereits erfasster Nachweise). Sie vergleicht Test-/Produktionsidentitäten, Origin und Rollen, verwirft nicht vorgesehene Felder und akzeptiert keinen unbestätigten Kostenrahmen. Die strukturelle Prüfung kann die tatsächliche Identität, Richtigkeit und Zulässigkeit der externen Beobachtungen nicht selbst attestieren. Keine automatische Veröffentlichung oder produktive Migration.

## Gemeinsame Termine nach Gerät und Zuständigkeit

Der QA-Koordinator legt **eine** Akte für den exakten Commit an, lädt die CI-Pakete einmal herunter und hinterlegt vorherige Paket-Hashes, Geräte-Testkonten und dieselbe isolierte HTTPS-Origin. Alle Begleitpersonen tragen ihre Belege in dieselbe Akte ein. Kein Prüfer braucht Produktionszugang für einen Testlauf.

| Termin und Ausstattung | Verantwortlich | Prüffälle und Reihenfolge |
| --- | --- | --- |
| Betrieb, isolierter Lab-Zugang | Betrieb führt aus, zweiter berechtigter Prüfer zeichnet gegen, Datenverantwortliche liefern Rechtebelege | **B1–B7.** Zielidentität, Schutz, Rollen und kostenfreies Kontingent zuerst belegen (B1, B5 vor und nach dem Lauf). Unterbrechungen und Tageslauf (B2–B3) liefern Daten für den Restore (B4). Retention und Altwriter-Inventur (B6–B7) anhand derselben isolierten Bestandsaufnahme prüfen. Datenrechte und Laufzeitbefugnisse getrennt bestätigen. |
| Windows-Rechner mit normalem Testkonto und zweitem unabhängigen Testgerät | Windows-Testperson bedient, QA prüft am isolierten Endpunkt | **Windows N1–N6.** Erstinstallation und Anmeldung; danach von altem auf neues Paket und Neukopplung. Unterbrechung und offline fehlgeschlagenen Widerruf innerhalb derselben Sitzung testen. Deinstallation zuletzt. |
| Mac mit Apple Silicon | Mac-Testperson bedient, dieselbe QA-Rolle prüft | **arm64 N1–N6.** Gleiche Folge mit Gatekeeper und LaunchAgent. Vor dem Entfernen ein Test-Home mit Sonderzeichen verwenden, sofern verfügbar. |
| Intel-Mac | Intel-Testperson bedient, dieselbe QA-Rolle prüft | **x64 N1–N6.** Gleiche Folge und eigenes Paketprotokoll. Die arm64-Evidenz belegt Intel nicht. Ohne Intel-Gerät bleiben die sechs Fälle offen. |
| iPhone und Android-Telefon, optional einzeln vorbereitet | Je eine Testperson, QA schaltet die isolierte Origin einmal gemeinsam um | **iOS M1–M3 und Android M1–M3.** Alte PWA auf beiden Geräten installieren, dann dieselbe Origin auf den Kandidaten schalten. Update einmal online, danach Flugmodus, einmalige Offline-Neuöffnung und Rückkehr ins Netz. Im Anschluss die Ansichten und den ersten Talentkatalogabruf messen. |
| Desktop mit Hilfstechnik | Testperson mit Screenreader und QA | **Frontend-Assistenztechnik.** Kann im Windows- oder Mac-Termin nach derselben Kandidaten-Umschaltung stattfinden. Tastatursprung, sichtbaren Fokus, Navigation, Live-Status und Meldungen prüfen; Kontrast auf Bildern zusätzlich im Standardmodus und bei erhöhter Systemkontrastpräferenz kontrollieren. |
| WoW-Forever-Client, Hub und verfügbare Peers | Spiel-Tester koordinieren gemeinsam, QA sammelt bereinigte Belege | **W1–W5.** Build und Kandidatenpaket zuerst prüfen. Ein Spieltermin kann WoW-/SavedVariables-Verhalten, Relay, beobachtbare Spielregeln und aktive Ressourcenmessung verbinden. Für den Vergleich zu W5 eine gleichartige Route ohne Add-on ausführen. Echte SavedVariables bleiben lokal. |

N/M/W-IDs entsprechen den Schritten und Abnahmekriterien der [Geräte- und Spielabnahme](Geraete-und-Spielabnahme.md). Die sieben Betriebsfälle verwenden die [isolierte Betriebsabnahme](platform/Isolierte-Betriebsabnahme.md). Die Gruppen decken **7 + 18 + 6 + 1 + 5 = 37** Fälle ab. Ein zusammengefasster Termin ist kein zusammengefasster Nachweis. Pro Fall Ergebnis und Belegzuordnung festhalten. Fehlt ein Gerät, eine Rolle, eine kostenfreie isolierte Zielressource oder ein konkreter Spielnachweis, bleibt der jeweilige Fall offen.

Aus derselben Akte lässt sich mit `node docs/audits/2026-11-28-professionalisierung/abnahme-sitzungen.mjs abnahme.json` eine kurze Termin-Checkliste erzeugen. Sie gibt ausschließlich Commit, Rollen, Test-IDs und den erfassten Status aus. Der bereits beschriebene Aufruf `check` bleibt die Prüfung der tatsächlichen Belegdateien.

Zum historischen Quellstand `1ddebcc` gehört die archivierte [Abnahmevorlage](Abnahmevorlage-1ddebcc.json) mit fünf aktuellen CI-Artefaktzuordnungen und drei bekannten Vorgängerzuordnungen vor. Die Vorgänger-Hashes gehören zu den tatsächlich benutzten Dateien bzw. zur früheren Testbereitstellung. Diese Werte und die externen Nachweise bleiben in der Vorlage offen. Kopiere die Vorlage außerhalb des Repositories, bevor du eine reale Test-Origin oder personenbezogene Rollenzuordnungen einträgst.


## Belege mit dem aktuellen Prüfwerkzeug

Für eine neue Abnahme verwende eine mit `init` erzeugte Akte im Schema 3. Bestehende Akten im Schema 2 bleiben lesbar und verlangen unverändert den Nachweis ohne Zusatzkosten. Ausgefüllte Akten bleiben außerhalb des Repositories.

- Kandidat und Vorgänger als getrennte Artefakte erfassen. Für beide Bridge-Vorgänger das originale Spieler-ZIP und seine passende `.evidence.json` im Nachweisordner ablegen. In der Akte steht der SHA-256 des ZIPs. Beim Dashboard-Vorgänger die frühere isolierte Deployment-ID angeben und den SHA-256 der zugehörigen Datei `DaltonDashboard-Web-….evidence.json` erfassen. Deployment-Zuordnung und Origin werden zusätzlich manuell attestiert.
- Pro Prüffall eine UTF-8-JSON-Datei ablegen. Die Felder `commit`, `caseId`, `status`, `observedAt` und `environment` müssen den Werten in der Akte entsprechen. In `observation` steht kurz das tatsächliche Ergebnis und die Referenz auf gegebenenfalls beigefügte bereinigte Belege. Gemeinsame Mitschnitte können in mehreren Fallbelegen referenziert werden. Der Hash in der Akte gilt für die jeweilige Fall-JSON.
- Akten mit fehlenden Originalen oder nicht attestierter Vorgängerbereitstellung bleiben unvollständig. Ein strukturell vollständiger Satz geht an den zweiten Prüfer zur inhaltlichen Abnahme.


Für den korrigierten Produktstand liegt der [vorbereitete Abnahmebogen](Abnahmevorlage-b333486.json) mit den GitHub-Artefaktzuordnungen vor. Vor Befüllung lokal kopieren. Den geprüften Produktstand und den dokumentierten Browser-Prüfstand getrennt erfassen. [Gegenprüfung und technische Entscheidung](Gegenpruefung-1ddebcc.md)


## Kostenfreigabe für diese Abnahme (30.11.2026)

Der Auftraggeber hat den einmaligen Planungsrahmen von 5 USD für die isolierte Abnahme genehmigt; keine zusätzlichen Fixkostentarife. Dies ist kein technischer Provider-Cost-Cap. Schema 3 trennt daher genehmigtes Limit (`costLimitUsdCents=500`) und tatsächlich abgerechneten Zusatzaufwand (`actualAdditionalCostUsdCents`, auf volle USD-Cents aufgerundet). Die tatsächlichen Kosten dürfen erst nach dem vollständig vorliegenden, abgegrenzten Abrechnungsnachweis erfasst werden; bis dahin bleibt der Wert null. Abweichungen zwischen Zeitraum, Projekt, Commit, Kostenlimit und Abschlussabrechnung oder eine Überschreitung des Limits blockieren die strukturelle Freigabe. Die bestehenden Sicherheits-, Rollen-, Artefakt- und 37 Fallbelege bleiben unverändert.

Die getrennte Kostengenehmigungsdatei ist JSON mit exakt `commit`, `testProjectId`, `currency` (USD), `costLimitUsdCents`, `noNewFixedCosts` (true) und `observation` (Referenz auf dokumentierte Zustimmung). Der abgegrenzte, vollständige Abrechnungsbeleg ist JSON mit exakt `commit`, `testProjectId`, `currency`, `actualAdditionalCostUsdCents`, `noNewFixedCosts`, `periodStart`, `periodEnd` (UTC ISO mit Millisekunden) und `observation` (Referenz auf bereinigte Providerbelege). Beide Dateien und ihre SHA-256 werden in der lokalen Akte hinterlegt und von der zweiten Rolle inhaltlich geprüft. Die Prüfung bestätigt keine Kostenrechnung oder Identität allein anhand der JSON-Werte. Keine Zugangsdaten, personenbezogenen Angaben oder Abrechnungsdetails anderer Projekte veröffentlichen.

Die realen Redis-, Blob- und Tageslauf-Teilnachweise sind im [Gesamtauftrag #121](https://github.com/tamorok44/dalton-dashboard/issues/121) erfasst. Sie schließen noch keinen externen Fall. Der Produktcode für diese Teilnachweise ist a78cae924d07e4022f334806a92e35b1f20e97ce; der nachfolgende Abnahmewerkzeugstand verändert keine Laufzeitmodule.
