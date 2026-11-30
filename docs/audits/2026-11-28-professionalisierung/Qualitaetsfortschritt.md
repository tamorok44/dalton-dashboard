<!-- Generiert aus Qualitaetsfortschritt.json und Qualitaetsmatrix.json durch qualitaetsmatrix.mjs. -->
# Bewertungsfortschritt zu Issue #121

**59,70 → 71,10 → 72,80 von 100.** Prüfstand am 2026-11-29 ist der exakte Commit `3df3e6fb1641364de9fc59f4f42f69bcd4e4695c`. Die unabhängige Nachabnahme befürwortet im geprüften technischen Umfang den Einstieg in die isolierte Betriebs- und Geräteabnahme. Das 95-Punkte-Ziel und die Produktionsfreigabe bleiben offen.

Der Vergleich verwendet dieselben 55 Originalkriterien und Gewichte. Änderungen sind unten mit exakten Nachweisen aufgeführt. Für alle übrigen Kriterien gelten die bereits dokumentierten Ergebnisse und Evidenzgrenzen zu `591c2a12cdae2b6fec3f800112495b322b2e81ad`. Gatter für P0/P1, Betriebsnachweise und Schnittstellen bleiben unabhängig vom Score. [Vollständige Ausgangsbewertung](Qualitaetsmatrix.md) · [Vier Ausgangsteilmatrizen](Produktteilmatrizen.md)

| Bereich | Gewicht | Ausgang | Neuer Stand | Gewichteter Beitrag | Gewichtete Änderung |
| --- | --- | --- | --- | --- | --- |
| Architektur | 10 % | 80 | 85 | 8,50 | 0,50 |
| Programmcode | 8 % | 80 | 80 | 6,40 | 0,00 |
| Datenbanken | 13 % | 55 | 55 | 7,15 | 0,00 |
| Quellen und Datenqualität | 8 % | 70 | 70 | 5,60 | 0,00 |
| Fachmodule | 14 % | 75 | 75 | 10,50 | 0,00 |
| Sicherheit und Datenschutz | 16 % | 65 | 70 | 11,20 | 0,80 |
| Performance und Ressourcen | 8 % | 65 | 65 | 5,20 | 0,00 |
| UI und PWA | 8 % | 80 | 85 | 6,80 | 0,40 |
| Betrieb und Infrastruktur | 7 % | 65 | 65 | 4,55 | 0,00 |
| Qualitätssicherung | 5 % | 90 | 90 | 4,50 | 0,00 |
| Zukunftsfähigkeit | 3 % | 80 | 80 | 2,40 | 0,00 |

| Produkt | Anwendbare Kriterien | Ausgang / 100 | Neuer Stand / 100 |
| --- | --- | --- | --- |
| Dashboard und Backend | 55 | 71,10 | 72,80 |
| WoW-Forever-Add-on | 47 | 61,82 | 62,67 |
| Windows Bridge | 47 | 61,17 | 62,67 |
| macOS Bridge | 47 | 61,17 | 63,14 |

## Aktualisierte Kriterien

