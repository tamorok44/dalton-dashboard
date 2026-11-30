# Dalton Dashboard Sync Companion · Beta 1

Die Bridge ist bewusst vom WoW-Addon getrennt. Auf Christians Rechner läuft sie als Master-Hub; optional kann jeder weitere Dalton-Spieler dieselbe Bridge einmalig koppeln. Danach läuft sie ohne sichtbares Fenster automatisch im Benutzerhintergrund.

## Voraussetzungen

- Das WoW-Addon Dalton Dashboard ist installiert.
- Für die normale Nutzung ist **kein Node.js, Bun oder Terminal** erforderlich: Windows und macOS erhalten jeweils eine eigenständige Bridge-Datei.
- Jeder Dalton-Spieler erhält einen einmaligen Einrichtungscode. Daraus wird ein eigener Gerätezugang erzeugt, der ausschließlich den zugeordneten Charakter synchronisieren darf.
- Windows und macOS sind gleichwertig unterstützt. Windows nutzt einen benutzergebundenen Task mit Wiederanlaufprüfung, macOS einen LaunchAgent.
- Preview-Endpunkt und Vercel-Share-Link sind ausschließlich für interne Tests gedacht und gehören nicht in das spätere Benutzerpaket.

## Datenschutz

Der Standard-Sync überträgt ausschließlich:

- Charakteridentität
- Spieler-Spellbook
- aktuellen Standort und die schlanke Standorthistorie
- Instanz-/Raid-Lockouts
- Hunter-/Pet-Daten
- Händler- und Lehrerbeobachtungen

**Gold, Taschen und Bank werden nicht übertragen.** Diese Bereiche werden bereits vor Erzeugung des Sync-Payloads verworfen. Der Server weist Payloads mit diesen Bereichen zusätzlich ab.

## Erster Test ohne Upload

Im entpackten Ordner:

```bash
node dalton-sync-client.mjs --dry-run
```

Der Companion sucht automatisch den neuesten vertrauenswürdigen Dalton-Charakterdatensatz und zusätzlich Coles accountweites Relay-Postfach. Dadurch können Chucky, Dolly und Viola nach einem Ingame-Relay ohne eigene Zusatzsoftware mit synchronisiert werden. Falls nötig kann der lokale Charakterpfad explizit angegeben werden:

```bash
node dalton-sync-client.mjs --dry-run --file "/vollständiger/Pfad/DaltonDashboard.lua"
```

## Beobachtungsmodus

```bash
node dalton-sync-client.mjs --watch
```

WoW schreibt SavedVariables regulär bei **Logout** bzw. **/reload**. Danach synchronisiert der Companion Coles eigenen Datensatz und alle neuen Einträge aus dem Relay-Postfach nacheinander. Innerhalb des Spiels läuft dadurch kein Dateimonitoring und kein Internetverkehr.

Bei einem Ausfall von Netz oder Server versucht die Bridge die noch nicht bestätigte Synchronisierung im Hintergrund mit wachsenden Abständen erneut. Sobald die Bestätigung vorliegt, wartet sie auf die nächste Dateiänderung. Die Bridge liest beim erneuten Versuch den neuesten verfügbaren Spielstand aus den SavedVariables. Eine eindeutig abgelehnte Geräteberechtigung erfordert die Prüfung der Kopplung und einen Neustart der Bridge.

## Echter Preview-Sync

Der private Schlüssel wird niemals als Kommandozeilenargument oder im Addon gespeichert. Er liegt nur in der lokalen Umgebung:

```bash
export DALTON_SYNC_TOKEN='...'
export DALTON_SYNC_ENDPOINT='https://<preview>/api/addon-sync'
export DALTON_SYNC_PREVIEW_SHARE_URL='https://<preview>/?_vercel_share=...'
node dalton-sync-client.mjs --watch
```

Für Max, Valentin und Stephan bleibt der Ingame-Relay zu Cole der erste Fallback. Wer die optionale Bridge installiert, bekommt zusätzlich den Solo-Weg: Nach `/reload` oder Logout werden die freigegebenen Daten selbst dann hochgeladen, wenn Christian komplett offline ist. Die Windows-Bridge startet über die Benutzeraufgabe ohne sichtbares Fenster; macOS nutzt einen LaunchAgent.


## Installation für Spieler

### macOS

1. Bridge-Paket entpacken.
2. `Installieren.command` starten und den einmaligen Einrichtungscode eingeben.
3. Die Bridge wird nach `~/Library/Application Support/DaltonDashboardBridge/` installiert.
4. Ein LaunchAgent startet sie bei jeder Anmeldung automatisch im Hintergrund.
5. Zusätzlich wird `~/Applications/Dalton Dashboard Bridge deinstallieren.command` angelegt.

Die heruntergeladenen Installationsdateien können danach gelöscht werden.

