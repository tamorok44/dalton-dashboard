# Produktversionen und Freigaben

Das Monorepo enthält vier eigenständig versionierte Produkte. [`products.json`](products.json) führt ihre Kandidatenversionen und Schnittstellenverträge. Frontend und Backend bilden weiterhin gemeinsam das Dashboard-Deployment. Die beiden Bridges verwenden einen gemeinsamen Kern. Das Add-on ist eine separat versionierte Integrationskomponente. Der Node Sync Companion ist ein Diagnose- und Testpaket desselben Bridge-Kerns.

| Produkt | Auslieferung | Tag für eine genehmigte Veröffentlichung | Produktbezogene Nachweise |
|---|---|---|---|
| Dashboard Frontend und PWA | Gemeinsames Vercel-Deployment mit dem Backend | `dashboard-frontend/v<version>` | Browser- und Gerätematrix, PWA, Datenaktualität, Versionsanker der öffentlichen API |
| Dashboard Backend und Dateninfrastruktur | Gemeinsames Vercel-Deployment mit dem Frontend | `dashboard-backend/v<version>` | Node 22/26, Redis 7/8, Speicher- und API-Verträge, isolierte Betriebsabnahme mit Providern |
| Windows Bridge | Eigenständiges Windows-x64-ZIP, Administrations- und Spielervariante | `bridge-windows/v<version>` | Gemeinsam genutzte CLI, Redis-Gerätewechsel, Syntaxcheck, natives Installieren/Update/Autostart/Widerrufen sowie Wiederanlauf und Ressourcenverbrauch |
| macOS Bridge | Eigenständiges ZIP für Apple Silicon und Intel, Administrations- und Spielervariante | `bridge-macos/v<version>` | Gemeinsam genutzte CLI, Redis-Gerätewechsel, Paket- und Shellprüfung, native Geräteprüfung auf beiden Architekturen |

Das CurseForge-ZIP enthält das WoW-Forever-Add-on mit TOC und Changelog. Der dafür vorgesehene Tag ist `addon/v<version>`. Die Abnahme umfasst Lua 5.1, historische und aktuelle SavedVariables, Relay, Ressourcenverbrauch und den tatsächlichen WoW-Build.

Die Produktversion unterscheidet sich von den Vertragsversionen und vom beobachteten Spiel-/Buildstand. Add-on-Updates erhöhen die TOC-Version gemeinsam mit dem Manifest, wenn sich die ausgelieferten Add-on-Quellen ändern. Patch- oder Minor-Updates setzen ausdrücklich bestätigte Kompatibilität voraus. Verhalten, das einen gestaffelten Wechsel benötigt, erhält einen explizit neuen oder weiterhin versioniert angebotenen Vertrag und eine dokumentierte Übergangsfolge. Ein gemeinsamer Core-Wechsel betrifft beide Bridge-Produkte. Reine Windows- oder macOS-Wrapper-Änderungen können unabhängig veröffentlicht werden.

