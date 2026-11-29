<!-- Generiert aus Qualitaetsmatrix.json durch qualitaetsmatrix.mjs. -->
# Neuberechnung der ursprünglichen Auditmatrix

**59,70 → 72,65 von 100.** Bewerteter Commit `381049f7eb189bddf5057a8d085bde32b1232889` am 2026-11-29. Geprüfte Redis-Schreibpfade und die lokale Offline-CI sind technisch verwendbar. Der Tagesabschluss und die Aktivierung aus einer Offline-Projektion bleiben gesperrt. Betriebs- und Spielnachweise bleiben offen.

Das Originalaudit bewertet `0608cf575f6e46e3bbdee800c790ce5ae7c13235`. Die elf Gewichte und fünf Sollkriterien je Bereich bleiben unverändert. Die Originalskala misst nachgewiesene Abdeckung in Schritten von 0, 5, 10, 15 und 20 Punkten. N/E bezeichnet fehlenden Nachweis. Offene Teilfragen erhalten keinen Annahmebonus. P0/P1, fehlende sicherheitskritische Betriebsnachweise und inkompatible Schnittstellen blockieren den jeweiligen Freigabeschritt unabhängig von der Punktzahl. [Originalmethodik](https://github.com/tamorok44/dalton-dashboard/blob/9a406cd623767162510f1ee4b4238e740d4bb22f/docs/audits/2026-11-26/Bewertungsmethodik.md) · [Auftrag](https://github.com/tamorok44/dalton-dashboard/issues/121)

Jeder Bereich addiert seine fünf Einzelwerte. Ein Einzelwert multipliziert mit dem unveränderten Bereichsgewicht und geteilt durch 100 ergibt seinen Beitrag zur Gesamtwertung. Die Produktmatrizen rechnen dieselben Gewichte anteilig nur auf anwendbare Kriterien. Ihre Werte fließen nicht zusätzlich in die 55 Gesamtkriterien ein. [Produktteilmatrizen](Produktteilmatrizen-Abnahme-381049f.md)

| Bereich | Gewicht | Original | Ist | Originalbeitrag | Ist-Beitrag | Offen bis zum Soll |
| --- | --- | --- | --- | --- | --- | --- |
| Architektur | 10 % | 70 | 85 | 7,00 | 8,50 | 1,50 |
| Programmcode | 8 % | 60 | 75 | 4,80 | 6,00 | 2,00 |
| Datenbanken | 13 % | 45 | 55 | 5,85 | 7,15 | 5,85 |
| Quellen und Datenqualität | 8 % | 65 | 70 | 5,20 | 5,60 | 2,40 |
| Fachmodule | 14 % | 70 | 75 | 9,80 | 10,50 | 3,50 |
| Sicherheit und Datenschutz | 16 % | 40 | 70 | 6,40 | 11,20 | 4,80 |
| Performance und Ressourcen | 8 % | 65 | 65 | 5,20 | 5,20 | 2,80 |
| UI und PWA | 8 % | 75 | 85 | 6,00 | 6,80 | 1,20 |
| Betrieb und Infrastruktur | 7 % | 50 | 65 | 3,50 | 4,55 | 2,45 |
| Qualitätssicherung | 5 % | 80 | 95 | 4,00 | 4,75 | 0,25 |
| Zukunftsfähigkeit | 3 % | 65 | 80 | 1,95 | 2,40 | 0,60 |

## Größte belegte Punktlücken

Die Tabelle ordnet die nach Gewicht größten Abstände zum Soll. Sie ist unabhängig von der Priorität eines bestätigten Freigabeblockers.

| Kriterium | Offen bis zum Soll | Verantwortung | Nächster Nachweis |
| --- | --- | --- | --- |
| DB04 Live-/Restore-Beleg | 2,60 | Betrieb / Entwicklung | Vollständigen Testprovider-Restore mit getrennter Inventur, Blob-Digest und konsistenter Folgegeneration abnehmen. |
| SEC02 tatsächliche Zugriffsgrenzen | 1,60 | Betrieb / Geräteabnahme | Erlaubte und verweigerte Operationen mit separaten Reader-/Writer-Rollen an einer attestierten Testinstanz durchführen. |
| SEC05 Scope/Rechte | 1,60 | Betrieb / Entwicklung | Scope-Mapping und Providerrollen nachvollziehbar attestieren. Nicht schreibberechtigte Rolle getrennt testen. |
| FACH05 Spiel-/Personevidenz | 1,40 | Spieltester / Datenredaktion | Bekannte/kontrollierte Charakterkonstellationen mit Build, Hotfix, Zeit und Rohbeobachtung der Freischaltung protokollieren. |
| DB05 Aufbewahrung/Datenschutz | 1,30 | Datenschutz / Betrieb | Stores zunächst nur nach Metadaten und Aufbewahrung klassifizieren. Private Zugriffe mit synthetischem Objekt belegen. |
| SRC04 Nutzungsrechte/Live-Rohprofile | 1,20 | Datenverantwortung / Betrieb | Aktuelle Anbieterbedingungen, projektspezifische Freigaben, zulässige Felder und Retention verbindlich abgleichen. |
| PERF05 Kostenbelege | 1,20 | Betrieb | Redis-, Blob- und Functions-Zähler je Test- und Betriebsrolle lesend attestieren. Kosten aus tatsächlich zugeordnetem Verbrauch ableiten. |
| OPS05 reale Kontingente | 1,05 | Betrieb | Read-only-Zugriff auf planbezogene Redis-, Blob- und Functions-Nutzung ermöglichen und Zahlen pro Produktpfad zuordnen. |
| CODE03 Fehlerpfade | 0,80 | Entwicklung | Fehlende Blob-Objekte, SHA-Abweichungen und auseinanderlaufende Quellgenerationen in Freigabe und Regression abdecken. |

## Bewertung der 55 Kriterien

### Architektur (10 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| ARC01 | Zerlegung | 20 | 20 | 20 | 2,00 | Dashboard, Backend, Lua-Module und plattformabhängige Wrapper folgen getrennten Laufzeitgrenzen. Beide Bridges teilen denselben Kern. | Keine eigenständige Änderung offen. Architekturgrenzen bei Vertragsänderungen erneut prüfen. | Entwicklung. Bei geänderter Schnittstelle Abhängigkeiten und Laufzeitgrenzen erneut in CI prüfen. | [SRC](#beleg-src) · [CORE](#beleg-core) |
| ARC02 | gemeinsame Master | 20 | 15 | 15 | 1,50 | Klassentraining, Begriffe, Medien und Quellkataloge werden zentral geführt. Lokale Erfassung bleibt von der fachlichen Auswertung getrennt. | Neu hinzukommende Katalogquellen und bestehende historische Fallbacks sind nicht vollständig inventarisiert. | Entwicklung / Datenredaktion. Für jeden produktiven Master exakt eine Quelle und die Consumer anhand eines Buildwechsels prüfen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [TAL](#beleg-tal) |
| ARC03 | Versionierung | 20 | 15 | 20 | 2,00 | Vier Produktversionen, acht gemeinsame Versionsverträge, TOC-/Changelog-Prüfung und geprüfte Quell- und Paketidentität. | Produktive Paket- und Deployment-ID müssen der Freigabe zugeordnet werden. | Entwicklung / Release. Unveränderliche CI-Artefakte und autorisierte Ziel-IDs belegen. | [V121](#beleg-v121) |
| ARC04 | Grenzen/Isolation | 20 | 10 | 15 | 1,50 | Die Anwendung bindet die Scope- und Origin-Prüfung an Schreibzugriffe, trennt Profile und erfordert einen bestätigten Produktionsaufruf für Refresh. | Physische Preview-/Produktionsbindung, vorhandener REDIS_URL-Eintrag und Autostart-Grenzen bleiben offen. | Betrieb / Entwicklung. Vor Schreibproben die Zielidentität und Rollen physisch attestieren, dann gesperrten Zugriff und erlaubte Testmutation nachweisen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [DEV](#beleg-dev) · [OPS](#beleg-ops) · [META](#beleg-meta) |
| ARC05 | Betriebsverträge | 20 | 10 | 15 | 1,50 | Stilllegung, Restore, Release-Reihenfolge und Gerätezustände sind mit Sperr- und Belegbedingungen dokumentiert. | Getestete Providerzuständigkeit, Fingerabdruck der verbindlichen Artefakte und physische Übergabe fehlen. | Betrieb / Produktrelease. Runbooks mit zuständigen Rollen und exakt einem isolierten Abnahmelauf je Vertragsgrenze ausführen. | [SRC](#beleg-src) · [OPS](#beleg-ops) |

### Programmcode (8 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| CODE01 | Syntax | 20 | 20 | 20 | 1,60 | Node 22/26, Lua-Syntax und Windows-PowerShell-Parser laufen in CI. macOS-Paket- und Shellprüfung sind enthalten. | Kein Befund zu den geprüften Syntaxgrenzen. Änderungen an weiteren Runtimes erneut parsen. | Entwicklung. Syntaxprüfung für alle Änderungen im jeweiligen Produktjob wiederholen. | [CORE](#beleg-core) · [PACK](#beleg-pack) |
| CODE02 | Lesbarkeit/Wiederverwendung | 20 | 15 | 15 | 1,20 | Der gemeinsame Bridge-Kern, zentraler JSON-Parser, gemeinsame Versions- und Speicherdienste vermeiden doppelte kritische Laufzeitlogik. | Große Hauptansicht, komplexer Enrollment-Flow und ältere Hilfswerkzeuge benötigen weiter nachvollziehbare Zustandsdokumentation. | Entwicklung. Nur fachlich begründete Extraktionen mit unveränderten Vertragstests vornehmen und Aufrufer alter Hilfswerkzeuge inventarisieren. | [SRC](#beleg-src) · [CORE](#beleg-core) |
| CODE03 | Fehlerpfade | 20 | 10 | 10 | 0,80 | Redis-Schreibfehler, ACL, Zeitgrenzen und Wiederanlauf sind breit offline geprüft. | Zwei P1-Lücken betreffen ein fälschlich abgeschlossenes Archiv und eine zu schwach abgesicherte Restore-Freigabe. | Entwicklung. Fehlende Blob-Objekte, SHA-Abweichungen und auseinanderlaufende Quellgenerationen in Freigabe und Regression abdecken. | [A381T](#beleg-a381t) · [A381F](#beleg-a381f) |
| CODE04 | Konkurrenz/Monotonie | 20 | 5 | 15 | 1,20 | Redis-Commits mit CAS und Sperrfrist, monotone Profile, ACL-Verweigerung, Konkurrenz und verlorene Antworten wurden auf synthetischen Daten geprüft. | Reale Provider-Fehlerpfade, Altwriter-Stopp und native Prozesskonkurrenz bleiben separat. | Entwicklung / Betrieb. Lokalen Nachweis mit isolierter Function und nachweislich stillgelegtem Alt-Writer wiederholen. | [CORE](#beleg-core) · [DEV](#beleg-dev) · [HIST](#beleg-hist) |
| CODE05 | Eingabeverträge | 20 | 10 | 15 | 1,20 | Scope-/Bindungs- und Schemaübergänge für alte und unbekannte Eingaben sind geprüft. | Physische Plattform- und Spielübergaben fehlen. | Entwicklung / Geräteabnahme. Die nativen und spielbezogenen Prüfgruppen mit den vorgesehenen Paketen ausführen. | [D121](#beleg-d121) · [V121](#beleg-v121) |

### Datenbanken (13 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| DB01 | Modell | 20 | 15 | 15 | 1,95 | Roster, Beobachtungen, Tagesindex und kompakte Profilgeneration besitzen getrennte definierte Modelle und historische Leser. | Altbestand, realer Versionsanker und Verteilung der abgelösten Formate sind nicht inventarisiert. | Entwicklung / Betrieb. In isoliertem Export Typen, exakte Originalbytes und v1/v2-Zähler mit unabhängigem Inventar abgleichen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [HIST](#beleg-hist) |
| DB02 | Transaktionen | 20 | 10 | 15 | 1,95 | MSET/HSET-CAS, atomare Nutzdaten und Versionsbelege, Konflikte und Schreibverweigerung unter Redis 7/8 geprüft. | Provideräquivalenz, echte Zeitgrenzen und Rollen bleiben offen. | Betrieb / Entwicklung. Gleiche Befehle und Fehlerzustände am freigegebenen isolierten Provider belegen. | [A381T](#beleg-a381t) · [A381R](#beleg-a381r) |
| DB03 | Cache/Kompression | 20 | 15 | 15 | 1,95 | Kompakte Master, Summary-Versionen und Cachegrenzen sind geprüft. Bedarfsgerechtes Rendering reduziert DOM-Arbeit. | Provider-Bandbreite, Quarantäne-/Cachewachstum und weitere Sync-Reads unter realistischer Last fehlen. | Entwicklung / Betrieb. Teststores messen und kalte/warme Pfade samt Kompaktformat statistisch vergleichen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [BRW](#beleg-brw) |
| DB04 | Live-/Restore-Beleg | 20 | 0 | 0 | 0,00 | Lokale RDB-Kopie erhält Typen, Werte und Ablauf. Der historische Leser und der Folgewriter wurden getrennt nachgewiesen. | Teilrestore und Archivzustand haben offene P1. Echte physische Providerabnahme fehlt. | Betrieb / Entwicklung. Vollständigen Testprovider-Restore mit getrennter Inventur, Blob-Digest und konsistenter Folgegeneration abnehmen. | [A381R](#beleg-a381r) · [A381F](#beleg-a381f) |
| DB05 | Aufbewahrung/Datenschutz | 20 | 5 | 10 | 1,30 | Neue Raw-Archive verwenden einen privaten unveränderlichen Pfad. Öffentliche API-Projektion und Sync-Whitelist sind getrennt. | Öffentliche Altarchive, echte Zugriffsrechte, Retention bei wachsender Quarantäne und Auskunft/Löschverfahren fehlen. | Datenschutz / Betrieb. Stores zunächst nur nach Metadaten und Aufbewahrung klassifizieren. Private Zugriffe mit synthetischem Objekt belegen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [OPS](#beleg-ops) · [META](#beleg-meta) |

### Quellen und Datenqualität (8 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| SRC01 | Zuordnung | 20 | 20 | 20 | 1,60 | Quellen sind in Katalog, Planerkorpus, UI-Herkunft und Datenarchitektur zugeordnet. Classic-Evidenz ist separat erkennbar. | Keine Punkte für eine künftige neue Quelle vor der Zuordnung. Rechte werden gesondert gewertet. | Datenredaktion. Neue Quelle/Build mit stabiler ID, Locale und dokumentierter Herkunft registrieren. | [ORIG](#beleg-orig) · [SRC](#beleg-src) · [CORE](#beleg-core) · [TAL](#beleg-tal) |
| SRC02 | Übersetzungs-/Buildbelege | 20 | 15 | 15 | 1,20 | Build, Klasse, Locale und aktuelle Übersetzung werden mit stabilen IDs geprüft. Historische Clientbeispiele und automatisierte Build-Rejektion liegen vor. | Mehrere Rohstruktur-Differenzen und zwölf strittige numerische Texte sind zum Ledger explizit offen. | Datenredaktion / Spieltests. Exakte Build-/Hotfix-/Locale-Kombination ins Playbook und die strukturellen Abweichungen mit realer Quelle abgleichen. | [ORIG](#beleg-orig) · [TAL](#beleg-tal) · [CORE](#beleg-core) · [SRC](#beleg-src) |
| SRC03 | Aktualität | 20 | 15 | 15 | 1,20 | Exakte Katalog-/Planfreigabe, Altersgates sowie Signal- und Profilgeneration verhindern Aktualität allein aus Altständen. | Die Frische der tatsächlich genutzten Spiel- und Providerquellen am Zielsystem ist nicht bestätigt. | Datenredaktion / Betrieb. Buildwechsel, temporären Abrufausfall und Freischaltung der korrekten Revision in der isolierten Umgebung durchspielen. | [CORE](#beleg-core) · [TAL](#beleg-tal) |
| SRC04 | Nutzungsrechte/Live-Rohprofile | 20 | 5 | 5 | 0,40 | Herkunft, Attribution und Datenschutzansatz sind dokumentiert. Raw-Profilrechte und historische Providerobjekte sind nicht nachgewiesen. | Nutzungs-, Archivierungsrechte und Langzeitaufbewahrung für tatsächliche Bestände fehlen. | Datenverantwortung / Betrieb. Aktuelle Anbieterbedingungen, projektspezifische Freigaben, zulässige Felder und Retention verbindlich abgleichen. | [ORIG](#beleg-orig) · [SRC](#beleg-src) · [OPS](#beleg-ops) · [META](#beleg-meta) |
| SRC05 | Lückenführung | 20 | 10 | 15 | 1,20 | Planerlücken, Herkunftsstufen, wo nötig nicht sichtbare optionale Werte und bestätigte/unbestätigte Beobachtungen sind definiert. | Ein vollständiges aktuelles Inventar offener Datenlücken je Build/Produkt fehlt. | Datenredaktion / Entwicklung. Unerreichte Quellfälle und ihre UI-Ersatzanzeige je Datenbereich in einer Build-Liste nachhalten. | [SRC](#beleg-src) · [CORE](#beleg-core) · [TAL](#beleg-tal) |

### Fachmodule (14 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| FACH01 | Basisabläufe | 20 | 20 | 20 | 2,80 | Die Grundfunktion der Webmodule und die zentralen Datentransformationen sind mit Browser- und Modultests nachgewiesen. | Echte WoW-, Provider- und native End-to-End-Basisläufe werden in ihren Kriterien getrennt bewertet. | Entwicklung. Basisabläufe je Produkt an einem Release-Kandidaten als gemeinsame Kette erneut abnehmen. | [CORE](#beleg-core) · [BRW](#beleg-brw) · [PACK](#beleg-pack) · [TAL](#beleg-tal) |
| FACH02 | Quellenkontrolle | 20 | 15 | 15 | 2,10 | Verifizierte Profile, Lehrquellen und Buildbindung sowie Fallback- und Preisprovenienz sind in Fachtests abgesichert. | Aktuelle echte Serverfreischaltungen und externe Anbieterabweichungen sind offen. | Datenredaktion / Spieltests. Aktuellen vollständigen Händler-/Lehrerbeleg und Lebenszeit eines Buildwechsels physisch nachvollziehen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [TAL](#beleg-tal) |
| FACH03 | Regelmodell | 20 | 15 | 15 | 2,10 | Planpfade, Werkstattmengen, Berufsränge, Fraktionen, Pet-Fallbacks und Spellbook-Zuordnungen haben nachvollziehbare Modelle. | Ungeklärte Frost-/Rang-/Pet-Spielregeln bleiben sichtbar gesperrt oder eingeschränkt. | Datenredaktion / Spieltests. Kontrollierte Spielproben je Rang-, Effekt- und Pet-Familie mit reproduzierbarem Rezept-/Beobachtungsfall abnehmen. | [CORE](#beleg-core) · [SRC](#beleg-src) · [TAL](#beleg-tal) |
| FACH04 | Grenzfälle | 20 | 10 | 15 | 2,10 | Tests für Werkstattzyklen, fehlende Fraktion, falsche Klasse/Build, Konflikt bei Preisen, unbekannte Labels und unterbrochene Zustände bestehen. | Nicht alle aktuellen Spielrandfälle und ein unabhängig gemeldeter Wiederanlaufpfad sind geklärt. | Entwicklung / Spieltests. Gezielte Faktentests zu Freischaltungen, Relay, Persistierung und folgender Clientgeneration durchführen. | [CORE](#beleg-core) · [DEV](#beleg-dev) · [HIST](#beleg-hist) · [TAL](#beleg-tal) · [REVIEW](#beleg-review) |
| FACH05 | Spiel-/Personevidenz | 20 | 10 | 10 | 1,40 | Historische direkte Beobachtungen einzelner Talente und Profile sind dokumentiert. Sie tragen zur Beleglage bei. | Aktueller WoW-Servergrant, effektive Ränge, Frost/Pet-Werte und autorisierte Nutzung am Kandidaten fehlen. | Spieltester / Datenredaktion. Bekannte/kontrollierte Charakterkonstellationen mit Build, Hotfix, Zeit und Rohbeobachtung der Freischaltung protokollieren. | [ORIG](#beleg-orig) · [TAL](#beleg-tal) · [OPS](#beleg-ops) |

### Sicherheit und Datenschutz (16 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| SEC01 | Auth-Bausteine | 20 | 15 | 20 | 3,20 | Speicherspezifische Gerätebelege, gezielter Widerruf, abgesicherte Einlösung, Wiederaufnahme und unabhängige Geräte sind technisch geprüft. Im unabhängigen Umfang bleibt kein bestätigter Code-P0/P1. | Betriebsrollen und Ressourcenbindung stehen in SEC02/SEC05 aus. Alte v2-Akten ohne Bindungsbeleg bleiben bewusst gesperrt. | Betrieb / Entwicklung. Ursprüngliche Bindung von Altakten, Rollen und Widerrufe nach Restore isoliert belegen. | [D121](#beleg-d121) |
| SEC02 | tatsächliche Zugriffsgrenzen | 20 | 5 | 10 | 1,60 | Echter isolierter Redis und Sync-Handler belegen alte/neue Entzüge und einen weiter erlaubten unabhängigen Zugang. | Physische Isolierung der Zielinstanzen, anonyme Blob-Abweisung und native Benutzergrenzen fehlen. | Betrieb / Geräteabnahme. Erlaubte und verweigerte Operationen mit separaten Reader-/Writer-Rollen an einer attestierten Testinstanz durchführen. | [DEV](#beleg-dev) · [HIST](#beleg-hist) · [SRC](#beleg-src) · [META](#beleg-meta) |
| SEC03 | Validierung/Secrets | 20 | 10 | 15 | 2,40 | Payloadgrenzen, HTTPS-Zielkontrolle, redigierte Fehler, getrennte Secrets und validierte Antworten bestehen im Kandidaten. | Tatsächliche Deploy-Secrets-Zuordnung, Dateirechte im nativen OS und Altbestände bleiben offen. | Entwicklung / Betrieb. Geprüfte Nicht-Offenlegung, Dateirechte, Scope und korrekte Rollen per Metadaten und mit synthetischen Zugangsdaten verifizieren. | [SRC](#beleg-src) · [CORE](#beleg-core) · [DEV](#beleg-dev) · [PACK](#beleg-pack) |
| SEC04 | Archiv-/Replaygrenzen | 20 | 5 | 15 | 2,40 | Kanonischer privater Archivpfad, unveränderliche Blob-Fixture, Sync-Idempotenz und Sperrfrist belegen gezielten technischen Schutz. | Anonyme Providerabweisung, öffentliche Altarchive und Restore-Replay abgelegter Autorisierungen bleiben offen. | Betrieb / Entwicklung. Hashidentische Wiederaufnahme, anonyme Ablehnung und beidseitigen Credential-Stand nach isoliertem Restore nachweisen. | [CORE](#beleg-core) · [HIST](#beleg-hist) · [DEV](#beleg-dev) · [OPS](#beleg-ops) |
| SEC05 | Scope/Rechte | 20 | 5 | 10 | 1,60 | Redis-ACL-Verweigerung, Origin/Scope-Bindung und getrennte technische Berechtigungen sind mit Testbelegen erfasst. | Produktions-/Preview-Rollen und alte Writer, private Archivrolle sowie echte Gerätebefugnisse unbestätigt. | Betrieb / Entwicklung. Scope-Mapping und Providerrollen nachvollziehbar attestieren. Nicht schreibberechtigte Rolle getrennt testen. | [DEV](#beleg-dev) · [SRC](#beleg-src) · [META](#beleg-meta) · [OPS](#beleg-ops) |

### Performance und Ressourcen (8 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| PERF01 | App-Warmtest | 20 | 20 | 15 | 1,20 | Alle fünf Hauptansichten lassen sich warm auf synthetischen Rostergrößen 4 und 16 bedienen. Der Vergleichstest nutzt denselben Client, dieselbe Fixture und 4× CPU-Drosselung. | Reale Daten- und Netzwerkprofile sowie physische schwächere Geräte stehen aus. | Entwicklung / Geräteabnahme. Warm- und Kalt-Abläufe auf dem Gerät mit realistischer Nutzungssequenz messen. | [ORIG](#beleg-orig) · [BRW](#beleg-brw) · [WARM](#beleg-warm) |
| PERF02 | DOM-Effizienz | 20 | 10 | 20 | 1,60 | Inaktive Character-Unteransichten werden bedarfsgerecht aufgebaut. Katalogfetch lässt ungeöffnete Talentreiter leer. Browserprüfungen und Kompaktversion vorhanden. | Konkretes Kriterium ist automatisiert abgedeckt. Physische Lastmessung separat. | Entwicklung. DOM-/Netz-Budgets der Hauptansichten bei jeder neuen UI-Aktivierung sichern. | [CORE](#beleg-core) · [BRW](#beleg-brw) · [SRC](#beleg-src) · [WARM](#beleg-warm) |
| PERF03 | Cache/Budget | 20 | 15 | 15 | 1,20 | Redis-Kompaktansicht, Web-Lock-Fallback, ForeverDB 4.000/Tag und 30/Minute und eigene PWA-Caches sind abgesichert. | Tatsächliche Tarife, schwache Netzwerkprofile, Retry-Kosten und separate Laufzeitkontingente fehlen. | Betrieb / Entwicklung. Warmen/kalten Call-Count mit isolierten Provider-Metriken bei Störungen vergleichen. | [CORE](#beleg-core) · [HIST](#beleg-hist) · [SRC](#beleg-src) |
| PERF04 | Nutzergeräte/Serverlast | 20 | 10 | 10 | 0,80 | Desktop, Emulation, Fixture-Header und Transportlimits geben technischen Lastnachweis. | Physische PWA, schwache Systeme, reales WoW-Add-on und Provider-p95/p99 ungemessen. | Betrieb / Geräteabnahme. Je repräsentativem Ziel echte Ganzkette bei warmem/kaltem Cache und Fehler-Retry messen. | [BRW](#beleg-brw) · [CORE](#beleg-core) · [PACK](#beleg-pack) · [OPS](#beleg-ops) |
| PERF05 | Kostenbelege | 20 | 10 | 5 | 0,40 | Teamweite historische Abrechnungsdaten und begrenzte Store-Metadaten sind greifbar. Budgetannahmen sind im Code fixiert. | Projektbezogene tatsächliche Last, Preise/Plafonds, Restkontingente und Nutzungsperiode sind offen. | Betrieb. Redis-, Blob- und Functions-Zähler je Test- und Betriebsrolle lesend attestieren. Kosten aus tatsächlich zugeordnetem Verbrauch ableiten. | [ORIG](#beleg-orig) · [META](#beleg-meta) · [OPS](#beleg-ops) |

### UI und PWA (8 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| UI01 | Struktur/Wiedererkennung | 20 | 20 | 20 | 1,60 | Produktnavigation, Layout-Contract und visuelle Gestalt sind in Browsern abgesichert. Installer und Spielerhilfen sind dokumentiert. | Kein offener grundlegender Strukturbeleg für Web. Abweichende Produktbelege separat ausgewiesen. | Produkt / UI. Bei Eingriffen bestehende Bedienmuster und verständliche deutsche Statusmeldungen visuell prüfen. | [ORIG](#beleg-orig) · [BRW](#beleg-brw) · [PACK](#beleg-pack) · [SRC](#beleg-src) |
| UI02 | Barrierefreiheit | 20 | 15 | 15 | 1,20 | Semantische Ziele, Fokus-, Tastatur- und Bewegungsprüfungen decken wesentliche Bedienpfade ab. | Assistive Technologien und durchgängige Bedienung auf nativen Geräten stehen aus. | UI / Geräteabnahme. Tastatur, Screenreader und dynamische Status-/Fehleransagen für Hauptpfade und Installer prüfen. | [CORE](#beleg-core) · [BRW](#beleg-brw) · [SRC](#beleg-src) |
| UI03 | responsive Stichproben | 20 | 20 | 20 | 1,60 | 19 Profile in Chromium, Firefox und WebKit plus Layout-Vertrag belegen den geprüften Responsive-Umfang. | Physische Mobilgeräte werden zusätzlich bei nativer Plattformabdeckung bewertet. | UI / Entwicklung. Mobil-, Tablet- und Desktop-Layout für jede geänderte Hauptansicht erneut ausführen. | [BRW](#beleg-brw) · [CORE](#beleg-core) · [WARM](#beleg-warm) |
| UI04 | Update/Offline-Breite | 20 | 10 | 20 | 1,60 | Zwei getestete Service-Worker-Versionen auf Chromium und WebKit. Die alte Shell übersteht ein unterbrochenes Update. Die neue Shell startet anschließend offline. | Physische iPhone-/Android- und native Updates werden separat beurteilt. | UI / Geräteabnahme. M1–M3 auf den vorgesehenen Geräten und die nativen N-Übergänge ausführen. | [P121](#beleg-p121) · [D121](#beleg-d121) |
| UI05 | native Plattformabdeckung | 20 | 10 | 10 | 0,80 | Native GitHub-Runner führen Windows-/macOS-Jobs aus. WebKit/iOS- und Android-Profile sind Browsernachweise. | Physische iPhone-, Android-, Windows- und macOS-Installationen sowie lokale WoW-Plattform sind offen. | Geräteabnahme. Physische Geräteprotokolle mit OS, Produktversion, exaktem Paket-Hash und Testschritt erstellen. | [BRW](#beleg-brw) · [PACK](#beleg-pack) · [OPS](#beleg-ops) |

### Betrieb und Infrastruktur (7 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| OPS01 | Deployment-Identität | 20 | 20 | 20 | 1,40 | Exakter Git-Stand und fertige Preview-Metadaten sind zugeordnet. Web- und Paket-CI sind an denselben Commit gebunden. | Eine Produktionsteilnahme ist weder erforderlich noch durch den Kandidaten belegt. Produktartefakt-Bindung wird gesondert geführt. | Produktrelease / Betrieb. Beim neuen Systemkandidaten identischen Commit plus Deployment-ID und Paket-SHA-256 dokumentieren. | [META](#beleg-meta) · [CORE](#beleg-core) · [PACK](#beleg-pack) |
| OPS02 | Cron-Stabilität | 20 | 10 | 15 | 1,05 | Tagesrefresh, Akzeptanzbeleg, gemeinsamer Index und Fristen sind isoliert reproduzierbar. | Tatsächlicher Cron, überlappende Provider-Invocation und persistente Beobachtung von Ausfällen fehlen. | Betrieb. Isolierten Tageslauf mit Timeouts, Überschneidung, tatsächlichem Refresh und Wiederaufnahme attestieren. | [CORE](#beleg-core) · [HIST](#beleg-hist) · [OPS](#beleg-ops) |
| OPS03 | CI/Beobachtbarkeit | 20 | 10 | 15 | 1,05 | Exakter Kandidat mit fünf Workflows und einem isolierten Datenjob je Redis-/Node-Kombination. Lokale Wiederholung und Netzprobe verfügbar. | Externe Log- und Artefaktbytes waren nicht einsehbar. Werkzeuge und Image-Inputs brauchen reproduzierbare Versionsbindung. | QA / Betrieb. Basismaterial pinnen und robustes, verpflichtendes Ergebnisartefakt für jeden Matrixjob ausweisen. | [A381I](#beleg-a381i) · [A381T](#beleg-a381t) |
| OPS04 | Wiederherstellungspraxis | 20 | 5 | 10 | 0,70 | Physischer lokaler RDB-Klon, tatsächlicher alter Leser und Folgewriter nach Versionsabgleich sind belegt. | Die bisherige Offline-Freigabe bindet die neuere Quellgeneration nicht ein. ACLs, Provider-RPO/RTO sowie der gemeinsame Restore von Redis und Blob fehlen. | Betrieb / Entwicklung. Verbindlichen Quellenanker ins Restore-Gate aufnehmen und Abgleich auf der physischen getrennten Teststrecke ausführen. | [A381R](#beleg-a381r) · [A381F](#beleg-a381f) |
| OPS05 | reale Kontingente | 20 | 5 | 5 | 0,35 | Ergänzende Provider-Metadaten und historische Teamabrechnung sind dokumentiert. Restkontingente je Projekt wurden nicht bestätigt. | Zeitfenster und tatsächlicher Rest für alle drei Providerklassen fehlen. | Betrieb. Read-only-Zugriff auf planbezogene Redis-, Blob- und Functions-Nutzung ermöglichen und Zahlen pro Produktpfad zuordnen. | [ORIG](#beleg-orig) · [META](#beleg-meta) · [OPS](#beleg-ops) |

### Qualitätssicherung (5 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| QA01 | Node-Matrix | 20 | 20 | 20 | 1,00 | Die vollständige Suite am Commit besteht auf Node 22 und 26 mit je 173 Prüfungen. | Node-Versionen außerhalb der vorgesehenen Matrix bleiben außer Betracht. Produkt-WoW-Runtime wird separat bewertet. | Entwicklung. Matrix mit den unterstützten Node-Versionen und unveränderten Sicherheitsprüfungen beibehalten. | [CORE](#beleg-core) · [PACK](#beleg-pack) |
| QA02 | Module/Negativfälle | 20 | 20 | 20 | 1,00 | Die Modulgates sind aktiv und um Lua-Übergänge, zwei Redis-Versionen und den Paketvertragscheck ergänzt. | Spiel-, Provider- und physische Integrationen bleiben eigene Kriterien. | QA / Geräteabnahme. Die ausgelieferten Artefakte sowie ihre Übergänge auf echten Geräten prüfen. | [R121](#beleg-r121) · [D121](#beleg-d121) · [V121](#beleg-v121) |
| QA03 | Browsertests | 20 | 15 | 20 | 1,00 | Fünf Jobs belegen 19 Varianten über Engines, Plattformen und Mobilprofile mit Offline/Update/CSP/Testgrenzen. | Physische Geräte sind ein weiterer Nachweis unter UI05. Browserprüfung ersetzt ihn nicht. | UI / Entwicklung. Browserberichte an exakte Commit- und Fixture-Identitäten binden und Profilmenge beibehalten. | [BRW](#beleg-brw) |
| QA04 | unabhängige Referenztests | 20 | 15 | 20 | 1,00 | Jede historische Kern- und Fristgruppe wurde am exakten Stand auf beiden Redis-Versionen unabhängig wiederholt. Eigenständige Negativtests legten zwei Freigabelücken offen. | Spezifische neue Gegenproben müssen nach der Fehlerbehebung dauerhaft im CI-Regressionsumfang aufgenommen werden. | Unabhängige Abnahme / QA. Beide P1-Fälle mit erwarteter Abweisung oder vollständigem Wiederanlauf auf dem nächsten Kandidaten wiederholen. | [A381T](#beleg-a381t) · [A381F](#beleg-a381f) |
| QA05 | echte Storage-/Gameplay-Tests | 20 | 10 | 15 | 0,75 | Redis 7/8 laufen echt, die HTTP-Provider- und Blob-Schicht sind isolierte Modelle. Historische Spielbeispiele liegen vor. | Physischer Upstash-/Blob-Test, tatsächliches Spiel und die durchgängige reale E2E-Verkettung sind offen. | Betrieb / Spieltests. Isolierten Provider und echten aktuellen Client getrennt, danach in einer synthetischen Produktkette attestieren. | [DEV](#beleg-dev) · [HIST](#beleg-hist) · [TAL](#beleg-tal) · [OPS](#beleg-ops) |

### Zukunftsfähigkeit (3 %)

| ID | Originalkriterium | Soll | 26.11. | Ist | Beitrag / 100 | Nachgewiesener Stand | Offene Lücke | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| FUT01 | Spielklassen | 20 | 20 | 20 | 0,60 | Technisches Daten- und Abdeckungsmodell unterstützt den im Ledger bekannten Klassenraum, mit 84 Offline-Pfaden. | Reale inhaltliche Geltung und künftige Klassen separat mit aktuellen Quellen prüfen. | Datenredaktion / Entwicklung. Neuen Klassenbaum additiv aufnehmen und Profilabdeckung sowie fehlende Daten sichtbar testen. | [CORE](#beleg-core) · [TAL](#beleg-tal) · [SRC](#beleg-src) |
| FUT02 | versionsgebundene Regeln | 20 | 15 | 15 | 0,45 | Pack, Build, Hotfix, Katalogrevision, Altersgrenze und Rang binden Talentregeln. Standalone-Binary- und Payload-Verträge sind nachvollziehbar. | Vollständig gelebter Vertragswechsel über alle Produktkombinationen und reale Regrants fehlen. | Entwicklung / Datenredaktion. Bei neuem Build nach bestehender Freigabemethodik alle alten und neuen Verträge testen. | [CORE](#beleg-core) · [TAL](#beleg-tal) · [SRC](#beleg-src) |
| FUT03 | Roster/Bridge | 20 | 10 | 15 | 0,45 | Web-Roster ist dynamisch und Profil-IDs sind geschützt. Bridges verwalten geordnete Ablösung und Scope-Wechsel. | Fester Relay-Verbund inklusive vier zugelassenen Charakteren soll erst mit kontrollierter Freigabe wachsen. Echte Registrierungsevidenz fehlt. | Entwicklung / Produkt. Zukünftigen kontrollierten Rosterwechsel nur additiv und mit realem Realm-/Hub-Beleg prüfen. | [SRC](#beleg-src) · [CORE](#beleg-core) · [DEV](#beleg-dev) · [OPS](#beleg-ops) |
| FUT04 | Code-/Datenwachstum | 20 | 10 | 15 | 0,45 | Stammdaten sind von Spielzustand getrennt. Gemeinsame Parser/Bridge und selektiver Katalogbezug unterstützen Ausbau. | Alte Scraper, große Ansichten, Aufbau Quarantäne und Datenvolumen bei vielen Builds sind noch nicht vollständig vermessen. | Entwicklung / Betrieb. Skalierung mit synthetischem Roster und größerem Katalog messen. Nur belegte tote Pfade bereinigen. | [ORIG](#beleg-orig) · [SRC](#beleg-src) · [CORE](#beleg-core) |
| FUT05 | Übergabe | 20 | 10 | 15 | 0,45 | Architektur, Befunde, Zustandsmatrix und Betriebsanforderungen sind nachlesbar dokumentiert. | Produktbezogene Freigaben, Verantwortliche mit Rollenzuordnung und unabhängige Betriebsnachweise fehlen am Prüfcommit. | Produktrelease / Betrieb. Rollenzuordnung, reproduzierbare Artefakte, vollständige Restore- und Rollout-Freigabe in die Produktübergabe aufnehmen. | [SRC](#beleg-src) · [OPS](#beleg-ops) · [ORIG](#beleg-orig) |

## Belegregister

Die Belegart und die Prüfumgebung begrenzen die Reichweite jedes Nachweises. Gehashte lokale Entwicklungsberichte und veröffentlichte CI-Container sind jeweils als solche ausgewiesen.

### Beleg ORIG

**Unabhängiges ursprüngliches Audit.** `0608cf575f6e46e3bbdee800c790ce5ae7c13235`. Repository, Linux-Browser, historische Client-/Quellenbelege, Vercel nur Metadaten. Dient zur Kalibrierung der Kriterien sowie als Vergleichsevidenz. Frühere Browser-, Spiel- oder Providerbelege attestieren den neuen Kandidaten nicht. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/9a406cd623767162510f1ee4b4238e740d4bb22f/docs/audits/2026-11-26/Bewertungsmethodik.md) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/9a406cd623767162510f1ee4b4238e740d4bb22f/docs/audits/2026-11-26/Pr%C3%BCfbericht.md) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/9a406cd623767162510f1ee4b4238e740d4bb22f/docs/audits/2026-11-26/Offene-Nachweise.md)

### Beleg SRC

**Versionierte Implementierung und Verträge.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Statische Prüfung der angegebenen Kandidatendateien. Spielstammdaten, Vertrauensgrenzen, Privacy-Whitelist, Zeitbudgets, Quarantäne, öffentliche Projektion und Prozesszustände sind im Code bzw. in der Zustandsmatrix nachprüfbar. Keine Provider- oder Betriebssystembescheinigung. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/AGENTS.md) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/DATA_ARCHITECTURE.md) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/architecture-contracts.md) · [Quelle 4](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/README.md) · [Quelle 5](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Pruefmatrix.md) · [Quelle 6](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Geraetelebenszyklus.md)

### Beleg CORE

**Gesamtsuite und lokale Redis-Integrationsmatrix.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. GitHub Actions Ubuntu Node 22/26. Entwicklungswiederholung lokal mit Node 22.23.5 / Redis 7.0.15 und Node 26.13.1 / Redis 8.0.2 über isolierte Unix-Sockets, synthetische Daten. Je Lauf 173/173. Rückschritt der Profilgeneration, nicht atomare Commits, falsche Redis-Antworten, falsche Buildzuordnung, Medien-/JSON-Limits, Quellen-/Preisgrenzen, Payload und UI-Verträge jeweils in den einschlägigen Modultests. npm audit --audit-level=high ist im Workflow enthalten. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/actions/runs/46165727432) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Pruefmatrix.md) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/run-test-suite.mjs)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| Suite-redis7.json | Datei SHA-256 | `3aee556d4eafb3d6fb8f1942db91a40ca2cc3d7d39d9456a7600d19fa7cf5821` |
| Suite-redis8.json | Datei SHA-256 | `645ea67bd7b02e9d3c3dbdc7318ffdd088da4e4ca08f24d66ea7dba18a5f57ab` |

### Beleg DEV

**Geräte-, ACL- und Prozessmatrix.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. GitHub Actions Redis 7/8 und lokaler Linux-CLI-Prozess gegen echten Redis. HTTPS-Antworttransport synthetisch. Kopplungsersatz: abgelöster Zugang und anschließend widerrufener Nachfolger erhalten HTTP 401, unabhängiger Zugang HTTP 200 mit persistierter Änderung. Scope, ACL, Antwortverlust und SIGKILL sind belegt. Das ist kein allgemeiner Beweis jeder Lifetime-Kante, siehe REVIEW. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/actions/runs/46165727441) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/test-device-enrollment-redis.mjs) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/fixtures/bridge-device-lifecycle.mjs) · [Quelle 4](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Geraetelebenszyklus.md)

### Beleg HIST

**Historische Gegenproben und unverkürzte Fristen.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Entwicklungsnachweis am Kandidaten auf Linux, Redis 7.0.15/8.0.2 über Unix-Socket, ohne externe Transportschicht. Je Version 124 historische Gruppen und 17 Gruppen mit unverkürzten Fristen. Der historische Testursprung liegt in einem getrennten Audit-Zweig, aktuelle Wiederholung verwendet die inzwischen erforderlichen Roster-/Versionsvorbedingungen. Keine Übertragung auf Upstash-HTTP oder physische Restore-Vorgänge. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/tree/audit/pr116-recheck-4e7c1f0-2026-11-27) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Pruefmatrix.md) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/commit/4e7c1f0d7dda5021cb5ea062e9ac10abbc6a7c13)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| Historisch-redis7.jsonl | Datei SHA-256 | `9cdca9f8276a5bdd8724dac063d045c6788760b93510068cf9316fc1f280a82f` |
| Historisch-redis8.jsonl | Datei SHA-256 | `ce532cb4d8a4a277e4f3055c24ae535919e7e5c37495e57e5649f756e3fb4c5c` |
| Redis 7: 17 Fristdateien lexikographisch verkettet | Datei SHA-256 | `7f4faceda0b9ff97a6bbb4e78c7db260e1766ff97d58378a130ceb27c6ca797a` |
| Redis 8: 17 Fristdateien lexikographisch verkettet | Datei SHA-256 | `515c5c01da3fad499fc7de8153ca623b9743cfd2750ef702a2cf0afdeacf874d` |

### Beleg BRW

**Browser- und PWA-Gegenproben.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. GitHub Chromium Windows/Linux einschließlich Android-Profil, Firefox Linux und WebKit Linux/macOS einschließlich iPhone-Profil, Fixture-Daten. Fünf Jobs und 19 Profile. Nachweise umfassen ungeöffnete Talentreiter nach Katalogantwort, responsive Szenarien, CSP und synthetische PWA-Cache-/Updatepfade. Keine installierte PWA auf physischen iOS-/Android-Geräten, keine vollständige Warm- oder Assistenzmessung. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/actions/runs/46165727456) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/browser-talent-regression.mjs) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/UI_CI.md)

### Beleg PACK

**Produktpakete in CI und begrenzte Installer-Fixtures.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. GitHub Ubuntu/Lua, Windows/PowerShell, macOS Runner und Entwicklungsfixture Linux/Zsh mit nachgestellten Systemdiensten. Paketstruktur, Syntax, entpackte Companion-CLI und native Bundle-Starts soweit Workflow belegen. CI-Digests identifizieren die Actions-Artefaktcontainer, nicht eine veröffentlichte CurseForge-Datei oder die entpackte ZIP. Kein physischer Nutzer-/Autostart-Test. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/actions/runs/46165727564) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/.github/workflows/addon-ci.yml) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/addons/DaltonDashboard/DaltonDashboard.toc)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| Add-on, Actions #15270874770 | Actions-Container SHA-256 | `c30ccf090a34bec7cb55d1ceeddca247d1b153c3840677f668fd22b0e2caacb6` |
| Spielerpaket Windows, Actions #15271821889 | Actions-Container SHA-256 | `84ee4b092a98adfcd9f6a04730144ef78045be03287f406a7ec60d5f5acf238b` |
| Spielerpaket macOS, Actions #15271856558 | Actions-Container SHA-256 | `66332ba8a5b05edaf08f11360f392ca083d77aadad02b4203eb2489d7864c3f7` |
| Installer-Wiederanlauf.jsonl (synthetische Systemdienste) | Datei SHA-256 | `d8e518fef22a65998fd10c88a0f73d582fe76f92dde2a0cb6e902c3a24b58325` |

### Beleg TAL

**Talent- und Pet-Referenznachweise.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Lokaler Offline-Lauf unter Node 24.22.3 mit gespeicherten Fixtures des Forever-Builds 1.60.1.71139. Versionierter Pet-Regelbeleg. 84 aktive Pfade, 504 Grobkombinationen, 510 feine Rang-/Profilkombinationen und 24 Vergleiche sind offline vollständig. 3 unaufgelöste Rohstruktur-Differenzen, 12 offene numerische Texte und keine reale Legacy-Freischaltung. Separate Pet-Fixtures unterscheiden beobachtete Werte und Referenzen. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/talent-full-release-gate.mjs) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/talent-planner-zephras-review-2026-11-26.json) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/talent-planner-effect-review-2026-11-26.json) · [Quelle 4](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/pet-rulebook-2026-11-26.md) · [Quelle 5](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/test-pet-rules.mjs)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| node scripts/talent-full-release-gate.mjs --summary | Datei SHA-256 | `0e316c3833c7d4e0ec02d4ad6fb7ca4611cc18514acaf3d4cf82242ac220e7c6` |

### Beleg META

**Öffentlich dokumentierte Betriebsmetadaten.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Issue #121, dortige Vercel-Metadaten vom 28.11.2026. Preview dpl_86YBM6fKEibonsBgjRcbfyPA3duY ist für die Commit-Zuordnung als READY dokumentiert. Öffentliche Store-Klasse und Scope-Namen belegen weder Datenidentität noch Berechtigungen, Kontingente oder eine sichere Laufzeitgrenze. Keine aktuellen Produktionsdaten abgefragt. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/issues/121)

### Beleg OPS

**Betriebs- und Wiederherstellungsabnahmeplan.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Dateianalyse. Plan als Soll, keine Betriebsdurchführung. Kriterien für Stilllegung, getrennte Rollen, anonyme Abweisung, Teilrestore, Forward-Writer und 22/27/30-Sekunden-Fristen stehen fest. Ein Plan zählt nicht als positiver Nachweis seiner Umsetzung. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Betriebsabnahme.md) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/docs/audits/2026-11-28-sanierung/Geraetelebenszyklus.md)

### Beleg REVIEW

**Getrennte technische Gegenprüfung.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Unabhängiger Prüflauf zu Issue #121 A. Die getrennte Prüfung wiederholte je 173/173, 124/124 historische Gruppen und 17/17 unveränderte Fristgruppen je Redis-Version. Codegeprüfte P1-Grenzen betreffen den vollständigen Widerruf nach verlorenem Altgerätebeleg, historische ausstehende Geräte ohne Einladungsabdruck, Deinstallation vor nativem Binary-Wechsel und den unverwechselbaren Datastore am selben Origin und Scope. Der exakte Windows-Artefaktdownload lieferte HTTP 403. Lokal überprüft wurde ein separater Paketnachbau. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/pull/116#issuecomment-7242475944) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/dalton-sync-client.mjs#L274-L338) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/scripts/addon-device-auth.mjs#L57-L139) · [Quelle 4](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/bridge/Installieren.command#L43-L48) · [Quelle 5](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/api/addon-device-enroll.js#L36-L69)

### Beleg WARM

**Vergleichbare DOM- und Warmmessung aller Hauptansichten.** `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Chromium 156.0.8078.79 unter Linux, CDP-CPU-Drosselung 4×, vollständig synthetische Roster mit 4 und 16 Charakteren, 9 warme Navigationsrunden pro Roster und nur Loopback. Gleiche Fixture auf 0608cf5 und 591c2a1. Initiale Karten-DOM-Knoten sinken von 733 auf 158 bei vier und von 2.932 auf 632 bei 16 Charakteren. Alle 50 Viewport-Prüfungen je Commit bestehen ohne JavaScript-Fehler. Warme Sequenzen messen Navigation, keine reale schwache Hardware oder Providerlatenz. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/app.js) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/591c2a12cdae2b6fec3f800112495b322b2e81ad/UI_CI.md) · [Reproduktionsskript](browser-warmtest.mjs)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| [Browser-Warmtest-0608cf5.json](Browser-Warmtest-0608cf5.json) | Datei SHA-256 | `f4891d9adfda4c6c6ce9c4176f6fb1bc6cc9b72df3b1de96e78c2bf4f02369c3` |
| [Browser-Warmtest-591c2a1.json](Browser-Warmtest-591c2a1.json) | Datei SHA-256 | `e744643f38a2b0d13c4ea9f64cff5f40e6f068a0b20ed2852f4b77b4f9be9560` |

### Beleg V121

**Produkt- und Paketvertrag.** `3df3e6fb1641364de9fc59f4f42f69bcd4e4695c`. Zwei Node-Laufzeiten. Beide Testpakete wurden lokal aus getrackten Quellen gebaut. Vier Produktstände und acht Schnittstellenverträge. TOC und Changelog stimmen mit der Add-on-Version überein. Für Add-on und entpackten Companion sind SHA-256 und Quellcommit geprüft. Native Geräteinstallation und Provider-Deployment bleiben gesonderte Nachweise. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/docs/releases/products.json) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/scripts/test-product-release.mjs)

### Beleg D121

**Gerätelauf und unabhängige Nachprüfung.** `3df3e6fb1641364de9fc59f4f42f69bcd4e4695c`. Unabhängige Code-Gegenprüfung und isolierte Node-/Redis-Tests über Unix-Sockets. Scope und Redis-Bindung, historischer Widerruf, alte und aktuelle SavedVariables, verlorene Antworten, zwei Preview-Origins und unabhängige Geräte sind geprüft. Je 176/176 Gesamttests unter Node 22.23.5/Redis 7.0.15 und Node 26.13.1/Redis 8.0.2. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/scripts/fixtures/bridge-device-lifecycle.mjs) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/api/addon-device-enroll.js) · [Unabhängige Nachabnahme](Unabhaengige-Abnahme-3df3e6f.md)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| [Kompakter Kandidatennachweis](Nachweis-3df3e6f.json) | Bereinigte Ergebniszusammenfassung | `2b034a3eed5acdb72343f92a7a28658c00bfcd9aba315980f60f3fe014d94703` |

### Beleg R121

**Lua-Relay-Zustände.** `3df3e6fb1641364de9fc59f4f42f69bcd4e4695c`. Lua 5.1.5 mit synthetischen WoW-APIs, Uhr und Relay-Empfänger. Sechs Fälle für Änderung während Versand, Rückkehr zum früheren Wert nach verlorenem ACK, andere oder verspätete ACKs, Offline-Wiederanlauf, Drosselbudget und Empfangspuffer. Physische Spielabnahme offen. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/scripts/fixtures/relay-runtime.lua) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/addons/DaltonDashboard/Modules/Relay.lua)

### Beleg P121

**PWA-Wechsel über zwei Versionen.** `3df3e6fb1641364de9fc59f4f42f69bcd4e4695c`. Linux Chromium mit Pixel-7-Profil und Linux WPE WebKit mit iPhone-13-Profil. Zwei echte Cacheversionen. Ein fehlerhaftes Update erhält die alte Shell. Nach Retry startet die neue Shell mit 23 geprüften Assets offline. App und HTML sind bytegenau verglichen. API und fremder Cache bleiben getrennt. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/sw.js) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/index.html)

### Beleg I121

**Isolierte Provider-Fixtures.** `3df3e6fb1641364de9fc59f4f42f69bcd4e4695c`. Echte Redis-Instanzen lokal. HTTP-Transport und Blob-SDK sind simuliert. Je sechs Stufen und 151 abgefangene Anfragen. Rechtefehler, Unveränderlichkeit und Wiederaufnahme sind in den Fixtures geprüft. Physische Providerbindung, Kontingente und Restore sind offen. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/scripts/daily-snapshot-store.mjs) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/3df3e6fb1641364de9fc59f4f42f69bcd4e4695c/scripts/storage-reconciliation.mjs)

### Beleg A381T

**Unabhängige Gesamtsuiten und historische Fristmatrix.** `381049f7eb189bddf5057a8d085bde32b1232889`. Node 22.23.5 und 26.13.1. Redis 7.0.15 und 8.0.2 über lokale UNIX-Sockets. 176 von 176 Projekttests, 124 historische Kernprüfgruppen und 17 Gruppen mit unverkürzten Fristen pro Kombination. Geräte-/ACL-Läufe bestanden. Alle fünf GitHub-Workflows waren am exakten SHA grün. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/actions/runs/46249086487) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/actions/runs/46249086504) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/actions/runs/46249086457)

| Artefakt | Art | SHA-256 |
| --- | --- | --- |
| [Konsolidierter Prüfungsnachweis](Nachweis-381049f.json) | Bereinigte Ergebniszusammenfassung | `53eee402110f96fd5b3a2df0668bfccbdd55ec1243e1a46ba25447886d20d40a` |

### Beleg A381R

**Redis-RDB und getrennte historische Leser.** `381049f7eb189bddf5057a8d085bde32b1232889`. Zwei isolierte echte Redis-Prozesse pro Backup und Restore. Historischer Leser 5a57723. Typen, Originalwerte und absolute Ablauffrist eines synthetischen Bestands bleiben beim Redis-Restore erhalten. Die ACL-Konfiguration ist separat. Bei Teilrestore bleiben die Writer gesperrt, während öffentliche Leser verschiedene Generationen melden. Ein konsistent aufgebauter Klon hält beide Leser und den nächsten atomaren Writer synchron. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/381049f7eb189bddf5057a8d085bde32b1232889/scripts/storage-rollback-projection.mjs) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/381049f7eb189bddf5057a8d085bde32b1232889/scripts/restore-inventory.mjs)

### Beleg A381F

**Neu bestätigte Abschluss- und Restore-Fehler.** `381049f7eb189bddf5057a8d085bde32b1232889`. Redis 7 und 8 und synthetischer Blob-Zustand. Fehlendes privates Blob-Objekt erzeugt HTTP 200 ohne Blob-Leseprobe. Die Legacy-Projektion erlaubt übereinstimmende Teilinventur mit älterem Roster trotz neuerer v2-Generation. Beide Fälle unabhängig wiederholt. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/381049f7eb189bddf5057a8d085bde32b1232889/api/daily-snapshot.js#L87) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/blob/381049f7eb189bddf5057a8d085bde32b1232889/scripts/storage-rollback-projection.mjs#L11) · [Quelle 3](https://github.com/tamorok44/dalton-dashboard/blob/381049f7eb189bddf5057a8d085bde32b1232889/scripts/data-version.mjs#L67) · [Unabhängiger Abschlussbericht](Abschlussabnahme-381049f.md)

### Beleg A381I

**Isolation und Reichweite der Daten-CI.** `381049f7eb189bddf5057a8d085bde32b1232889`. GitHub-Metadaten und lokale Docker-29.9.2-Gegenprobe. Loopback-only, unprivilegiert, read-only, no-new-privileges und UNIX-Socket bestätigt. Registry, npm und apt liegen vor der Laufzeitisolierung. Beide CI-Artefaktprüfsummen lesbar, direkter Download HTTP 403. Realer Provider und Bandbreite nicht getestet. [Quelle 1](https://github.com/tamorok44/dalton-dashboard/blob/381049f7eb189bddf5057a8d085bde32b1232889/.github/workflows/offline-data-acceptance.yml) · [Quelle 2](https://github.com/tamorok44/dalton-dashboard/actions/runs/46249086457)

## Reproduktion

Die JSON-Datei enthält alle Regeln, Bewertungssätze und Evidenzreferenzen. Der Rechner prüft die elf Originalgewichte, die 55 Kriterien, die 59,70 Punkte des Originals und die vollständige Zuordnung zu den vier Produkten.

```sh
node docs/audits/2026-11-28-professionalisierung/qualitaetsmatrix.mjs --check
node docs/audits/2026-11-28-professionalisierung/qualitaetsmatrix.mjs --write
```

Der optionale Chromium-Warmtest nutzt ein getrennt installiertes Playwright und ein lokales, leeres Testprofil. Der angegebene exakte Git-Checkout muss sauber sein. Gemessen wird die Zeit für die Bedienung der fünf Hauptansichten als Folge. Messwerte schwanken mit der Hostlast.

```sh
DALTON_PLAYWRIGHT_MODULE=/pfad/playwright/index.mjs node docs/audits/2026-11-28-professionalisierung/browser-warmtest.mjs /pfad/exakter-checkout "$(git -C /pfad/exakter-checkout rev-parse HEAD)"
```
