// Kalkulationslogik — reine Funktionen, kein DOM
// Alle Beträge in EUR, Zeiten in Stunden.

function getPrinterPower(printer, filament) {
  const perMaterial = printer.power && printer.power[filament.cls];
  if (perMaterial) return perMaterial;
  const factor = POWER_FALLBACK_FACTOR[filament.cls] || 1.0;
  return Math.round(printer.powerPla * factor);
}

function isAbrasive(filament) {
  return MATERIAL_CLASSES[filament.cls].abrasive || filament.abrasive === true;
}

function getWearPerHour(printer, filament) {
  const amortization = printer.price / printer.lifetimeHours;
  const life = NOZZLE_LIFE[printer.nozzleType][isAbrasive(filament) ? 'abrasive' : 'smooth'];
  const hotend = printer.hotendPrice / life;
  return { amortization, hotend, nozzleLifeHours: life, total: amortization + hotend };
}

// enabled: an/aus-Schalter pro Kostenblock
function calculate(input) {
  const { printer, filament, power, enabled } = input;
  const count = Math.max(1, input.count);

  const hoursPerUnit = input.hours + input.minutes / 60;
  const totalHours = hoursPerUnit * count;

  const watts = input.powerOverride != null && input.powerOverride > 0
    ? input.powerOverride
    : getPrinterPower(printer, filament);
  const kwh = (watts / 1000) * totalHours;
  const energyCost = kwh * power.pricePerKwh;

  const pricePerKg = filament.pricePerKg != null ? filament.pricePerKg : filament.msrp;
  const materialBase = (input.weight / 1000) * pricePerKg;
  const scrapFactor = 1 + input.scrapPercent / 100;
  const materialCost = materialBase * scrapFactor * count;

  const laborHours = input.setupMinutes / 60 + (input.postMinutes / 60) * count;
  const laborCost = laborHours * power.wagePerHour;

  const packagingCost = input.packagingFixed + input.packagingPerUnit * count;

  const wearAuto = getWearPerHour(printer, filament);
  const wearPerHour = input.wearOverride != null && input.wearOverride >= 0
    ? input.wearOverride
    : wearAuto.total;
  const wearCost = wearPerHour * totalHours;

  const costs = {
    energyCost: enabled.energy ? energyCost : 0,
    materialCost: enabled.material ? materialCost : 0,
    laborCost: enabled.labor ? laborCost : 0,
    packagingCost: enabled.packaging ? packagingCost : 0,
    wearCost: enabled.wear ? wearCost : 0
  };
  const directCost = Object.values(costs).reduce((a, b) => a + b, 0);

  const marginAmount = directCost * input.marginPercent / 100;
  const total = directCost + marginAmount;

  return {
    watts,
    hoursPerUnit,
    totalHours,
    kwh,
    ...costs,
    costsDisabled: {
      energyCost: !enabled.energy,
      materialCost: !enabled.material,
      laborCost: !enabled.labor,
      packagingCost: !enabled.packaging,
      wearCost: !enabled.wear
    },
    materialBase,
    scrapCost: materialBase * (scrapFactor - 1) * count,
    laborHours,
    packagingCostFull: packagingCost,
    wearCostFull: wearCost,
    wearPerHour,
    wearAuto,
    directCost,
    marginPercent: input.marginPercent,
    marginAmount,
    total,
    perUnit: total / count
  };
}

const DEFAULTS = {
  count: 1,
  weight: 0,
  hours: 0,
  minutes: 0,
  scrapPercent: 0,
  powerPricePerKwh: 0.36,
  setupMinutes: 10,
  postMinutes: 5,
  wagePerHour: 10,
  packagingFixed: 0.50,
  packagingPerUnit: 0.30,
  marginPercent: 5
};
