# Technischer Abschlussauftrag für Codex – Dalton Dashboard

## Unveränderliche Ausgangslage

PR #116, exakter Produktkandidat `819dc2fa103f7cae12983f80ee4df5e3d16856f5`. Separater Lab-Zweig `audit-lab/upstash-scratch-20261130`. Die Sicherungsprototypen sind dort isoliert; sie sind **keine** freigegebenen Produktfunktionen. Kein Merge, keine Veröffentlichung, keine produktiven Schreibzugriffe, keine neuen Fixkosten. Budgetfreigabe einmalig 5 USD für Lab-Arbeiten, bisherige endgültige Zusatzkosten nicht nachweisbar. Keine neuen Provider-Builds oder kostenpflichtigen Ressourcen ohne bestätigte Deckung. Ziel 95/100, letzte unabhängig bestätigte 75,75/100, 37 externe Fälle formal offen.

## Ein einziger gezielter Abschlussreview (Medium, keine wiederholte Vollinventur)

1. Prüfe den tatsächlichen Produktdiff seit der letzten unabhängigen Bewertung, besonders `scripts/sync-deadline.mjs`, private Blob-URL-Kanonisierung, Installations-/Wiederanlaufpfade, Fencing, Widerruf, Deadline, die Prüfinfrastruktur und Regressionen. Reale Upstash-EVAL-Fehlerkorrektur ist im Kandidaten enthalten. Unterscheide echte Produktfehler von Testadapterfehlern.
2. Prüfe separat die Lab-Werkzeuge `scripts/isolated-backup-engine.mjs`, `scripts/persist-isolated-backup.mjs`, `scripts/product-recovery-policy.mjs`, `scripts/qa-archive-relocation.mjs`. Prüfe insbesondere: Vertrauensgrenze der Attestierungen, Authentizität der Redis-DUMP-Daten gegenüber unabhängigen Inhaltswerten vor erstem Restore-Schreibzugriff, Key-/Typ-/TTL-Policy für dynamische Namensräume (einschließlich Prozentkodierung), Quarantäne alter Grants/Revocations/Leases/Budgets, Dateisicherheit, vollständige Blob-Inventur und Referenzmigration, abgebrochene/mehrfach ausgeführte Vorgänge, Grenzen bei großen Beständen. Verhindere automatische Aktivierung. Prüfe ausdrücklich, ob das Verfahren tatsächlich vollwertiges Backup ist oder nur isolierter Restore-Prototyp; keine unberechtigte Gleichsetzung.
3. Prüfe die bestehenden Backend-/Frontend-/Bridge-/Addon-Schnittstellen und deren Kompatibilität, ohne neue Features zu entwickeln. Unabhängige Paket-Reproduzierbarkeit nur soweit real überprüfbar; CI-Integrität nicht mit lokalem Rebuild gleichsetzen. Vergleiche die aktuellen Paketnachweise mit den vorherigen, beachte unterschiedliche Workflow- und Checkout-SHAs beim Mac-Ersatzlauf.
4. Überprüfe alle 55 Kriterien und vier Produktteilmatrizen anhand der tatsächlichen Nachweise. Nur nachgewiesene Qualitätspunkte anrechnen. Die externen Fälle nicht fiktiv schließen. Schweregrade P0–P3, exakte Datei/Zeile, Reproduktion, Auswirkung, Behebung/Restrisiko.
5. Behebe nachgewiesene, eigenständig lösbare P0/P1 und klar abgegrenzte P2, soweit sicher und im bestehenden Umfang. Keine pauschalen Refactors. Neue Produktänderung = neuer Commit, passende Versionen und gezielte Regression; keine erneute Freigabebehauptung aus alten Artefakten. Nur kostenlose CI und lokale Tests, keine Produktionszugriffe.
6. Liefere ein einziges technisches Abschlussgutachten mit tatsächlichen Testresultaten, letzter Kandidatenidentität, externer Restliste und ausdrücklicher Aussage, was freigegeben werden kann. Wenn ein Kriterium externe Daten erfordert, benenne den konkreten kleinsten fehlenden Nachweis statt neuer allgemeiner Optimierungsvorschläge.

## Vorhandene Belege

- [Projektauftrag #121](https://github.com/tamorok44/dalton-dashboard/issues/121) – vollständige Chronologie inklusive fehlgeschlagener Läufe.
- [55-Kriterien-Zuordnung](https://github.com/tamorok44/dalton-dashboard/blob/7364bab7c2093e00318674284edef5fbdd75932c/evidence/Qualitaetszuordnung-2026-11-30.md).
- [Reale Lab-Nachweise](https://github.com/tamorok44/dalton-dashboard/blob/7364bab7c2093e00318674284edef5fbdd75932c/evidence/Lab-Nachweise-2026-11-30.json).
- [Kandidatkorrektur/Produkt-Recovery](https://github.com/tamorok44/dalton-dashboard/blob/aebb726e47ca0a6052371e31aa824e51c615a474/evidence/Fortschreibung-819dc2f.md).
- [HTTPS-Wire, Restore-Policy, Intel-Mac-Abnahme](https://github.com/tamorok44/dalton-dashboard/blob/9798eb9f757de03829601d78eba7abb9554fa66a/evidence/Fortschreibung-819dc2f-HTTPS-Policy.md).
- [Exakte Originalpaketprüfung 46484163223](https://github.com/tamorok44/dalton-dashboard/actions/runs/46484163223): 10 äußere Archive, 8 innere ZIPs, 14 Evidenzdatensätze; erfolgreich. Maschinenlesbarer Bericht im selben Lab-Zweig: `evidence/CI-Originalpakete-819dc2f.json`.
- Neue Abnahmevorlage `evidence/Abnahmevorlage-819dc2f.json`, Schema 3. Die Vorlage ist bewusst unvollständig; keine falschen Atteste.

## Tatsächlich externe Freigabehürden

B1–B7: vollständiger physischer Daten- und Archivbestand, zweite unabhängige Rolle, separate Blob-Zielinstanz, vollständige Recovery/Retention/Altwriter-Abnahme, RPO/RTO, belastbare Kostenabrechnung. N1–N6 auf Windows, Intel-Mac, ARM-Mac: reale Installation, Login, Upgrade, Widerruf, Deinstallation, Signierung/OS-Schutz. M1–M3 iOS und Android: reale Installation und Wechsel auf derselben HTTPS-Origin. W1–W5: tatsächlicher WoW-Client, Spielregeln und Relay, Ressourcenmessung. Assistenztechnik: reale Bedienung mit Screenreader/Tastatur. Die geschützte mobile Vorgänger-Shell ist unter https://dalton-abnahme-lab.vercel.app verfügbar; vollständige geschützte Bridge-API und mobiles Upgrade ausstehend. Lokale HTTPS-Wire-Prüfung mit echter Redis-Anbindung ist bestanden, aber nicht mit Vercel- oder nativen Spielergeräten gleichzusetzen. Keine native Apple-Silicon-Ausführung bisher. Keine Aussage über eine vollständige Produktfreigabe, solange diese Nachweise fehlen.
