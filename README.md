# Schicht — 3D-Druck Kostenkalkulator

Kostenkalkulator für 3D-Drucke mit Bambu-Lab-Presets. Reine statische Web-App (HTML/CSS/JS, keine Abhängigkeiten, kein Build).

## Features

- **Strom**: Standard 0,63 €/kWh; Leistungsaufnahme pro Drucker + Material aus dem offiziellen Bambu-Lab-Wiki
- **Material**: 41 Filament-Presets mit UVP (Streichpreis) aus dem offiziellen EU-Store, inkl. Refill-Preise und 0,5-kg-Spools (Support/PVA) — umgerechnet auf €/kg — plus Verschnitt/Fehldruck
- **Arbeitszeit**: Einrichtung (einmalig) + Nacharbeit (pro Stück) mit Stundensatz
- **Verpackung**: fix + pro Stück
- **Verschleiß**: automatisch je Drucker = Abschreibung (Anschaffung / Lebensdauer) + Hotend-Verschleiß (Düsenpreis / Düsen-Lebensdauer, abhängig von Düsentyp und Material-Abrasivität); editierbar
- Aufschlag/Rabatt, MwSt-Anzeige, Stückzahl, Detailwerte (€/Druckstunde, kWh, Düsen-Lebensdauer)

## Datenstand (Dezember 2026)

| Datengruppe | Quelle |
|---|---|
| Leistungswerte (PLA/PETG/ABS/PC je Modell) | Bambu Lab Wiki — Power Consumption / offizielle Tech-Specs |
| Filament-MSRPs | eu.store.bambulab.com (MSRP-Angabe der Produktseiten) |
| Druckerpreise | Offizieller EU-Store (aktuelle/UVP-Preise) |

Als „geschätzt“ markierte Werte: A2L-PLA-Leistung (wie A1), H3C-Leistung (H2-Plattform, noch keine Wiki-Werte), TPU 95A HF UVP, Lebensdauer-Stunden und Düsen-Intervalle (Community-Richtwerte). Alle Werte sind in der App editierbar.

## Starten

`index.html` im Browser öffnen — mehr ist nicht nötig.