| Vertrag | Version | Anker und Verantwortung |
|---|---:|---|
| Öffentliche Daten-API | 3 | Versionsanker `data-v3`, `/api/data-version` und `/api/characters` müssen dieselbe Profilgeneration abbilden. Browser zeigt ältere Antworten bei vorausliegender bestätigter Generation nicht als frisch an. |
| Charakterpersistenz | 2 | Autoritative kompakte Profil-/Sync-Metadaten im Speicherformat v2, mit v1-Lese-/Migrationsregeln. Downgrade über Offline-Projektion und freigegebene Restore-Probe. |
| Geräte-API | 3 | Semantik derselben `/api/addon-device-enroll`-Route mit Scope, eindeutigen Kopplungsbelegen und Bindungsfingerabdruck (64 Hexstellen aus der konfigurierten Redis-URL, ohne Zugangstoken). `expectedBinding` bindet Vorgänge und Bestätigungen an diese Konfiguration. `verify` bestätigt gerätegebunden den codefreien nativen Updatepfad. Stufe 2 hatte Scope und Wiederanlauf ohne Bindungsfingerabdruck. Die Nummer ist eine Vertragsbezeichnung und kein URL-Parameter. |
| Geräte-Record und Token | 1 | `ddv1_` und namespaced Gerätesatz; v2-Einladungsmarker und neue Belegfelder sind vom Tokenformat getrennt. Bindung und Widerrufe bei Vollrestore gesondert abgleichen. |
| Add-on-Sync-Payload | 1 | Bridge normalisiert freigegebene Domänen; API lehnt unbekannte Payload-Versionen ab. `client.transportVersion` bleibt Diagnosemetadatum und entscheidet weder über Kompatibilität noch Rechte. |
| SavedVariables | 1 | Globale und charakterbezogene Lua-Tabellen. Frühe Bestände ohne Marker bleiben mit bekannten Feldformen lesbar. Explizit unbekannte Formate werden pro Quelle oder Relay-Eintrag isoliert. |
| Ingame-Relay | 1 | Add-on-Whisper-Handshake und kompatible Snapshotform. Die vier derzeit zugelassenen Charaktere bleiben unverändert. Andere Spieler installieren nur das Add-on über CurseForge; die bestehende Bridge des Hubs kann das Relay weiterleiten. Eine direkte eigene Bridge bleibt optional. |
| Gemeinsamer Bridge-Kern | siehe Manifest | CLI, SavedVariables-Parser und Payload-Bereinigung. Beide native Pakete und der Node Companion müssen sich beim selben Vertrag gleich verhalten. |

## Kompatibilitätsmatrix

| Kombination | Status und Testbedingung |
|---|---|
| SavedVariables v1 oder historisch ohne Marker → aktuelle Bridge → Sync-Payload v1 | Unterstützt für bekannte Datenformen und freigegebene Charaktere. Offline-Lua-Fixtures und Redis-Sync prüfen direkte und Relay-Daten. Datenqualität und Latenz im tatsächlichen Build bleiben ein Abnahmeschritt. |
| Gültiger neuerer unbekannter SavedVariables-Marker, gemischt mit altem Stand | Explizit unverstandene Quellen bzw. Relay-Einträge bleiben unübertragen. Eine gültige unabhängige Quelle verarbeitet die Bridge weiter. Unbekannter Payload-Schemawert erhält HTTP 400. |
| Aktuelle Geräte-API v3 + bereits gekoppelter älterer Client mit weiterhin gültigem Token | Bestehender Sync-Payload v1 und bisherige Geräteaktionen sind API-seitig kompatibel. Ältere Bridges besitzen abhängig von der Version keine belastbare Ablöse- oder Bindungsbestätigung; keine Freigabe als Paket für neue oder ersetzte Installationen. |
| Bridge mit Geräte-API-Vertrag v3 + Alt-API v1 oder v2 | Nicht als Paket-/Backend-Kombination freigeben. Scope, Bindungsfingerabdruck und eindeutig bestätigte Vorgänge sind Voraussetzung für die schreibenden Geräteaktionen. Eine laufende Sync-Sitzung mit v1-Payload beweist diese Kompatibilität nicht. |
| Aktuelle Geräte-API v3 und aktueller Client, anderer Scope, fremde Origin oder abweichender konfigurierter Redis-Server | Ablehnung. Registrierungs- und Widerrufsbelege gelten in der bestätigten Origin, dem Scope und der erwarteten konfigurierten Bindung. Die physische Trennung, tatsächliche Ressourcenidentität und Restore-Kontinuität bleiben Betriebsnachweise. |
| Neues Backend, bestehende Geräte v1 im selben Scope | Geräte gezielt fortführen oder mit aktuellen Nachweisen ersetzen. Bei fehlender Geräte-ID, unbekannter Bindung oder unklarer Herkunft ist eine Abwesenheitsantwort kein Widerrufsbeleg. Unterbrochene Altkopplungen dürfen ohne tatsächlichen Nachweis der früheren Bindung nicht als erfolgreich aufgelöst bestätigt werden. Kein pauschaler Widerruf. |
| Add-on v1 Relay mit abweichender Protokollversion | Nicht unterstützt. Die physische Paarprüfung muss alten und aktuellen Peer/Hub, regulären Empfang, Offline-Hub und Versionsmismatch umfassen. |
| Neuer und alter Redis-Writer gleichzeitig | Inkompatibel. Vor autoritativem Export und neuer v2-Schreibfreigabe allseitig Writer-Cutover nachweisen. Historischer Reader ist für die geprüfte Offline-Rollback-Projektion vorgesehen. |
| Neuer Browser/PWA und älterer Browser-Cache gegen aktuelle Daten-API | Cache-Aktualisierung, Offline-Wiederanlauf, Live-API außerhalb des Service Workers und übereinstimmende Generationen prüfen. Emulatorbefunde ergänzen den physischen iPhone-/Android-Test. |

