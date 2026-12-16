// Kalkulationslogik — reine Funktionen, kein DOM
// Beträge in EUR, Zeiten in Minuten/Hours gemischt (Eingabe Min., Kalkulation h).

function getPrinterPower(printer, filament) {
  const perMaterial = printer.power && printer.power[filament.cls];
  if (perMaterial) return perMaterial;
  const factor = POWER_FALLBACK_FACTOR[filament.cls] || 1.0;
  return Math.round(printer.powerPla * factor);
}

function isAbrasive(filament) {
  return MATERIAL_CLASSES[filament.cls].abrasive || filament.abrasive === true;
}

// Verschleiß-Preset je Drucker: Abschreibung + Hotend-Verschleiß
function getWearPerHour(printer, filament) {
  const amortization = printer.price / printer.lifetimeHours;
  const life = NOZZLE_LIFE[printer.nozzleType][isAbrasive(filament) ? 'abrasive' : 'smooth'];
  const hotend = printer.hotendPrice / life;
  return { amortization, hotend, nozzleLifeHours: life, total: amortization + hotend };
}

function autoDiscount(quantity) {
  if (quantity >= 50) return 20;
  if (quantity >= 25) return 15;
  if (quantity >= 10) return 10;
  if (quantity >= 5) return 5;
  return 0;
}

// enabled: Einrechnen-Schalter (Verschleiß ist immer aktiv)
function calculate(input) {
  const { printer, filament, enabled } = input;
  const quantity = Math.max(1, input.quantity);

  const hoursPerUnit = input.hours + input.minutes / 60;
  const totalHours = hoursPerUnit * quantity;

  // Material
  const pricePerKg = filament.pricePerKg != null ? filament.pricePerKg : filament.msrp;
  const materialCost = (input.weight / 1000) * pricePerKg * quantity;

  // Support-Material: Anteil des Modellgewichts, eigener Preis je kg
  const supportPricePerKg = input.supportPricePerKg || 0;
  const supportCost = (input.weight * (input.supportPercent || 0) / 100 / 1000) * supportPricePerKg * quantity;

  // Strom
  const watts = input.wattsOverride != null && input.wattsOverride > 0 ? input.wattsOverride : getPrinterPower(printer, filament);
  const kwh = (watts / 1000) * totalHours;
  const energyCost = kwh * input.pricePerKwh;

  // Verschleiß (immer eingerechnet)
  const wearAuto = getWearPerHour(printer, filament);
  const wearPerHour = input.wearOverride != null && input.wearOverride >= 0 ? input.wearOverride : wearAuto.total;
  const wearCost = wearPerHour * totalHours;

  // Arbeit: Design + Slicing einmal pro Auftrag, Nacharbeit + Verpacken je Stück
  const laborHours = (input.designMin + input.sliceMin) / 60 + ((input.postMin + input.packMin) / 60) * quantity;
  const laborCost = laborHours * input.wagePerHour;

  // Verpackungsmaterial: einmal pro Auftrag
  const packagingCost = input.packagingMaterial;

  // Fehlquote: Risiko-Puffer auf materialabhängige Kosten (Material, Support, Strom, Verschleiß)
  const failureFactor = Math.min(100, Math.max(0, input.failurePercent || 0)) / 100;
  const riskCost = (materialCost + supportCost + energyCost + wearCost) * failureFactor;

  const costs = {
    materialCost: enabled.material ? materialCost : 0,
    supportCost: enabled.material ? supportCost : 0,
    energyCost: enabled.energy ? energyCost : 0,
    wearCost,
    laborCost: enabled.labor ? laborCost : 0,
    packagingCost: enabled.packaging ? packagingCost : 0,
    riskCost
  };
  const totalCosts = costs.materialCost + costs.supportCost + costs.energyCost + costs.wearCost
    + costs.laborCost + costs.packagingCost + costs.riskCost;

  // Preis: Marge vor Rabatt, dann Mengenrabatt — oder Festpreis
  const discountPercent = Math.min(100, Math.max(0, input.discountPercent));
  let price;
  if (input.mode === 'fixed') {
    price = (input.fixedPrice || 0) * quantity;
  } else {
    price = totalCosts * (1 + input.marginPercent / 100) * (1 - discountPercent / 100);
  }
  const priceBeforeDiscount = input.mode === 'fixed'
    ? price
    : totalCosts * (1 + input.marginPercent / 100);

  const profit = price - totalCosts;
  const marginAfter = price > 0 ? (profit / price) * 100 : 0;
  const markup = totalCosts > 0 ? (profit / totalCosts) * 100 : null;

  return {
    watts,
    hoursPerUnit,
    totalHours,
    kwh,
    costs,
    totalCosts,
    price,
    priceBeforeDiscount,
    profit,
    marginAfter,
    markup,
    laborHours,
    wearPerHour,
    wearAuto,
    quantity,
    discountPercent
  };
}

const DEFAULTS = {
  quantity: 1,
  weight: 0,
  hours: 0,
  minutes: 0,
  supportPercent: 0,
  supportPricePerKg: 0,
  failurePercent: 0,
  pricePerKwh: 0.36,
  designMin: 0,
  sliceMin: 0,
  postMin: 0,
  packMin: 0,
  wagePerHour: 10,
  packagingMaterial: 0,
  discountPercent: 0,
  marginPercent: 5
};
