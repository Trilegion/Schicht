// Kalkulationslogik — reine Funktionen, kein DOM
// Alle Beträge in EUR, Zeiten in Stunden.

function getPrinterPower(printer, filament) {
  const perMaterial = printer.power && printer.power[filament.cls];
  if (perMaterial) return perMaterial;
  const factor = POWER_FALLBACK_FACTOR[filament.cls] || 1.0;
  return Math.round(printer.powerPla * factor);
}

function getWearPerHour(printer, filament) {
  const amortization = printer.price / printer.lifetimeHours;
  const isAbrasive = MATERIAL_CLASSES[filament.cls].abrasive || filament.abrasive === true;
  const life = NOZZLE_LIFE[printer.nozzleType][isAbrasive ? 'abrasive' : 'smooth'];
  const hotend = printer.hotendPrice / life;
  return {
    amortization,
    hotend,
    nozzleLifeHours: life,
    total: amortization + hotend
  };
}

function calculate(input) {
  const { printer, filament, power } = input;
  const count = Math.max(1, input.count);

  const hoursPerUnit = input.hours + input.minutes / 60;
  const totalHours = hoursPerUnit * count;

  // Strom
  const watts = input.powerOverride != null && input.powerOverride > 0
    ? input.powerOverride
    : getPrinterPower(printer, filament);
  const kwh = (watts / 1000) * totalHours;
  const energyCost = kwh * power.pricePerKwh;

  // Material inkl. Verschnitt
  const pricePerKg = filament.pricePerKg != null ? filament.pricePerKg : filament.msrp;
  const materialBase = (input.weight / 1000) * pricePerKg;
  const scrapFactor = 1 + input.scrapPercent / 100;
  const materialCost = materialBase * scrapFactor * count;

  // Arbeitszeit: Einrichtung einmalig, Nacharbeit pro Stück
  const laborHours = input.setupMinutes / 60 + (input.postMinutes / 60) * count;
  const laborCost = laborHours * power.wagePerHour;

  // Verpackung: Grundkosten einmalig, Material pro Stück
  const packagingCost = input.packagingFixed + input.packagingPerUnit * count;

  // Verschleiß (Amortisation + Hotend), editierbar
  const wearAuto = getWearPerHour(printer, filament);
  const wearPerHour = input.wearOverride != null && input.wearOverride >= 0
    ? input.wearOverride
    : wearAuto.total;
  const wearCost = wearPerHour * totalHours;

  const directCost = energyCost + materialCost + laborCost + packagingCost + wearCost;

  // Aufschlag/Rabatt
  const marginAmount = directCost * input.marginPercent / 100;
  const total = directCost + marginAmount;
  const vatAmount = total * input.vatPercent / 100;
  const gross = total + vatAmount;

  return {
    watts,
    hoursPerUnit,
    totalHours,
    kwh,
    energyCost,
    materialCost,
    materialBase,
    scrapCost: materialBase * (scrapFactor - 1) * count,
    laborCost,
    laborHours,
    packagingCost,
    wearCost,
    wearPerHour,
    wearAuto,
    directCost,
    marginPercent: input.marginPercent,
    marginAmount,
    total,
    vatPercent: input.vatPercent,
    vatAmount,
    gross,
    perUnit: total / count
  };
}

const DEFAULTS = {
  count: 1,
  weight: 50,
  hours: 3,
  minutes: 30,
  scrapPercent: 5,
  powerPricePerKwh: 0.63,
  setupMinutes: 10,
  postMinutes: 5,
  wagePerHour: 25,
  packagingFixed: 0.50,
  packagingPerUnit: 0.30,
  marginPercent: 0,
  vatPercent: 0
};