## Auswirkung einer Änderung und Prüfwahl

Im PR je Änderung betroffene Produkte, geänderte Verträge, beide Alt-/Neurichtungen, verfügbare Datenmigration, Rückfallverhalten und die Nachweise für nicht betroffene Produkte festhalten. Gemeinsame Änderungen lösen die gemeinsamen E2E-Prüfungen aus.

| Änderungsbereich | Verpflichtende Nachweise |
|---|---|
| Web-Ansichten, Service Worker, öffentliche API | Dashboard-Gesamtsuite, Browser-/Gerätematrix, frische/alte/Offline-Profile und PWA-Upgrade gegen vorherigen Stand |
| Persistenz, Rollen, Geräteverwaltung, Sync | Dashboard und beide Bridges, tatsächlicher CLI→API→isolierter Redis→Dashboard-Lesepfad, alte und neue SavedVariables, Restore-/Rollback- und ACL-Gegenproben |
| Bridge-Kern, Parser oder Payload | Beide Bridges, Companion und Backend. Direkt- und Relay-Datensatz, gemischte SavedVariables-Versionen, Privacy-Whitelist, echte Versionsgrenzen und verlorene Bestätigungen |
| Plattform-Wrapper bzw. nur dessen Paketlayout | Betroffenes OS, passender Download, Paketstart, Autostart, Update, Deinstallation und Wiederanlauf. Bei Funktionsänderung gemeinsames Geräte-E2E ergänzen. |
| Add-on Lua, TOC bzw. Relay | CurseForge-Paket, Lua 5.1, Spiel-/Relay-Test, Auslesen alter und neuer SavedVariables auf beiden Bridges, keine zusätzlichen privaten Domänen oder unnötige Last |

Die Übergreifprobe verbindet den tatsächlichen WoW-Build und das installierte CurseForge-ZIP, den Relay-Hub bzw. eine native Bridge, die isolierte Geräte-API, die freigegebene Redis-/Blob-Bindung und dieselbe öffentlich sichtbare Profilgeneration auf beiden API-Routen und im Browser. Verlust einer Antwort, Wiederholung und kontrollierter Wiederanlauf dürfen den fachlichen Stand nicht vervielfachen oder zurücksetzen. Physische Einzel- und E2E-Proben bleiben als eigene Nachweise offen, bis das Ergebnis protokolliert ist. [Betriebsabnahme](../audits/2026-11-28-sanierung/Betriebsabnahme.md) · [Geräte-Lebenszyklus](../audits/2026-11-28-sanierung/Geraetelebenszyklus.md)

## Kandidatenidentität und Freigabeprotokoll

