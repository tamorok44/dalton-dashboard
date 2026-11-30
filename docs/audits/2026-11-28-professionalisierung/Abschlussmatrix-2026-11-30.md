# Abschlussmatrix des technischen Kandidaten

Geprüfter Quellstand `1ddebcc99be59f5749063aca6726397ddd512c72`. Werte je Kriterium von 20 Punkten. Die ursprünglichen Gewichte und die anwendbaren Kriterien je Produkt gelten unverändert. Reale Betriebs- und Gerätenachweise fließen erst nach dokumentierter Abnahme ein.

| Umfang | Vorher | Belegt | Abstand zu 95 | Kriterien |
| --- | ---: | ---: | ---: | ---: |
| Gesamt | 74,05 | 75,75 | 19,25 | 55 |
| Frontend | 77,05 | 78,20 | 16,80 | 46 |
| Backend | 72,27 | 74,20 | 20,80 | 47 |
| Windows | 65,16 | 66,84 | 28,16 | 47 |
| macOS | 65,63 | 66,38 | 28,62 | 47 |

| Kriterium | Gewicht | Gesamt | Frontend | Backend | Windows | macOS | Neuer Nachweis |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| ARC01 Zerlegung | 2,00 % | 20 | 20 | 20 | 20 | 20 | – |
| ARC02 gemeinsame Master | 2,00 % | 15 → 20 | 15 → 20 | 15 → 20 | 15 | 15 | 11 Domänen und 93 Datenpfade überprüft; Erweiterungen erfordern eine Zuordnung. |
| ARC03 Versionierung | 2,00 % | 20 | 20 | 20 | 15 | 15 | – |
| ARC04 Grenzen/Isolation | 2,00 % | 15 | 15 | 15 | 15 | 15 | – |
| ARC05 Betriebsverträge | 2,00 % | 15 | 15 | 15 | 15 | 15 | – |
| CODE01 Syntax | 1,60 % | 20 | 20 | 20 | 20 | 20 | – |
| CODE02 Lesbarkeit/Wiederverwendung | 1,60 % | 15 | 15 | 15 | 15 | 15 | – |
| CODE03 Fehlerpfade | 1,60 % | 15 | 15 | 15 | 15 | 15 | – |
| CODE04 Konkurrenz/Monotonie | 1,60 % | 15 | 15 | 15 | 15 | 15 | – |
| CODE05 Eingabeverträge | 1,60 % | 15 | 15 | 15 | 15 | 15 | – |
| DB01 Modell | 2,60 % | 15 | – | 15 | 15 | 15 | – |
| DB02 Transaktionen | 2,60 % | 15 | – | 15 | 15 | 15 | – |
| DB03 Cache/Kompression | 2,60 % | 15 | 15 | 15 | 15 | 15 | – |
| DB04 Live-/Restore-Beleg | 2,60 % | 5 | – | 5 | 0 → 5 | 0 → 5 | Gerätekonfiguration und Journal aus isolierter Kopie gelesen; beschädigter oder verlinkter Zustand wird abgewiesen. |
| DB05 Aufbewahrung/Datenschutz | 2,60 % | 10 → 15 | 10 | 10 → 15 | 10 | 10 | Synthetischer Frist-, Auskunfts-, Lösch- und Restore-Nachweis einschließlich gehaltenen und konkurrierend geänderten Bestands. |
| SRC01 Zuordnung | 1,60 % | 20 | 20 | 20 | 20 | 20 | – |
| SRC02 Übersetzungs-/Buildbelege | 1,60 % | 15 | 15 | 15 | – | – | – |
| SRC03 Aktualität | 1,60 % | 15 | 15 | 15 | 15 | 15 | – |
| SRC04 Nutzungsrechte/Live-Rohprofile | 1,60 % | 5 | 5 | 5 | 5 | 5 | – |
| SRC05 Lückenführung | 1,60 % | 15 → 20 | 15 → 20 | 15 → 20 | 15 | 15 | Maschinenlesbare Regel-, Profil-, Rang- und Vergleichslücken aus vorhandenen Nachweisen. 12 unbestätigte quantitative Effekte bleiben offen. |
| FACH01 Basisabläufe | 2,80 % | 20 | 20 | 20 | 15 | 15 | – |
| FACH02 Quellenkontrolle | 2,80 % | 15 | 15 | 15 | – | – | – |
| FACH03 Regelmodell | 2,80 % | 15 | 15 | 15 | – | – | – |
| FACH04 Grenzfälle | 2,80 % | 15 | 15 | 15 | 15 | 15 | – |
| FACH05 Spiel-/Personevidenz | 2,80 % | 10 | 10 | 10 | 0 | 0 | – |
| SEC01 Auth-Bausteine | 3,20 % | 20 | – | 20 | 20 | 20 | – |
| SEC02 tatsächliche Zugriffsgrenzen | 3,20 % | 10 | 10 | 10 | 10 → 15 | 10 | Native Windows-CI belegt die beiden DACL-Rollen, die Vererbung bei Neuanlage und das Abweisen eines Junction-Pfads. |
| SEC03 Validierung/Secrets | 3,20 % | 15 | 15 | 15 | 15 | 15 | – |
| SEC04 Archiv-/Replaygrenzen | 3,20 % | 15 | – | 15 | 15 | 15 | – |
| SEC05 Scope/Rechte | 3,20 % | 10 | – | 10 | 10 | 10 | – |
| PERF01 App-Warmtest | 1,60 % | 15 | 15 | – | – | – | – |
| PERF02 DOM-Effizienz | 1,60 % | 20 | 20 | – | – | – | – |
| PERF03 Cache/Budget | 1,60 % | 15 | 15 | 15 | 15 | 15 | – |
| PERF04 Nutzergeräte/Serverlast | 1,60 % | 10 | 10 | 10 | 10 | 10 | – |
| PERF05 Kostenbelege | 1,60 % | 5 | – | 5 | 5 | 5 | – |
| UI01 Struktur/Wiedererkennung | 1,60 % | 20 | 20 | – | 15 | 15 | – |
| UI02 Barrierefreiheit | 1,60 % | 15 | 15 | – | 5 | 5 | – |
| UI03 responsive Stichproben | 1,60 % | 20 | 20 | – | – | – | – |
| UI04 Update/Offline-Breite | 1,60 % | 20 | 20 | – | 10 | 15 | – |
| UI05 native Plattformabdeckung | 1,60 % | 10 | 10 | – | 15 | 15 | – |
| OPS01 Deployment-Identität | 1,40 % | 20 | 20 | 20 | 15 | 15 | – |
| OPS02 Cron-Stabilität | 1,40 % | 15 | – | 15 | 15 | 15 | – |
| OPS03 CI/Beobachtbarkeit | 1,40 % | 15 | 15 | 15 | 15 | 15 | – |
| OPS04 Wiederherstellungspraxis | 1,40 % | 15 | 15 | 15 | 15 | 15 | – |
| OPS05 reale Kontingente | 1,40 % | 5 | – | 5 | 5 | 5 | – |
| QA01 Node-Matrix | 1,00 % | 20 | 20 | 20 | 20 | 20 | – |
| QA02 Module/Negativfälle | 1,00 % | 20 | 20 | 20 | 15 | 15 | – |
| QA03 Browsertests | 1,00 % | 20 | 20 | – | – | – | – |
| QA04 unabhängige Referenztests | 1,00 % | 20 | 15 | 20 | 10 | 10 | – |
| QA05 echte Storage-/Gameplay-Tests | 1,00 % | 15 | 15 | 15 | 10 | 10 | – |
| FUT01 Spielklassen | 0,60 % | 20 | 20 | 20 | – | – | – |
| FUT02 versionsgebundene Regeln | 0,60 % | 15 | 15 | 15 | 10 | 10 | – |
| FUT03 Roster/Bridge | 0,60 % | 15 | 15 | 15 | 15 | 15 | – |
| FUT04 Code-/Datenwachstum | 0,60 % | 15 → 20 | 15 | 15 → 20 | 15 | 15 | 20.000 zyklische Aufbewahrungseinträge und unabhängige SHA-256-Restore-Inventur über 20.000 Speicherpaare inklusive Manipulationsprobe. |
| FUT05 Übergabe | 0,60 % | 15 | 15 | 15 | 15 | 15 | – |

Die individuellen offenen Nachweise bleiben in der [Grenzanalyse](Autonomiepotenzial-2026-11-30.md) und im [Abnahmeplan](Abnahmepaket.md) dokumentiert. Die Add-on-Schnittstelle liegt weiter bei 63,06 Punkten. Der Score erteilt keine Betriebs- oder Produktionsfreigabe.
