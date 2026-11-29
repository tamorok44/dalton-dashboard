# Changelog

## 0.1.0-beta.3

- Ein älterer, verspätet eintreffender Relay-Stand kann einen neueren bestätigten Stand im Postfach nicht ersetzen. Bestätigungen bleiben an den konkreten Versand gebunden. Ältere Add-on-Versionen mit nachvollziehbarer Aufnahmezeit bleiben kompatibel.
- Das Relay-Postfach speichert nur die vorgesehenen Datendomänen. Unbekannte Formate lassen den vorhandenen Stand erhalten. Andere Charaktere lösen für ihre lokalen Daten keine Relay-Timer aus.
- Das Add-on initialisiert Build-Metadaten und Diagnoselisten einmal pro geladenem SavedVariables-Datensatz. Fehlerhaft typisierte Altwerte in den Metadaten blockieren den Spielstart dadurch nicht mehr.

## 0.1.0-beta.2

- Das Ingame-Relay behält Änderungen, die während einer Übertragung entstehen, und erkennt Bestätigungen nur für den passenden Versand.
- Wiederholungen bei anhaltender Drosselung und gleichzeitig offene Empfangsvorgänge sind begrenzt. Übertragungsformat und zulässige Datendomänen bleiben erhalten.

## 0.1.0-beta.1

### Neu
- Ereignisgesteuerte Erfassung von Charakter, Spellbook, Standort, Instanz-Lockouts sowie Händler- und Lehrerbeobachtungen.
- Jäger-/Begleiterdaten soweit der WoW-Forever-Client sie bereitstellt.
- Schlanke Standorthistorie ohne permanentes Positions-Polling.
- Ingame-Relay für die vier Dalton-Charaktere über die offizielle WoW-AddOn-Kommunikation.
- Direkter Relay-Versand zu Cole Dalton auch außerhalb einer Gruppe; bei offline erkanntem Cole gilt eine fünfminütige Sperrzeit statt einer Retry-Schleife.
- Inhaltsfingerabdruck verhindert erneute Komprimierung und Übertragung unveränderter Daten.
- Lokale Performance-Diagnose über `/dalton perf` und Relay-Status über `/dalton relay`.
- Optionale lokale Bridge für macOS und Windows: automatischer Solo-Sync nach `/reload` oder Logout, auch wenn Cole offline ist.

### Datenschutz
- Das WoW-AddOn selbst führt keinen HTTP-Zugriff aus und enthält keine Server-Zugangsdaten.
- Gold, Taschen und Bank sind nicht Teil des Standard-Syncs.
- Empfangene Relay-Daten werden vor der Speicherung nochmals um private Bereiche bereinigt.

### Performance
- Keine permanente `OnUpdate`-Schleife.
- Keine automatischen Taschen-/Bank- oder Goldscans im normalen Spielbetrieb.
- Datenerfassung erfolgt über konkrete WoW-Ereignisse und kurze, gebündelte Aktualisierungen.
