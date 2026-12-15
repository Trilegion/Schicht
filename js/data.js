// Bambu Lab Presets — Stand: Dezember 2026
// Quellen:
//  - Leistung: Bambu Lab Wiki (wiki.bambulab.com/en/general/power-consumption) bzw. offizielle Tech-Specs
//  - Filamentpreise: MSRP/UVP aus dem offiziellen EU-Store (eu.store.bambulab.com), pro 1-kg-Rolle
//  - Druckerpreise: offizieller EU-Store (aktuelle Store-Preise/UVP)
// Werte mit "est": true sind Schätzungen (editierbar in der App).

const PRINTERS = [
  {
    id: 'a1-mini',
    name: 'A1 mini',
    series: 'A-Serie',
    price: 219,
    powerPla: 80,
    power: { PLA: 80, PETG: 75, ABS: null, PC: null },
    powerMax: 150,
    lifetimeHours: 4000, lifetimeEst: true,
    hotendPrice: 9.99,
    nozzleType: 'stainless',
    note: ''
  },
  {
    id: 'a1',
    name: 'A1',
    series: 'A-Serie',
    price: 299,
    powerPla: 95,
    power: { PLA: 95, PETG: 95, ABS: 200, PC: 150 },
    powerMax: 1300,
    lifetimeHours: 4000, lifetimeEst: true,
    hotendPrice: 9.99,
    nozzleType: 'stainless',
    note: ''
  },
  {
    id: 'a2l',
    name: 'A2L',
    series: 'A-Serie',
    price: 469,
    powerPla: 95,
    power: { PLA: 95, PETG: 95, ABS: null, PC: null },
    powerMax: 1000,
    lifetimeHours: 4000, lifetimeEst: true,
    hotendPrice: 9.99,
    nozzleType: 'stainless',
    note: 'Leistung PLA wie A1 geschätzt; Max. Power 1000 W laut Specs.'
  },
  {
    id: 'p1p',
    name: 'P1P',
    series: 'P-Serie',
    price: 399,
    powerPla: 110,
    power: { PLA: 110, PETG: 110, ABS: 170, PC: 160 },
    powerMax: 1000,
    lifetimeHours: 5000, lifetimeEst: true,
    hotendPrice: 17.99,
    nozzleType: 'stainless',
    note: ''
  },
  {
    id: 'p1s',
    name: 'P1S',
    series: 'P-Serie',
    price: 399,
    powerPla: 105,
    power: { PLA: 105, PETG: 105, ABS: 140, PC: 135 },
    powerMax: 1000,
    lifetimeHours: 5000, lifetimeEst: true,
    hotendPrice: 17.99,
    nozzleType: 'hardened',
    note: ''
  },
  {
    id: 'p2s',
    name: 'P2S',
    series: 'P-Serie',
    price: 519,
    powerPla: 200,
    power: { PLA: 200, PETG: 200, ABS: null, PC: null },
    powerMax: 1200,
    lifetimeHours: 5000, lifetimeEst: true,
    hotendPrice: 17.99,
    nozzleType: 'hardened',
    note: 'Steady-State Power (PLA) laut Wiki.'
  },
  {
    id: 'x1c',
    name: 'X1 Carbon',
    series: 'X-Serie',
    price: 1099,
    powerPla: 105,
    power: { PLA: 105, PETG: 105, ABS: 150, PC: 135 },
    powerMax: 1300,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 34.99,
    nozzleType: 'hardened',
    note: ''
  },
  {
    id: 'x1e',
    name: 'X1E',
    series: 'X-Serie',
    price: 1799,
    powerPla: 185,
    power: { PLA: 185, PETG: 185, ABS: 260, PC: 230 },
    powerMax: 1500,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 34.99,
    nozzleType: 'hardened',
    note: ''
  },
  {
    id: 'x2d',
    name: 'X2D',
    series: 'X-Serie',
    price: 789,
    powerPla: 250,
    power: { PLA: 250, PETG: 250, ABS: null, PC: 550 },
    powerMax: 1300,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 34.99,
    nozzleType: 'hardened',
    note: 'Steady-State Power (PLA) laut Wiki.'
  },
  {
    id: 'h2s',
    name: 'H2S',
    series: 'H-Serie',
    price: 1199,
    powerPla: 200,
    power: { PLA: 200, PETG: 180, ABS: null, PC: 330 },
    powerMax: 1800,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 44.99,
    nozzleType: 'hardened',
    note: ''
  },
  {
    id: 'h2d',
    name: 'H2D',
    series: 'H-Serie',
    price: 1549,
    powerPla: 197,
    power: { PLA: 197, PETG: 150, ABS: null, PC: 395 },
    powerMax: 2200,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 44.99,
    nozzleType: 'hardened',
    note: ''
  },
  {
    id: 'h2d-pro',
    name: 'H2D Pro',
    series: 'H-Serie',
    price: 1999, priceEst: true,
    powerPla: 150,
    power: { PLA: 150, PETG: 150, ABS: null, PC: null },
    powerMax: 2200,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 44.99,
    nozzleType: 'hardened',
    note: 'Average Power 150 W laut offizieller Tech-Specs; UVP geschätzt.'
  },
  {
    id: 'h2c',
    name: 'H2C',
    series: 'H-Serie',
    price: 2199,
    powerPla: 200,
    power: { PLA: 200, PETG: 193, ABS: null, PC: 294 },
    powerMax: 1800,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 44.99,
    nozzleType: 'hardened',
    note: ''
  },
  {
    id: 'p3c',
    name: 'P3C',
    series: 'C-Serie',
    price: 1149,
    powerPla: 52,
    power: { PLA: 52, PETG: 52, ABS: null, PC: null },
    powerMax: 65,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 44.99,
    nozzleType: 'hardened',
    note: 'Steady-State 52 W / Max 65 W laut offiziellen Specs.'
  },
  {
    id: 'h3c',
    name: 'H3C',
    series: 'C-Serie',
    price: 2499,
    powerPla: 200, powerEst: true,
    power: { PLA: 200, PETG: 200, ABS: null, PC: null },
    powerMax: 1000, powerMaxEst: true,
    lifetimeHours: 6000, lifetimeEst: true,
    hotendPrice: 44.99,
    nozzleType: 'hardened',
    note: 'Leistung geschätzt (H2-Plattform); noch keine Wiki-Werte.'
  },
  {
    id: 'custom',
    name: 'Eigener Drucker',
    series: 'Benutzerdefiniert',
    price: 500, priceEst: true,
    powerPla: 100, powerEst: true,
    power: { PLA: 100, PETG: 100, ABS: 140, PC: 140 },
    powerMax: 1000, powerMaxEst: true,
    lifetimeHours: 5000, lifetimeEst: true,
    hotendPrice: 14.99,
    nozzleType: 'hardened',
    note: 'Alle Werte frei editierbar.'
  }
];