Der Paket-Workflow baut am exakten PR-Head und erzeugt pro ZIP einen Nachweis mit Git-SHA, Produktversion, Variante, Vertragsversionen, SHA-256 der ZIP-Datei und Dateigröße. Die Add-on-Paketquelle stammt aus dem Git-Baum dieses Commits. Der ZIP-Schritt sortiert Dateipfade, setzt feste Zeitstempel und definiert die Berechtigungen für ausführbare macOS-Dateien. Bei identischen Eingabedateien und gleicher Python-/zlib-Laufzeit erzeugt er identische ZIP-Bytes. Die nativen Bridges verwenden Bun 1.4.5 mit deaktivierter automatischer Konfigurationssuche für `.env` und `bunfig.toml`. Explizite Umgebungsvariablen der Startumgebung und die Bridge-Konfiguration gelten weiter. Die Prüfung identischer ZIP-Bytes belegt die Wiederholbarkeit der Archivierung. Kompilat, Signatur und installierte Plattform bleiben eigene Nachweise. [Paket-Workflow](../../.github/workflows/addon-ci.yml) · [ZIP-Prüfung](../../scripts/test-release-archive.py)

Der Dashboard-Workflow prüft den exakten PR-Head und erzeugt zwei Produktquellnachweise sowie den gemeinsamen Rollout-Nachweis `dashboard deployment`, der beide Produktversionen erfasst. Alle drei referenzieren die getestete Revision. Für eine Freigabe GitHub-Run und Artefakt-ID mit dem exakten Provider-Deployment bzw. Paketbuild verbinden. Die Prüfung der Provider-ID und der Laufzeitkonfiguration erfolgt bei der Betriebsabnahme. Ein lokal geänderter Quellstand ohne SHA ist Diagnosematerial. GitHub-Transportarchiv und eingebettetes ZIP haben jeweils eine eigene Prüfsumme. [Dashboard-Workflow](../../.github/workflows/update-data.yml)

Die CLI-Hilfe zeigt die Version des gemeinsamen Bridge-Kerns. Produktversion und Paketidentität von Windows und macOS stehen im Paketnamen und seinem Nachweis. Das Feld `client.transportVersion` bleibt bei dieser Aktualisierung stabil.

Reproduzierbarer lokaler Nachweis für ein bereits gebautes ZIP, ohne Veröffentlichung:

```sh
product=bridge-macos
variant=player
package=$(node scripts/product-release.mjs name "$product" "$variant")
node scripts/product-release.mjs evidence "$product" "$variant" dist
shasum -a 256 "dist/$package.zip"
```

Die ZIP-Erzeugung lässt sich für das Add-on aus einem unveränderten Checkout wiederholen. Die temporäre Paketquelle enthält nur die im Commit gespeicherten Add-on-Dateien.

```sh
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
package=$(node scripts/product-release.mjs name addon curseforge)
git archive --format=tar HEAD addons/DaltonDashboard | tar -x -C "$scratch"
python3 scripts/release-archive.py "$scratch/addons/DaltonDashboard" "dist/$package.zip" --prefix DaltonDashboard
unzip -t "dist/$package.zip"
DALTON_RELEASE_EXPECTED_COMMIT=$(git rev-parse HEAD) node scripts/product-release.mjs evidence addon curseforge dist
```

Für jede Freigabe festhalten: Produkt, Version, Changelog, Quell-SHA, CI-Run und Artefakt-ID, Paket-Hash, Zielplattform und Spiel-Build soweit anwendbar, vorherige kompatible Version, Prüfergebnis einschließlich offener Teilfragen, Entscheidung und Datum. Für Dashboard außerdem verifizierte isolierte und später autorisierte Produktions-Deployment-ID sowie Versionsanker. Für CurseForge gehören Datei-ID und bestätigter Zielkanal ins Protokoll, für native Pakete die geprüfte Distribution einschließlich etwaiger Signatur- oder Plattformwarnungen. Die bisherige CI-Namensversion kann nachgelagerten neuen Kandidatenbelegen nicht rückwirkend zugewiesen werden.