### Windows

1. Bridge-Paket entpacken.
2. `Installieren.cmd` starten und den einmaligen Einrichtungscode eingeben.
3. Die Bridge wird unter `%LOCALAPPDATA%\DaltonDashboardBridge\` installiert.
4. Die Benutzeraufgabe startet sie künftig unsichtbar bei der Anmeldung und prüft minütlich, ob ein Neustart erforderlich ist. Bei einer offenen Kopplung oder einer gehaltenen Verwaltungssperre startet kein neuer Watcher.
5. Im Windows-Startmenü wird **Dalton Dashboard Bridge deinstallieren** angelegt.

Die heruntergeladenen Installationsdateien können danach gelöscht werden.

## Deinstallation und Geräte-Widerruf

Die Deinstallation ist auf beiden Plattformen absichtlich zweistufig abgesichert:

1. Die installierte Bridge widerruft ihren eigenen Gerätezugang serverseitig.
2. Erst nach erfolgreichem Widerruf werden Autostart, lokale Konfiguration und Bridge-Dateien entfernt.

Dadurch kann eine alte Kopie der lokalen Geräte-Konfiguration nach der Deinstallation nicht weiter synchronisieren. Für den serverseitigen Widerruf ist während der Deinstallation eine Internetverbindung erforderlich. Das WoW-Addon selbst wird durch die Bridge-Deinstallation nicht entfernt und kann unabhängig über CurseForge deinstalliert werden.


## Peer-Einrichtung durch Cole

Coles Hub-Gerät darf Einmal-Codes ausschließlich für **Chucky Dalton, Dolly Dalton und Viola Dalton** erzeugen. Es darf keinen neuen Cole-Zugang erstellen.

Nach der Installation wird nur auf Coles Hub-Rechner ein Helfer angeboten:

- macOS: `~/Applications/Dalton Dashboard Einrichtungscode erstellen.command`
- Windows: Startmenü **Dalton Dashboard Einrichtungscode erstellen**

Der Helfer fragt den Zielcharakter ab, erzeugt einen 24 Stunden gültigen Einmal-Code und kopiert ihn in die Zwischenablage. Peer-Geräte erhalten diesen Helfer nicht.

Die Geräteberechtigungen bleiben eng begrenzt:
- jedes Gerät darf seinen eigenen Dalton-Charakter direkt synchronisieren;
- nur Coles Hub-Gerät darf zusätzlich einen echten `dalton-peer-relay`-Datensatz von Chucky, Dolly oder Viola weiterleiten;
- Coles Hub-Gerät darf **keinen** fremden Direkt-Sync vortäuschen;
- Peer-Geräte dürfen weder andere Dalton-Charaktere synchronisieren noch weitere Einrichtungscodes erzeugen.

## Getrennte Kopplung von Preview und Produktion

Die automatische Übernahme eines Preview-Geräts in die Produktion ist abgeschaltet. Für eine neue Produktionskopplung ist ein regulär autorisierter Einrichtungscode aus der Produktionsumgebung erforderlich. Bereits gültige Produktionsgeräte bleiben unverändert gekoppelt. Ein Preview-Code oder Preview-Gerät gilt nicht als Produktionsberechtigung. Historische Deployments und bestehende Gerätezugänge müssen bei der betrieblichen Abnahme separat inventarisiert und gegebenenfalls widerrufen werden.


### Zielwahl und Geräteberechtigungen

Für alle Bridge-Befehle gilt: ausdrückliches `--endpoint` vor `DALTON_SYNC_ENDPOINT` vor gespeichertem Ziel vor Standardadresse. Jede zugangsdatenführende Anfrage verwendet HTTPS und folgt keinen Weiterleitungen. Ein lokal gespeicherter Gerätezugang ist an den HTTPS-Ursprung seiner Kopplung gebunden. Bei einem anderen Ziel muss dieses separat gekoppelt werden; ein explizit für das Ziel bereitgestelltes Umgebungs-Token kann für Sync und Einrichtungscode-Erstellung verwendet werden. Beim Widerruf wird ausschließlich der gespeicherte Gerätezugang am zugehörigen Ziel widerrufen. Ein abweichendes Ziel führt zum Abbruch ohne lokale Löschung. Ein gespeicherter Preview-Share-Link wird nur am gleichen HTTPS-Ursprung verwendet; ausdrücklich angegebene Share-Links müssen zum Ziel passen. `--dry-run` versendet keine Netzwerkanfragen und kann nicht mit Geräteverwaltung kombiniert werden.

Alle wertnehmenden Kommandozeilenoptionen benötigen genau einen nichtleeren, nicht als Option beginnenden Wert. Doppelte Optionen, mehrere Geräteverwaltungsaktionen und widersprüchliche Kombinationen werden vor dem Lesen der Konfiguration oder jedem Netzverkehr abgewiesen. `--help` steht allein; `--character` gehört nur zur Kopplung.

Kopplung und Widerruf sind prozessübergreifend exklusiv. Ein gleichzeitig gestarteter zweiter Verwaltungsbefehl bricht vor dem Serverkontakt ab und kann danach erneut ausgeführt werden. Die lokale Konfiguration wird atomar ersetzt. Eine nach einem Prozessabsturz verbliebene Sperre darf erst entfernt werden, wenn kein Verwaltungsprozess mehr aktiv ist. Die Sperre liegt neben dem Bridge-Verzeichnis und heißt `DaltonDashboardBridge.mutation.lock` (macOS/Windows) bzw. `dalton-dashboard-bridge.mutation.lock` (Linux). Normale Sync-/Watch-Prozesse benötigen diese Schreibsperre nicht. Eine beschädigte Konfigurationsdatei wird nicht stillschweigend überschrieben.

Ein Widerruf gilt nur bei HTTP 200 mit JSON-Inhalt und eindeutiger Bestätigung (`revoked: true, alreadyRevoked: false` oder `revoked: false, alreadyRevoked: true`). Leere, widersprüchliche, negative oder fremde Antworten lassen die lokale Konfiguration unverändert und führen zu einem Fehlerstatus. Damit brechen die vorhandenen Deinstallationsskripte in diesen Fällen ab.

### Lokalen Zustand wieder aufnehmen

Die beiden Commit-Dateien sind `config.json` (aktive Kopplung) und `pending-enrollment.json` (Geräteverwaltung). Das Journal speichert `claim`, `retire`, `activate` bzw. `cancel` oder die Widerrufsabsicht. Der Installer bestätigt den lokalen Autostart vor `--finish-install`. Der Widerruf entfernt lokale Berechtigungsdaten erst nach einer eindeutigen Serverbestätigung.

Nach einem abgebrochenen Update zunächst den alten Prozess und dessen Autostart eindeutig ausschließen. Eine möglicherweise aktive Sperre bleibt erhalten. Anschließend die vorgesehene Installer-Wiederaufnahme verwenden. Testproben dürfen Kopien der beiden Dateien in einem separaten synthetischen Testkonto prüfen. Fehlerhafte Dateien, Links oder offene Schreibrechte müssen als Fehler behandelt werden. Das Zurückkopieren einer echten alten Konfiguration würde einen früheren Gerätezugang reaktivieren wollen und ist kein unterstützter Restore-Weg. Nach Verlust des privaten Zustands koppele das Gerät neu und lasse den alten Zugang über die vorgesehene Verwaltung widerrufen. Keine Journale, Konfigurationen oder Einmalcodes als Supportartefakte weitergeben.

### macOS-Update und Hintergrunddienst

Für ein Update mit bestehender Kopplung öffne das neue Spielerpaket und lass den Einrichtungscode leer. Der Installer wartet, bis der alte LaunchAgent eindeutig nicht mehr registriert ist. Wenn macOS die Registrierung vorübergehend ablehnt, wiederholt er sie begrenzt. Erfolg setzt einen laufenden Prozess mit überprüfbarer PID und eine frische lokale Startbestätigung voraus. Der bestehende Kopplungsnachweis wird beim Update vorher serverseitig geprüft. Der Installer erzeugt keinen zusätzlichen WoW-Datenupload zur Startprüfung.

Bei einem Update ohne Kopplungsänderung versucht der Installer bei einem Startfehler, die vorherige Programmdatei und Startdatei wieder einzusetzen und den vorher registrierten Dienst erneut zu starten. Nach einer begonnenen Neukopplung bleibt die Wiederaufnahme erhalten. Falls macOS auch den Rückfall blockiert, bleiben die privaten Sicherungsdateien im Bridge-Ordner. Nach hartem Prozessabbruch bleibt die Gerätesperre zur manuellen Prüfung bestehen. Den Installer erst wieder ausführen, wenn die alte Installation oder Gerätemutation nachweislich beendet ist. Ein erneuter Versuch mit leerem Code setzt die bestehende Kopplung bzw. ihr Journal fort.

### Synchronisierung zu groß

Die Standard-Schnittstelle begrenzt eine Anfrage auf 900.000 UTF-8-Bytes. Bei größeren Snapshots lässt die Bridge den lokalen Fingerprint der Händler-/Lehrerlisten und redundante Händlerlinks mit übereinstimmender Item-ID in der Übertragung weg. Alle Beobachtungen und die SavedVariables bleiben erhalten. Reicht das nicht aus, meldet die Bridge den Größenfehler und sendet dieses Paket nicht. Die Meldung „Live-Abruf derzeit nicht verfügbar“ im Dashboard gehört zum separaten manuellen Profilabruf.