// Filament-Materialklassen für Leistung/Verschleiß
const MATERIAL_CLASSES = {
  PLA:      { label: 'PLA',            abrasive: false, density: 1.24 },
  PETG:     { label: 'PETG',           abrasive: false, density: 1.27 },
  ABS:      { label: 'ABS',            abrasive: false, density: 1.04 },
  ASA:      { label: 'ASA',            abrasive: false, density: 1.07 },
  PC:       { label: 'PC',             abrasive: false, density: 1.20 },
  TPU:      { label: 'TPU',            abrasive: false, density: 1.21 },
  PA:       { label: 'Nylon (PA)',     abrasive: false, density: 1.17 },
  PVA:      { label: 'PVA / Support',  abrasive: false, density: 1.23 },
  'CF/GLAS':{ label: 'CF/GF-gefüllt',  abrasive: true,  density: 1.22 }
};

// Filament-Presets — UVP (Streichpreis) aus dem offiziellen EU-Store, Stand Dez 2026.
// msrp = Preis pro kg (gerechnet aus Spulen-UVP ÷ Spulengewicht), refill = Refill-UVP pro kg (falls vorhanden).
// 0,5-kg-Spools (Support-Materialien, PVA) ergeben damit einen höheren Preis pro kg.
const FILAMENTS = [
  // PLA
  { id: 'pla-basic',   name: 'PLA Basic',       msrp: 19.99, refill: 16.99, cls: 'PLA' },
  { id: 'pla-matte',   name: 'PLA Matte',       msrp: 19.99, refill: 16.99, cls: 'PLA' },
  { id: 'pla-silk',    name: 'PLA Silk+',       msrp: 19.99, refill: 16.99, cls: 'PLA' },
  { id: 'pla-pure',    name: 'PLA Pure',        msrp: 21.99, refill: 18.99, cls: 'PLA' },
  { id: 'pla-translucent', name: 'PLA Translucent', msrp: 19.99, cls: 'PLA' },
  { id: 'pla-palette', name: 'PLA Palette',     msrp: 19.99, cls: 'PLA' },
  { id: 'pla-tough',   name: 'PLA Tough+',      msrp: 26.99, refill: 23.99, cls: 'PLA' },
  { id: 'pla-wood',    name: 'PLA Wood',        msrp: 27.99, cls: 'PLA' },
  { id: 'pla-marble',  name: 'PLA Marble',      msrp: 27.99, cls: 'PLA' },
  { id: 'pla-sparkle', name: 'PLA Sparkle',     msrp: 27.99, cls: 'PLA' },
  { id: 'pla-metal',   name: 'PLA Metal',       msrp: 27.99, cls: 'PLA' },
  { id: 'pla-glow',    name: 'PLA Glow',        msrp: 27.99, cls: 'PLA', abrasive: true },
  { id: 'pla-galaxy',  name: 'PLA Galaxy',      msrp: 27.99, cls: 'PLA' },
  { id: 'pla-aero',    name: 'PLA Aero',        msrp: 47.99, cls: 'PLA' },
  // PETG
  { id: 'petg-basic',  name: 'PETG Basic',      msrp: 18.99, refill: 15.99, cls: 'PETG' },
  { id: 'petg-matte',  name: 'PETG Matte',      msrp: 18.99, refill: 15.99, cls: 'PETG' },
  { id: 'petg-translucent', name: 'PETG Translucent', msrp: 19.99, refill: 16.99, cls: 'PETG' },
  { id: 'petg-cf',     name: 'PETG-CF',         msrp: 35.99, refill: 32.99, cls: 'CF/GLAS' },
  // ABS / ASA
  { id: 'abs',         name: 'ABS',             msrp: 19.99, refill: 16.99, cls: 'ABS' },
  { id: 'asa',         name: 'ASA',             msrp: 24.99, cls: 'ASA' },
  { id: 'abs-gf',      name: 'ABS-GF',          msrp: 31.99, cls: 'CF/GLAS' },
  { id: 'asa-cf',      name: 'ASA-CF',          msrp: 38.99, cls: 'CF/GLAS' },
  { id: 'asa-aero',    name: 'ASA Aero',        msrp: 51.99, cls: 'ASA' },
  // TPU
  { id: 'tpu-95a-hf',  name: 'TPU 95A HF',      msrp: 34.99, cls: 'TPU' },
  { id: 'tpu-ams',     name: 'TPU for AMS',     msrp: 35.99, cls: 'TPU' },
  { id: 'tpu-85a',     name: 'TPU 85A / 90A',   msrp: 43.99, cls: 'TPU' },
  { id: 'tpu-75a',     name: 'TPU 75A (2,85 mm)', msrp: 51.99, cls: 'TPU' },
  // Engineering
  { id: 'pc',          name: 'PC',              msrp: 42.99, cls: 'PC' },
  { id: 'pa6-cf',      name: 'PA6-CF',          msrp: 44.99, cls: 'CF/GLAS' },
  { id: 'pet-cf',      name: 'PET-CF',          msrp: 48.99, cls: 'CF/GLAS' },
  { id: 'paht-cf',     name: 'PAHT-CF',         msrp: 53.99, cls: 'CF/GLAS' },
  { id: 'pc-fr',       name: 'PC FR',           msrp: 56.99, cls: 'PC' },
  { id: 'pa6-gf',      name: 'PA6-GF',          msrp: 62.99, cls: 'CF/GLAS' },
  { id: 'pps-cf',      name: 'PPS-CF',          msrp: 133.99, cls: 'CF/GLAS' },
  { id: 'ppa-cf',      name: 'PPA-CF',          msrp: 155.99, cls: 'CF/GLAS' },
  // Support (0,5-kg-Spools → Preis pro kg verdoppelt sich)
  { id: 'support-abs', name: 'Support for ABS', msrp: 33.98, spoolPrice: 16.99, spoolWeightKg: 0.5, cls: 'PVA' },
  { id: 'support-pla-new', name: 'Support for PLA (New)', msrp: 51.98, spoolPrice: 25.99, spoolWeightKg: 0.5, cls: 'PVA' },
  { id: 'support-pla-petg', name: 'Support for PLA/PETG', msrp: 73.98, spoolPrice: 36.99, spoolWeightKg: 0.5, cls: 'PVA' },
  { id: 'support-pa',  name: 'Support for PA/PET', msrp: 83.98, spoolPrice: 41.99, spoolWeightKg: 0.5, cls: 'PVA' },
  { id: 'pva',         name: 'PVA',             msrp: 83.98, spoolPrice: 41.99, spoolWeightKg: 0.5, cls: 'PVA' },
  // Eigene Eingabe
  { id: 'custom-fil',  name: 'Eigenes Filament', msrp: 20.00, cls: 'PLA' }
];

// Düsen-Lebensdauer in Druckstunden (Community/Wiki-Richtwerte, editierbar)
const NOZZLE_LIFE = {
  hardened: { smooth: 1000, abrasive: 400 },
  stainless: { smooth: 500, abrasive: 150 }
};

// Noch keine Wiki-Werte → Materialfaktoren als Fallback
const POWER_FALLBACK_FACTOR = { PETG: 1.0, ABS: 1.4, PC: 1.3 };
