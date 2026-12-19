# Begleiterregeln 2026.12.19.1

## Änderungen seit 8. Dezember

[Blizzards Hotfixes](https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-december-18-2026) belegen je 25 % mehr Grundgesundheit und Gesundheitsskalierung, die Fernkampf-Trefferchance als Quelle sowie 25 % mehr Heilung. Jeder Eintrag wird separat geprüft. Weder 2 noch 2,5 Leben je Ausdauer oder ein pauschaler Gesamtfaktor werden berechnet. Die angegebene Schadenskorrektur von −20 % beschreibt die Veröffentlichung vom 8. Dezember. [EV-0280](https://github.com/wowsims/forever/blob/e31b0837704c45134c9a05293784f5e20f3f99b2/docs/evidence/EV-0280-pet-scaling-auto-attack-damage.md) nennt anschließend −17 % ohne entsprechende Messreihe. Daher keine DPS-Prognose.

Der Übergang von November bzw. Anfang Dezember verlangt sämtliche fünf normalisierten Meldungen mit exakter Häufigkeit (drei davon zusätzlich bei Hexenmeistern). Nach Entfernen nur dieser Ergänzungen und ggf. der geprüften ersten Dezemberänderungen muss der gespeicherte Vergleichswert wiederhergestellt sein. Der Ausdauerhinweis der ersten Woche kommt je nach Ausgabe einmal oder zweimal vor. Unbekannte oder gemischte Änderungen bleiben gesperrt.

## Quellen und Grenzen

- [Build 71542](https://foreverdb.net/changelog/1.60.1.71542) ist ab dem 19. Dezember die Untergrenze für den tatsächlichen DB2-Abruf bei einem älteren 1.60.1-Index. Die ursprüngliche Buildbeobachtung bleibt separat erhalten. [SkillLineAbility](https://github.com/wowdev/WoWDBDefs/blob/master/definitions/SkillLineAbility.dbd) benennt die zwei Felder jetzt CharacterPoints. Alle Spaltenpositionen, Rangkosten, IDs und Effekte müssen weiter übereinstimmen.
- Die nicht mehr passende Guide-Seite wird durch den [versionierten Modellvergleich](https://github.com/wowsims/forever/blob/e31b0837704c45134c9a05293784f5e20f3f99b2/sim/hunter/pets.go) ersetzt. Die Koeffizienten für Rüstung, AP und Krit bleiben Rechenmodelle. Die alte Gesundheitsaussage ist keine Berechnungsgrundlage mehr. Allgemeine Kreaturenwerte für Stufe 1–10 sind keine Messreihe für gezähmte Tiere.
- Bei 404 des ursprünglichen Forums ist ein Zitat ausschließlich mit übereinstimmendem zuvor geprüftem Blizzard-Fingerabdruck zulässig. Die tatsächlich genutzte URL wird angezeigt.
- EV-0072 stützt die Grundregeneration. Für die Fokusobergrenze fehlt eine direkte aktuelle Messung. Die Anzeige unterdrückt die widersprüchlichen Werte 100 und 150.
- Keine Änderung an Spielerdaten, Zugangskontrollen, Talentplaner oder Zeitplänen. Nach Veröffentlichung den regulären Aktualisierungslauf und den gespeicherten Stand über /api/characters kontrollieren.
