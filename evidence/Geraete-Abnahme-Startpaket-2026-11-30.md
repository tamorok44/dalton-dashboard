# Geräte- und Abschlussunterlagen – 30.11.2026

**Kein Produktivwechsel. Keine produktiven Zugangsdaten, echten SavedVariables oder Tokens in die Testumgebung laden.** Laufzeitkandidat a78cae924d07e4022f334806a92e35b1f20e97ce; Abnahmewerkzeug 557cd85c3e4b9e2a444aba495d4bd0aea9ac2d0b. Vollständige Kriterien und Abnahmeregeln: [Geräte-/Spielabnahme](https://github.com/tamorok44/dalton-dashboard/blob/557cd85c3e4b9e2a444aba495d4bd0aea9ac2d0b/docs/audits/2026-11-28-professionalisierung/Geraete-und-Spielabnahme.md), [Abnahmepaket](https://github.com/tamorok44/dalton-dashboard/blob/557cd85c3e4b9e2a444aba495d4bd0aea9ac2d0b/docs/audits/2026-11-28-professionalisierung/Abnahmepaket.md). Alle 37 Fälle formal offen.

## Mobile Geräte – erste Testphase tatsächlich verfügbar

Geschützte feste HTTPS-Origin: https://dalton-abnahme-lab.vercel.app/; Vorgänger ef868b0d4db19423033f31d213c98b28b94530fc, Cache daltons-audit-v110, Deployment dpl_7qFDZM2m8Ke316DNvgfXfSKRZLPi. 32 Dateien gegen originalen GitHub-Artefaktinhalt und SHA-256 verifiziert, alle neun Profile künstlich. Geschützte Vercel-Anmeldung erforderlich, keine Freigabelinks in öffentliche Protokolle. `/qa-build.json` und `/api/data-version` liefern die Testidentität. Kein produktiver oder vollwertiger Bridge-Endpunkt. Auf iPhone Safari: Teilen > Zum Home-Bildschirm; auf Android Chrome: Menü > App installieren / Zum Startbildschirm. Öffnen und Standalone, neun Testprofile, Navigation, Touch-Ziele, Layout prüfen. Je Gerät OS/Modell/Version/Cache/Beobachtung notieren. Kandidatenwechsel erst nach physischem Nachweis der Vorgängerversion auf beiden Geräten; gleiche Origin beibehalten. Anschließend online neu starten, Flugmodus, Offline-Neustart, keine Live-Daten als frisch, Netz wieder aktivieren; 10 Ansichtswechsel und Talentkatalogabruf messen. Keine echte M-Fallfreigabe allein aus HTTP/CI.

## Bridge-Pakete – Originalbytes und Vorgänger geprüft

| System | Kandidat | Vorgänger |
| --- | --- | --- |
| Windows Spieler | [beta.7, Artefakt 15364598877](https://github.com/tamorok44/dalton-dashboard/actions/runs/46393774534/artifacts/15364598877) | [beta.5, 15353206821](https://github.com/tamorok44/dalton-dashboard/actions/runs/46367360588/artifacts/15353206821) |
| macOS Spieler (Intel + arm64) | [beta.6, 15365419241](https://github.com/tamorok44/dalton-dashboard/actions/runs/46393774534/artifacts/15365419241) | [beta.4, 15353485660](https://github.com/tamorok44/dalton-dashboard/actions/runs/46367360588/artifacts/15353485660) |
| Add-on | [beta.3, 15363743642](https://github.com/tamorok44/dalton-dashboard/actions/runs/46393774534/artifacts/15363743642) | getrennte lokale Spielinstanz |
| Dashboard | [Quellnachweise, 15365042977](https://github.com/tamorok44/dalton-dashboard/actions/runs/46393774368/artifacts/15365042977) | [15352967435](https://github.com/tamorok44/dalton-dashboard/actions/runs/46367360612/artifacts/15352967435) |

Prüfbericht `CI-Originalpakete-a78cae9.json`; Original-Transportarchive und enthaltene ZIPs nicht verwechseln. ZIPs geschützt ablegen, vor Öffnen SHA-256 vergleichen. Nicht in bestehendem OS-/Spielkonto installieren. Erst nach vollwertiger isolierter Bridge-API und attestierter Scope-/Token-Bindung N1–N6 durchführen; keine produktiven Endpunkte/Einmalcodes verwenden. Keine Gatekeeper- oder OS-Sicherheitsmechanismen umgehen. Pro Plattform getrennt: N1 Installieren und synthetischer Sync; N2 Login/Neustart; N3 Upgrade und Neukopplung samt unabhängigem Gerät; N4 Abbruch und Wiederanlauf/Konkurrenz; N5 offline gescheiterter Widerruf, Wiederholung, Deinstallation; N6 echter Startfehler, macOS-Pfadsonderzeichen. Vorbereitet, aber noch nicht ausführungsbereit ohne Bridge-Testendpunkt. Native macOS-15/Intel-Tests sind Laborläufe, keine physischen Gerätebelege.

## WoW und Assistenztechnik

W1–W5 nach bestehendem Playbook: separate Spielinstanz, aktueller Build, Add-on-Status und Fehler, Zonen/Händler/Lehrer/SavedVariables lokal, Cole-Relay plus Peers, ausschließlich natürlich beobachtete Frost/Pet/Legacy-Regeln, 60s Ruhe und Ereignisvergleich mit deaktiviertem Add-on. Nur anonymisierte Messwerte, keine echten Spieldaten ins Lab. Assistenztest am Lab-Frontend per Tastatur und Screenreader, Fokus, dynamische Status-/Fehleransagen; echte Beobachtungen je Fall dokumentieren.

## Sicherung und Wiederanlauf

`scripts/isolated-backup-engine.mjs`: zwei Inventuren, DUMP-Bytes für fünf Redis-Typen, exakte Blob-Dateibytes, AES-256-GCM, SHA-256, leere oder exakt passende Teilzielbestände, konservative Ablaufzeit, Quarantäne für alte Auth-/Lock-/Budget-Daten. `scripts/persist-isolated-backup.mjs`: atomare, exklusive POSIX-Dateiablage, nur verschlüsselt, private Dateirechte, Symlink-Ablehnung. Die Prototypen bleiben ausschließlich im Lab-Zweig; kein produktiver Sicherungsjob. Schlüssel getrennt verwalten; kein Schlüssel im Repository/Log. Vor produktivem Einsatz vollständige Schlüsselfamilien/Datentypen, Volumengrenzen, separate physische Blob-Stores, Verschlüsselungsschlüsselverwaltung, physische Freeze-/Rollenatteste, Autorisierungsneuausgabe und Quarantäneabgleich, URL-Relocation von historischen Blob-Referenzen, vorhandenes verifyRestoreInventory/verifyRestoreArchives, v1/v2-Partialrestore, kontrollierter Folgewriter und RTO/RPO unabhängig prüfen. Kein natives Upstash-Backup im Free-Tarif ersetzt. Keine automatische Produktaktivierung.

## Kosten und Abschluss

9 nichttriviale Lab-Builds am 30.11., kumulierte Build-Walltime 70,839 s (zwei neue Builds 16,277 s). Walltime ist nicht abgerechnete CPU-Zeit. Billing-Snapshot endet 08:00 UTC, vor den heutigen Builds; tatsächliche Zusatzkosten nicht abschließend attestiert. Keine Tarifänderung oder neuen Fixkosten. Budgetrahmen 5 USD bleibt bindend. Native Standardrunner im öffentlichen Repo kostenlos laut GitHub-Dokumentation. Keine weiteren Builds ohne erneute Kosten-/Bedarfsprüfung. Alle Nachweise werden in derselben Abnahmeakte zusammengeführt und von einer zweiten Rolle gegengeprüft.
