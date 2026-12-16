# Schicht — 3D-Druck Kostenkalkulator

Kostenkalkulator für 3D-Drucke. Reine statische Web-App (HTML/CSS/JS, keine Abhängigkeiten, kein Build, keine Server, keine Datenerfassung — alle Berechnungen laufen lokal im Browser). Live: https://trilegion.github.io/Schicht/

## Features

- **Projekte speichern/laden**: benannte Kalkulationen lokal im Browser (localStorage), wieder aufrufbar
- **Kostenblöcke mit Schaltern**: Strom, Material, Arbeitszeit (Vor-/Nacharbeit), Verpackung und Verschleiß lassen sich einzeln ein- und ausschalten
- **Support-Material & Fehlquote**: Support-Anteil (vom Modellgewicht) mit eigenem Preis je kg, plus einstellbarer Risiko-Puffer für Fehldrucke
- **Slicer-Import**: Gcode oder geslichte 3MF lokal einlesen — Druckzeit und Filamentgewicht werden übernommen (PrusaSlicer, Bambu Studio/Orca, Cura), alles bleibt auf dem Gerät
- **Drucker-Presets**: 16 Geräte mit Leistungsaufnahme je Materialklasse (PLA/PETG/ABS/PC) und Verschleiß-Preset in €/h (Abschreibung + Hotend-Verschleiß, abhängig von Düsentyp und Material-Abrasivität) — alle Werte frei anpassbar
- **Filament-Presets**: 41 Materialien mit Richtpreis pro kg, zusätzlich eigene Preise möglich
- **Auftrag**: Menge mit automatischem Mengenrabatt (Stufen: 5/10/25/50 Stück), manuell überschreibbar
- **Preisbildung**: Marge oder Festpreis (Zieh-Schieber), Gewinn- und Aufschlag-Anzeige
- **Angebot als Bild oder PDF**: Vorschaufenster mit Teil, Kunde und optionaler Kostenaufteilung, Export als PNG mit Logo oder als PDF
- **Dark & Light Mode** (persistiert, folgt initial der Systemeinstellung)

## Starten

`index.html` im Browser öffnen — mehr ist nicht nötig. Deploy auf GitHub Pages läuft automatisch bei jedem Push (`.github/workflows/deploy-pages.yml`).

## Datenschutz & Sicherheit

- Kein Backend, keine Cookies, keine Analysedienste, keine externen Requests
- Eingaben verlassen das Gerät nicht; der einzige lokale Speicher ist die Theme-Auswahl (localStorage)
- Keine Kontoerstellung, keine Anmeldung, keine versteckten Netzwerkaufrufe

## Nutzung

Die Software ist ausschließlich für private, nicht-kommerzielle Zwecke bestimmt. Alle Preis- und Gerätewerte sind Beispielwerte ohne Gewähr — vor geschäftlicher Verwendung bitte selbst prüfen und anpassen. Es besteht keine Verbindung zu Herstellern von 3D-Druckern oder Filamenten; alle genannten Bezeichnungen dienen allein der Beschreibung von Beispiel-Presets.

Siehe [LICENSE](LICENSE).
