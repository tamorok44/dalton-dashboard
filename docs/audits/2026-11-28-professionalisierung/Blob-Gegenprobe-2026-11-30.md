# Reale private Blob-Gegenprobe – 30.11.2026

Ausgangspunkt: Produktcommit b3334865adae95b647118fb74a1b99d307226b36, Dokumentationscommit d051051bf0f4846c3aea5606531921a4853b880b. Freigegebener einmaliger Planungsrahmen für isolierte Abnahme: 5 USD statt 0 EUR; keine Fixkostentarife und keine produktiven Zugriffe.

Separates Projekt dalton-abnahme-lab, ausschließlich zugeordneter privater Blob-Store in fra1, keine produktive Redis- oder Blizzard-Bindung. Zwei kleine geschützte Testdeployments mit unverändertem Kandidatenmodul, originalem package-lock und synthetischen Archiven. Kein Cron, keine Produktveröffentlichung.

- dpl_p869yqDQqzaHhkkoFNGBWVYshn6Y: HTTP 503; vier Teilprüfungen erfolgreich (fehlendes Archiv, PUT, anonymer GET 403, selektive Löschung), Rücklesevergleich fehlgeschlagen; 1.220 ms, clean=true.
- dpl_8d3NC2a6uAtrLc6yX8LeJnmab6Cs: HTTP 503; 7/8 erfolgreich; PUT und GET lieferten denselben Archivpfad, Roster-Key, SHA-256, 199 komprimierte und 296 rohe Bytes. Ausschließlich URL-Rohstrings verschieden; URL.href identisch. Direkter SDK-Export bytegleich und gegen Exportbeleg validiert, Überschreiben verweigert, manipulierte Bytes abgelehnt, Löschung und Nichtvorhandensein bestätigt; 1.987 ms, clean=true.
- P1 bestätigt: Die Tageshandler-Vergleiche erwarten identische URL-Rohstrings; der echte Provider liefert semantisch identische DNS-Namen unterschiedlich geschrieben. Neue Archivmetadaten verwenden kanonische DNS-Schreibweise. Auch bereits indizierte Referenzen werden sicher verglichen, ohne Pfad, Store, SHA, Größe oder Authentifizierungsanforderungen zu lockern. Regressionen für Groß-/Kleinschreibung und falsche Authority/Pfadbestandteile ergänzt. Fix noch unabhängig und real gegenzuprüfen.

Die Probe ist kein vollständiger B1/B3/B4- oder Functions-Fristnachweis. Keine externe Fallfreigabe und keine Bewertungsänderung. Keine Secrets dokumentiert. Produktionsfreigabe bleibt gesperrt.
