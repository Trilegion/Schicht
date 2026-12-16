# Schicht — 3D-Druck Kostenkalkulator

Kostenkalkulator für 3D-Drucke. Reine statische Web-App (HTML/CSS/JS, keine Abhängigkeiten, kein Build, keine Server, keine Datenerfassung — alle Berechnungen laufen lokal im Browser). Live: https://trilegion.github.io/Schicht/

## Features

- **Kostenblöcke mit Schaltern**: Strom, Material, Arbeitszeit (Vor-/Nacharbeit), Verpackung und Verschleiß lassen sich einzeln ein- und ausschalten
- **Drucker-Presets**: 16 Geräte mit Leistungsaufnahme je Materialklasse (PLA/PETG/ABS/PC) und Verschleiß-Preset in €/h (Abschreibung + Hotend-Verschleiß, abhängig von Düsentyp und Material-Abrasivität) — alle Werte frei anpassbar
- **Filament-Presets**: 41 Materialien mit Richtpreis pro kg, zusätzlich eigene Preise möglich
- **Auftrag**: Menge mit automatischem Mengenrabatt (Stufen: 5/10/25/50 Stück), manuell überschreibbar
- **Preisbildung**: Marge oder Festpreis (Zieh-Schieber), Gewinn- und Aufschlag-Anzeige
- **Angebot als Bild**: Vorschaufenster mit Teil, Kunde und optionaler Kostenaufteilung, Export als PNG mit Logo
- **Dark & Light Mode** (persistiert, folgt initial der Systemeinstellung)
- **Installierbar als PWA**: über die Browserfunktion „Installieren“ bzw. „Zum Startbildschirm“ als App nutzbar, startet auch offline (Service Worker)
- **Eingaben bleiben erhalten**: Werte, Drucker, Filament, Schalter und Preismodus werden lokal gespeichert und beim nächsten Öffnen automatisch wiederhergestellt

## Starten

`index.html` im Browser öffnen — mehr ist nicht nötig. Deploy auf GitHub Pages läuft automatisch bei jedem Push (`.github/workflows/deploy-pages.yml`).

## Datenschutz & Sicherheit

- Kein Backend, keine Cookies, keine Analysedienste, keine externen Requests
- Eingaben verlassen das Gerät nicht; lokal gespeichert werden nur Theme und Eingaben (localStorage)
- Keine Kontoerstellung, keine Anmeldung, keine versteckten Netzwerkaufrufe

## Nutzung

Die Software ist ausschließlich für private, nicht-kommerzielle Zwecke bestimmt. Alle Preis- und Gerätewerte sind Beispielwerte ohne Gewähr — vor geschäftlicher Verwendung bitte selbst prüfen und anpassen. Es besteht keine Verbindung zu Herstellern von 3D-Druckern oder Filamenten; alle genannten Bezeichnungen dienen allein der Beschreibung von Beispiel-Presets.

Siehe [LICENSE](LICENSE).
