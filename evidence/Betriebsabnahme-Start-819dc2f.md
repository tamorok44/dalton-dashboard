# Start der realen Betriebsabnahme B1–B7

Kandidat 819dc2f. Codex-Review b4eccf7 und korrigierter Recovery-Prototyp 4d41f98 unverändert als Grundlage. Diese Fortschreibung ist absichtlich kein weiterer Produktentwicklungszyklus.

## Verwaltungsvorprüfung 30.11.2026
- Vercel-Projekt-IDs aus Verwaltungsmetadaten eindeutig verschieden: dalton-dashboard und dalton-abnahme-lab. Keine produktiven Daten gelesen oder geschrieben.
- Privater Lab-Blob store_IPvE7iKkyA7pg4rh hat genau eine Projektverbindung, Lab; Billing active; quotaExceeded=false. Das ist kein vollständiger Tarif-/Kostenbeleg.
- Testprojekt mit SSO; drei Redis-Umgebungsvariablen für Lab Production, Blob-Token für Lab Production/Preview/Development. Nur Metadaten gelesen, keine Tokens entschlüsselt.
- In sichtbarer Vercel-Mitgliederliste genau ein bestätigter Owner. Keine zweite Person als Betreiber/Reviewer attestiert. Kein neuer kostenpflichtiger Sitz.
- Rechnung endet weiterhin 30.11. 08:00 UTC. Teamgesamtbetrag 3,419283924697 USD im vorangegangenen Tagesintervall; keine Aussage über Abnahme-Zusatzkosten nach 08:00 UTC. Einmaliger 5-USD-Rahmen; noch kein belastbarer verbleibender Betrag.

## B1 ohne zusätzliche kostenpflichtige Benutzerlizenz
Vercel bietet seit Juni 2026 operations- und pfadgebundene Signed URLs an. Ein GET-Link kann keine PUT-/DELETE-Berechtigung übertragen. [Provider-Dokumentation](https://vercel.com/changelog/signed-urls-are-now-available-for-vercel-blob). Der exakte Produktkandidat verwendet @vercel/blob 2.9.0. Der Reviewer erhält ausschließlich eine kurzlebige GET-URL für eine entbehrliche synthetische Testdatei und den isolierten Redis-Read-only-Token außerhalb von GitHub, Chat und Logs. Keine Store-Writer-Credentials. Der zweite Mensch ist dadurch kein zusätzlicher Vercel-Teamplatz. Ob diese Rolle den ursprünglichen B1-Vertrag vollständig erfüllt, ist unabhängig zu attestieren: sie ist objektbezogen und kein vollständiges read-only Store-Listing.

Die neue Funktion `scripts/b1-independent-review.mjs` führt GET, negative Redis-SET/DEL/EVAL, Blob-Anonymzugriff sowie negative PUT/DELETE auf ausschließlich einer synthetischen Datei aus und liest den ursprünglichen Inhalt nach den Negativoperationen erneut zurück. Sie bindet die bekannten Lab-Ziele, getrennte IDs und Rollen, 5-USD-Kostenrahmen sowie maximal 10 Minuten Gültigkeit. Ein Timeout oder 5xx gilt nicht als Berechtigungsnachweis. Das Modul stellt keine öffentliche API bereit, schreibt keine Geheimnisse in Logs und schließt keinen Abnahmefall. Handoff mit Signed URL nur in privater lokaler Datei, nie in GitHub.

Live-Writer-Handoff erst nach Rollen-/Kostenattest, mit isoliertem Redis-Key dalton-qa:b1:<nonce> und Blob qa/b1/<nonce>/review.bin. Signierung ausschließlich GET, ohne Weitergabe des Store-Tokens, Ablauf <=10 min; Writer-Positive-Control und unabhängiger Reviewer-Lauf, abschließende Writer-Rücklese und selektive Bereinigung. Kandidaten-Blob-Roundtrip separat mit originalem saveDailySnapshot/recoverDailySnapshot/verifyDailySnapshotBytes und neuer unabhängiger Zielinventur. Diese noch nicht ausgeführten Providerprüfungen bleiben offen.

## Weiteres Vorgehen
Die maschinenlesbare Preflight-Akte weist fehlende physische Redis-/Blob-IDs, Rollen und Kosten ausdrücklich als null oder false aus. B1–B7 bleiben offen. Vor B4 ist ein physisch separater privater Blob-Store erforderlich; [Vercel berechnet zusätzliche Stores nutzungsabhängig, nicht pro Store](https://vercel.com/changelog/unlimited-vercel-blob-stores-on-every-plan). Keine Erstellung ohne bestätigten Rahmen. Korrigierter Cloud-Recovery-Handler bleibt gesperrt: unabhängiger DUMP-Decoder ist zwingend. Für B4 bevorzugt lokaler Betreiber-Rechner mit getrenntem Redis-Verifier und echten isolierten Providern, vollständigen unabhängigen Inventuren und verschlüsselter Sicherungsdatei. B5 Kostenabschluss, B6 Rechte, B7 Altwriter-Freeze bleiben echte Gates. Keine neue Deployments oder Tarifwechsel veranlasst.
