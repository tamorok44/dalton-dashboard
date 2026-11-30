# Technische Gegenprüfung des Release-Kandidaten

Geprüft wurden der Quellcommit `1ddebcc99be59f5749063aca6726397ddd512c72` und der Dokumentationsstand `607e8f2f638814d46447734531b64d1fa153da93`. Die beiden Stände wurden getrennt ausgewertet. Die daraus entstandenen Quellkorrekturen liegen in `b3334865adae95b647118fb74a1b99d307226b36` auf `audit-remediation/p0-20261126`. [PR #116](https://github.com/tamorok44/dalton-dashboard/pull/116)

## Befunde und Korrekturen

| Priorität | Befund am Ausgangsstand | Abstellung und Nachweis |
| --- | --- | --- |
| P1 | Der macOS-Installer stufte einen bereits beschreibbaren Zielordner durch `chmod` um und schrieb eine fest benannte Zwischendatei, bevor alle Zielpfade geprüft waren. Der Deinstaller prüfte Besitzer, Schreibmodus und Dateityp seines Installationsziels zu spät. Eine fehlerhafte lokale Installation konnte so Zustand verändern oder außerhalb der erwarteten lokalen Grenzen arbeiten. Fundstellen `bridge/Installieren.command:33–66` und `bridge/Deinstallieren.command:25–31` am Prüfling. | Vor Dateiarbeit Besitz, Fremdschreibrechte und Pfadtypen prüfen. Installer reserviert exklusive temporäre Dateien. Isolierte Wrapper-Gegenprobe bestätigt, dass beide Operationen den unsicheren Ordner ablehnen, die vorhandenen Dateien erhalten und keinen Geräteprozess starten. |
| P1 | Der Windows-Deinstaller folgte einem umgeleiteten Installations- oder Einzelpfad vor dem Widerruf bzw. beim Ausführen der Hintergrundverwaltung. Damit waren Widerruf und Entfernen bei abweichendem Zustand nicht zuverlässig auf die vorgesehene Installation begrenzt. Fundstellen `bridge/uninstall-windows.ps1:20–40` am Prüfling. | Installationsordner, ausführbare Datei, Hintergrundskript und Commit-Dateien mit Literalpfaden auf reguläre lokale Dateitypen prüfen. Eine native NTFS-Regression bestätigt die Ablehnung eines umgeleiteten Installationsordners und den Erhalt der synthetischen Konfiguration. |
| P2 | Die Abnahmeakte übernahm Hash und Identität der Vorgänger ungeprüft. Passende Hashes zu irgendeiner Belegdatei konnten mehreren Fällen zugeordnet werden. Das konnte der zweiten Prüfperson einen zu vollständigen strukturellen Status anzeigen. Fundstelle `scripts/acceptance-packet.mjs:87–101` am Prüfling. | Schema 2 prüft Vorgänger-Metadaten und tatsächliche Bridge-ZIP-Bytes, die getrennte Dashboard-Vorgängerbereitstellung mit eigenem Quellnachweis und die Bindung jedes Fallbelegs an Fall, Commit, Umgebung, Zeitpunkt und Ergebnis. Negativtests weisen falsche ZIP-Bytes und den Beleg eines anderen Falls ab. |

Ein Linux-WebKit-Lauf zu `b333486` verlor beim ersten Offline-Neustart die Testverbindung nach simulierten Socket-Abbrüchen. Vorher lieferten alle vier Cache-Leseproben HTTP 200. Die Korrektur in `1e3377f2fc2f88d7777e92059bd6022f0459b507` betrifft ausschließlich den Browser-Prüfstand. Er simuliert für diesen Runner eine nicht verfügbare Quelle mit HTTP 503 und verifiziert die Offline-Neunavigation ohne Anfrage an den Testserver. Alle fünf Browserjobs bestanden mit dem korrigierten Prüfstand, einschließlich Linux-WebKit. Die unabhängige lokale WPE-Gegenprobe bestand vier Varianten und drei Offline-Neunavigationen. Die übrigen CI-Runner testen weiterhin Socket-Abbrüche. Das tatsächliche Offline-Verhalten auf Geräten bleibt ein externer Prüffall.

Im überprüften Änderungsausschnitt wurde kein P0 bestätigt. Beide bestätigten P1-Befunde sind im korrigierten Paketstand behoben und durch die nativen CI-Läufe abgesichert. Backend-Produktcode, Frontend/PWA, Bridge-Kern, SavedVariables- und Relay-Schnittstelle sowie Add-on blieben gegenüber `1ddebcc` bytegleich. Frühere Datenintegritätsbelege bleiben daher nutzbar. Der tatsächliche private Archivabruf und Provider-Restore bleiben betriebliche Gates. Bei der unabhängigen Sichtung gilt ein CI-Status nur für seinen Quellcommit und seine jeweilige Umgebung.

## Prüfumfang und Nachweise

- Alle sechs vorhandenen lokalen ZIPs zu `1ddebcc` wurden unabhängig gegen Paketmetadaten, SHA-256, Größe, Commit, ZIP-CRC und Mitgliederzahl geprüft. Die CI-Builds zu diesem Commit stehen getrennt in der [ursprünglichen Abschlussakte](Abschlusskandidat-2026-11-30.md).
- Die Paketversionen der korrigierten Wrapper sind macOS **0.1.0-beta.6** und Windows **0.1.0-beta.7**. Bridge-Kern **0.1.0-beta.5**, Frontend **0.1.0-beta.5**, Backend **0.1.0-beta.2** und Add-on **0.1.0-beta.3** behalten ihre Vertragsversionen.
- Gezielte lokale Prüfungen für Bridge-Dateizustand und Backup-Kopien, zehn macOS-Wrapper-Gruppen unter Linux Zsh, Aufbewahrung und Restore-Inventur, Architekturgrenzen, Paketidentitäten sowie die Abnahmeakte. Die nativen Windows- und macOS-Paketjobs sowie der Add-on-Paketjob bestanden. Die isolierte Datenabnahme und die Geräteberechtigungsprüfung unter Redis waren ebenfalls grün. Vier korrigierte Bridge-ZIPs wurden aus den bereits verifizierten, unveränderten Binärdateien lokal zweimal bytegleich paketiert. Dateiliste, CRC und SHA-256 stimmen. Ein Vergleich mit den heruntergeladenen GitHub-ZIPs liegt nicht vor. [Lokale Paket-Hashes](Paketnachweis-b333486.json)
- Die 55 Kriterien, Anwendbarkeit und Gewichte wurden mit den Generatoren erneut geprüft. Die Werte bleiben eine technische Teilbewertung. Die gezielte Fehlerkorrektur begründet keine automatische Aufwertung. Weiterhin belegt sind 75,75 gesamt, 78,20 Frontend, 74,20 Backend, 66,84 Windows, 66,38 macOS und 63,06 für die Add-on-Schnittstelle. [Abschlussmatrix](Abschlussmatrix-2026-11-30.md)

Die Paket-, Dashboard-, Daten- und Geräteprüfungen bestanden am korrigierten Produktcommit `b333486`. Die Browser-Matrix bestand am reinen Prüfstandcommit `1e3377f`. [native Pakete und Add-on](https://github.com/tamorok44/dalton-dashboard/actions/runs/46371955696), [Dashboard](https://github.com/tamorok44/dalton-dashboard/actions/runs/46371955642), [Browser mit korrigiertem Prüfstand](https://github.com/tamorok44/dalton-dashboard/actions/runs/46372637900), [Offline-Datenabnahme](https://github.com/tamorok44/dalton-dashboard/actions/runs/46371955738) und [Geräteberechtigungen](https://github.com/tamorok44/dalton-dashboard/actions/runs/46371955739). CI meldet die veraltete Node-20-Runtime gepinnter Actions und führt sie auf Node 24 aus. Das bleibt ein Wartungspunkt (P3).

## Technische Entscheidung

| Produkt | Empfehlung |
| --- | --- |
| Windows Bridge | Korrigierte Version 0.1.0-beta.7 in die isolierte Geräteabnahme geben. |
| macOS Bridge | Korrigierte Version 0.1.0-beta.6 in die isolierte Geräteabnahme geben, getrennt für Apple Silicon und Intel. |
| Frontend/PWA | Quellstand für isolierte Browser-, Mobilgeräte- und Assistenzabnahme freigeben. |
| Backend/Datenhaltung | Quellstand für die geschützte isolierte Provider-Abnahme freigeben, sobald Zielidentitäten, Rollen und kostenfreier Spielraum attestiert sind. |
| Add-on-Schnittstelle | Den Kandidaten 0.1.0-beta.3 für lokale Ingame-Abnahme des vorgesehenen Builds und des Relay-Wegs freigeben. |

Kein Produkt erhält eine Produktionsfreigabe. Für beide Bridges ist der ursprüngliche Paketstand wegen der lokalen Pfadbefunde von dieser Empfehlung ausgenommen.

## Externe Abnahme und Sperren

Der [aktuelle Abnahmebogen](Abnahmevorlage-b333486.json) führt weiterhin genau 37 Fälle in sieben Arbeitsgruppen. Die Reihenfolge bleibt Betriebsvorbereitung, getestete Ausgangsstände, Kandidatenprüfung und kontrollierter Wiederanlauf. [Ausführungsanleitung](Abnahmepaket.md) · [Geräte- und Spielkriterien](Geraete-und-Spielabnahme.md)

| Fälle | Extern benötigter Nachweis |
| --- | --- |
| B1–B7 | Betrieb und unabhängige zweite Rolle attestieren isolierte Upstash-, Blob- und Functions-Ressourcen, Rechte und Restkontingente. Danach Fristen, Tageslauf, privaten Archivzugriff, Restore/RPO/RTO und bereinigte Bestandsinventur nachweisen. Datenverantwortliche bestätigen Retention und Nutzungsrechte. Writer-Stilllegung und Cutover-Nachweise bleiben an die spätere Freigabe gebunden. |
| N1–N6 je Windows, Apple Silicon und Intel | Physische Geräte, normale Testkonten und exakte Vorgänger- sowie Kandidatenpakete. Installation, Kontoanmeldung und Autostart, Update, Neukopplung, Unterbrechung, Widerruf und Deinstallation prüfen. Signierung, Gatekeeper/Notarisierung bzw. Windows-Vertrauensprüfung nachweisen. |
| M1–M3 je iOS und Android, einmal Assistenztechnik | Vorversion und Kandidat unter derselben geschützten isolierten HTTPS-Origin betreiben. Native PWA-Installation, Update, Offline-Start und Rückkehr online prüfen. Tatsächlichen Screenreader, Tastatur und Kontrast auf illustrierten Flächen einbeziehen. |
| W1–W5 | Tatsächlicher WoW-Forever-Build, Paket und SavedVariables, Relay zwischen Hub und Peers, belegbare fachliche Ingame-Regeln sowie Ressourcenmessung auf einem realen Gerät. Eine spätere autorisierte CurseForge-Verteilung hat einen eigenen Nachweis. |

Die Nutzer benötigen für die externe Abnahme eine bereinigte Akte, die jeweiligen Geräte und die attestierte kostenfreie Teststrecke. Änderungen an Produktionsdaten, Merge und Veröffentlichung sind davon getrennt.