| Bekannter Basiskandidat | Exakte vorhandene Identität |
|---|---|
| Quellstand und Preview | `591c2a12cdae2b6fec3f800112495b322b2e81ad`, Preview `dpl_86YBM6fKEibonsBgjRcbfyPA3duY` laut Issue #121. Buildstatus belegt Build, keine physische Laufzeitbindung. |
| WoW-Forever-Add-on und Node Companion | Actions-Run `46165727564`, Artefakte `15270874770` und `15270829897`. |
| Windows Bridge | Actions-Run `46165727564`, Artefakte `15272035001` (Administration) und `15271821889` (Spielervariante). |
| macOS Bridge | Actions-Run `46165727564`, Artefakte `15271747019` (Administration) und `15271856558` (Spielervariante). |

[Basiskandidat](https://github.com/tamorok44/dalton-dashboard/commit/591c2a12cdae2b6fec3f800112495b322b2e81ad) · [Actions-Run](https://github.com/tamorok44/dalton-dashboard/actions/runs/46165727564) · [Projektauftrag](https://github.com/tamorok44/dalton-dashboard/issues/121)

## Produktrelease, Systemrelease und Rückfall

1. Für einen Produktrelease aus dem geprüften Commit den betroffenen Produkt-Tag und die zugehörigen Paket-/Deployment-IDs erfassen. Freigegebene Paketbytes, Produktversion und Prüfsumme bleiben unverändert. Ein neuer Build mit anderer Prüfsumme benötigt erneute Zuordnung und Prüfung. Ein Add-on-Release beinhaltet ausschließlich das Add-on-ZIP für CurseForge.
2. Ein Systemrelease referenziert mit `system/<YYYY-MM-DD>.<laufende Nummer>` die exakten kompatiblen Produktstände, die Add-on-Version und den gemeinsamen E2E-Nachweis. Bridge- und Add-on-Pakete können aus anderen geprüften Commits stammen. Für Frontend und Backend gilt derselbe Deployment-Commit. Das gemeinsame Rollout-Protokoll führt beide Produktversionen.
3. Vor dem Produktionswechsel Entscheidung der Produktverantwortung, technische und isolierte Betriebsabnahme, Produktnachweise, getestete Rückfallreihenfolge und das Fenster der Writer-Sperre festhalten. Alte Writer stilllegen und ihre Providerberechtigung einzeln entziehen, laufende Fristen abwarten, danach autoritativ sichern und Restore/Versionskonsistenz nachweisen. Schreibschranken bleiben bis zum jeweiligen Freigabepunkt aktiv.
4. Die neue Geräte-API muss eindeutig aktiv und mit gültigem Altbestand kompatibel sein, bevor die neue Windows- oder macOS-Bridge verteilt wird. Neue Datenbankwriter erst bei bestätigtem Writer-Cutover und Restore-/Versionsnachweis freigeben. Danach isolierte End-to-End-Belege, kontrollierter Produktionstest nach Genehmigung und stufenweise Verteilung der tatsächlich geänderten Produkte. Bei veränderter Release-Reihenfolge erneut Kompatibilität prüfen.
5. Bei fehlendem Nachweis oder einem Fehler neue Writer und Verteilung anhalten. Offene Bridge-Akten mit einer kompatiblen Geräte-API und derselben oder einer nachweislich kompatiblen Bridge-Version beenden oder widerrufen. Vor Backend-Rollback die Offline-Projektion und beide Versionsausgaben prüfen, nach Provider-Restore ältere Einladungen und nachfolgende Widerrufe abgleichen. Alte Writer bleiben bis zur dokumentierten Freigabe gesperrt. [Betriebsabnahme](../audits/2026-11-28-sanierung/Betriebsabnahme.md)

PR #116 bleibt ein Draft. Die Workflows erzeugen Testnachweise und Pakete; Tags, GitHub-Releases, CurseForge-Uploads und Deployments folgen ausschließlich der genehmigten Freigabe.