| ID | Kriterium | Ausgang / 20 | Neuer Stand / 20 | Änderung / 100 | Nachgewiesen | Offen | Zuständig und nächster Nachweis | Evidenz |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ARC03 | Versionierung | 15 | 20 | 0,50 | Vier Produktversionen, acht gemeinsame Versionsverträge, TOC-/Changelog-Prüfung und geprüfte Quell- und Paketidentität. | Produktive Paket- und Deployment-ID müssen der Freigabe zugeordnet werden. | Entwicklung / Release. Unveränderliche CI-Artefakte und autorisierte Ziel-IDs belegen. | [V121](#beleg-v121) |
| CODE03 | Fehlerpfade | 15 | 15 | 0,00 | Historische Geräte- und Relay-Wiederanläufe sind im Fixture abgesichert. Beide Gesamtsuiten bestanden. | Altakten ohne ursprünglichen Bindungsbeleg und tatsächliche Plattform-Ausfallpfade bleiben offen. | Entwicklung / Betrieb. Echte Provider- und native Recovery-Übergänge nachstellen. | [D121](#beleg-d121) · [R121](#beleg-r121) · [I121](#beleg-i121) |
| CODE05 | Eingabeverträge | 15 | 15 | 0,00 | Scope-/Bindungs- und Schemaübergänge für alte und unbekannte Eingaben sind geprüft. | Physische Plattform- und Spielübergaben fehlen. | Entwicklung / Geräteabnahme. Die nativen und spielbezogenen Prüfgruppen mit den vorgesehenen Paketen ausführen. | [D121](#beleg-d121) · [V121](#beleg-v121) |
| DB04 | Live-/Restore-Beleg | 0 | 0 | 0,00 | Lokale synthetische Provider-Proben und prüfbare Restore-Gates sind vorhanden. | Echter Provider-Restore mit unabhängiger Inventur, Versionsgleichlauf und kontrolliertem Folgewriter fehlt. | Betrieb. Separaten kostenfreien Speicher und Restore-Rolle attestieren und den Abnahmeplan ausführen. | [I121](#beleg-i121) |
| SEC01 | Auth-Bausteine | 15 | 20 | 0,80 | Speicherspezifische Gerätebelege, gezielter Widerruf, abgesicherte Einlösung, Wiederaufnahme und unabhängige Geräte sind technisch geprüft. Im unabhängigen Umfang bleibt kein bestätigter Code-P0/P1. | Betriebsrollen und Ressourcenbindung stehen in SEC02/SEC05 aus. Alte v2-Akten ohne Bindungsbeleg bleiben bewusst gesperrt. | Betrieb / Entwicklung. Ursprüngliche Bindung von Altakten, Rollen und Widerrufe nach Restore isoliert belegen. | [D121](#beleg-d121) |
| UI04 | Update/Offline-Breite | 15 | 20 | 0,40 | Zwei getestete Service-Worker-Versionen auf Chromium und WebKit. Die alte Shell übersteht ein unterbrochenes Update. Die neue Shell startet anschließend offline. | Physische iPhone-/Android- und native Updates werden separat beurteilt. | UI / Geräteabnahme. M1–M3 auf den vorgesehenen Geräten und die nativen N-Übergänge ausführen. | [P121](#beleg-p121) · [D121](#beleg-d121) |
| QA02 | Module/Negativfälle | 20 | 20 | 0,00 | Die Modulgates sind aktiv und um Lua-Übergänge, zwei Redis-Versionen und den Paketvertragscheck ergänzt. | Spiel-, Provider- und physische Integrationen bleiben eigene Kriterien. | QA / Geräteabnahme. Die ausgelieferten Artefakte sowie ihre Übergänge auf echten Geräten prüfen. | [R121](#beleg-r121) · [D121](#beleg-d121) · [V121](#beleg-v121) |

## Aktualisierte Produktbewertungen

| Produkt | ID | Ausgang / 20 | Neuer Stand / 20 | Anwendung | Evidenz |
| --- | --- | --- | --- | --- | --- |
| Dashboard und Backend | ARC03 | 15 | 20 | Vier Produktversionen, acht gemeinsame Versionsverträge, TOC-/Changelog-Prüfung und geprüfte Quell- und Paketidentität. | [V121](#beleg-v121) |
| Dashboard und Backend | CODE03 | 15 | 15 | Profil-, Archiv- und Beobachtungsfehler sind isoliert getestet. Tatsächliche Function-Fehlerpfade stehen aus. | [D121](#beleg-d121) · [R121](#beleg-r121) · [I121](#beleg-i121) |
| Dashboard und Backend | CODE05 | 15 | 15 | Scope-/Bindungs- und Schemaübergänge für alte und unbekannte Eingaben sind geprüft. | [D121](#beleg-d121) · [V121](#beleg-v121) |
| Dashboard und Backend | DB04 | 0 | 0 | Lokale synthetische Provider-Proben und prüfbare Restore-Gates sind vorhanden. | [I121](#beleg-i121) |
| Dashboard und Backend | SEC01 | 15 | 20 | Speicherspezifische Gerätebelege, gezielter Widerruf, abgesicherte Einlösung, Wiederaufnahme und unabhängige Geräte sind technisch geprüft. Im unabhängigen Umfang bleibt kein bestätigter Code-P0/P1. | [D121](#beleg-d121) |
| Dashboard und Backend | UI04 | 15 | 20 | Zwei getestete Service-Worker-Versionen auf Chromium und WebKit. Die alte Shell übersteht ein unterbrochenes Update. Die neue Shell startet anschließend offline. | [P121](#beleg-p121) · [D121](#beleg-d121) |
| Dashboard und Backend | QA02 | 20 | 20 | Die Modulgates sind aktiv und um Lua-Übergänge, zwei Redis-Versionen und den Paketvertragscheck ergänzt. | [R121](#beleg-r121) · [D121](#beleg-d121) · [V121](#beleg-v121) |
| WoW-Forever-Add-on | ARC03 | 15 | 20 | Vier Produktversionen, acht gemeinsame Versionsverträge, TOC-/Changelog-Prüfung und geprüfte Quell- und Paketidentität. | [V121](#beleg-v121) |
| WoW-Forever-Add-on | CODE03 | 15 | 15 | Fehlende Beobachtung und alte Datensätze sind automatisiert geprüft. WoW-Prozess und Relay-Retry fehlen. | [D121](#beleg-d121) · [R121](#beleg-r121) · [I121](#beleg-i121) |
| WoW-Forever-Add-on | CODE05 | 15 | 15 | Format und Datenschutzfelder sind statisch und im Parser geprüft. Querprüfung historischer Original-SavedVariables steht aus. | [D121](#beleg-d121) · [V121](#beleg-v121) |
| WoW-Forever-Add-on | DB04 | 0 | 0 | Restore von tatsächlichen historischen SavedVariables im Spiel ist nicht belegt. | [I121](#beleg-i121) |
| WoW-Forever-Add-on | SEC01 | 15 | 15 | Kein Zugangsschlüssel im Add-on, Relay nutzt Charakter-/Gruppengrenzen. Realer Gruppenwechsel offen. | [D121](#beleg-d121) |
| WoW-Forever-Add-on | UI04 | 10 | 10 | Persistenz und Paketupdate sind strukturell da. Altes und neues CurseForge-Paket im tatsächlichen Spiel fehlen. | [P121](#beleg-p121) · [D121](#beleg-d121) |
| WoW-Forever-Add-on | QA02 | 15 | 20 | Die Modulgates sind aktiv und um Lua-Übergänge, zwei Redis-Versionen und den Paketvertragscheck ergänzt. | [R121](#beleg-r121) · [D121](#beleg-d121) · [V121](#beleg-v121) |
| Windows Bridge | ARC03 | 10 | 15 | Eigenständige Version und geprüfte Vertragspaarung. Native Installation und Distribution bleiben offen. | [V121](#beleg-v121) |
| Windows Bridge | CODE03 | 15 | 15 | Verlorene Antworten und JSON-Akte sind getestet. Die native Aufgabe nach unterbrochener Installation bleibt offen. | [D121](#beleg-d121) · [R121](#beleg-r121) · [I121](#beleg-i121) |
| Windows Bridge | CODE05 | 15 | 15 | CLI- und API-Vertrag geprüft. Reale Task-Parameter und Dateirechte separat prüfen. | [D121](#beleg-d121) · [V121](#beleg-v121) |
| Windows Bridge | DB04 | 0 | 0 | Wiederanlauf nach realem Backup-/Dateisystemrestore mit Abgleich widerrufener Zugänge ist nicht belegt. | [I121](#beleg-i121) |
| Windows Bridge | SEC01 | 15 | 20 | Speicherspezifische Gerätebelege, gezielter Widerruf, abgesicherte Einlösung, Wiederaufnahme und unabhängige Geräte sind technisch geprüft. Im unabhängigen Umfang bleibt kein bestätigter Code-P0/P1. | [D121](#beleg-d121) |
| Windows Bridge | UI04 | 10 | 10 | Datei-/Paketprüfung und Journalbelege vorhanden. Offline-Upgrade und Wiederkehr realer Windows-Aufgabe fehlen. | [P121](#beleg-p121) · [D121](#beleg-d121) |
| Windows Bridge | QA02 | 15 | 15 | Kern- und Pakettests sind ausreichend breit, die native Recovery-Matrix bleibt separat. | [R121](#beleg-r121) · [D121](#beleg-d121) · [V121](#beleg-v121) |
| macOS Bridge | ARC03 | 10 | 15 | Eigenständige Version und geprüfte Vertragspaarung. Native Installation und Distribution bleiben offen. | [V121](#beleg-v121) |
| macOS Bridge | CODE03 | 15 | 15 | Verlorene Antworten und simulierte Dienstfehler geprüft. Der gemeldete Wiederanlaufpfad bleibt für die Nachprüfung offen. | [D121](#beleg-d121) · [R121](#beleg-r121) · [I121](#beleg-i121) |
| macOS Bridge | CODE05 | 15 | 15 | CLI- und API-Vertrag geprüft. Reale Installer-Übergabe und Dateirechte separat prüfen. | [D121](#beleg-d121) · [V121](#beleg-v121) |
| macOS Bridge | DB04 | 0 | 0 | Wiederanlauf nach realem Backup-/Dateisystemrestore mit Abgleich widerrufener Zugänge ist nicht belegt. | [I121](#beleg-i121) |
| macOS Bridge | SEC01 | 15 | 20 | Speicherspezifische Gerätebelege, gezielter Widerruf, abgesicherte Einlösung, Wiederaufnahme und unabhängige Geräte sind technisch geprüft. Im unabhängigen Umfang bleibt kein bestätigter Code-P0/P1. | [D121](#beleg-d121) |
| macOS Bridge | UI04 | 10 | 15 | Unterbrochenes Update und codefreier Wiederanlauf im Wrapper-Fixture. Physischer Systemdienst offen. | [P121](#beleg-p121) · [D121](#beleg-d121) |
| macOS Bridge | QA02 | 15 | 15 | Kern- und Pakettests sind ausreichend breit, die native Recovery-Matrix bleibt separat. | [R121](#beleg-r121) · [D121](#beleg-d121) · [V121](#beleg-v121) |

## Neue Nachweise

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
