# Schicht — 3D-Druck Kostenkalkulator

Kostenkalkulator für 3D-Drucke mit Bambu-Lab-Presets. Reine statische Web-App (HTML/CSS/JS, keine Abhängigkeiten, kein Build). Live: https://trilegion.github.io/Schicht/

## Features

- **Kostenblöcke mit Schaltern**: Strom, Material, Arbeitszeit (Vor-/Nacharbeit), Verpackung und Verschleiß lassen sich einzeln ein- und ausschalten
- **Drucker**: 16 Presets (A1 mini bis H3C) mit Leistungsaufnahme je Material (PLA/PETG/ABS/PC) und Verschleiß-Preset in €/h (Abschreibung + Hotend-Verschleiß, abhängig von Düsentyp und Material-Abrasivität)
- **Filament**: 41 Presets mit UVP pro kg (EU-Store, Stand Dez 2026), Fehldruck-Anteil einstellbar
- **Aufstellung**: einzelne Kostenpunkte, Zwischensumme, Marge (Default 5 %), Gesamtkosten
- **Dark & Light Mode** (persistiert, folgt initial der Systemeinstellung)
- Design: Anthropic × Vercel × Apple — warmes Light-Theme, präzises Dark-Theme, Serifen-Anzeige für Summen, Mono-Zahlen, Apple-Toggles und -Blur-Topbar

## Starten

`index.html` im Browser öffnen — mehr ist nicht nötig. Deploy auf GitHub Pages läuft automatisch bei jedem Push (`.github/workflows/deploy-pages.yml`).
