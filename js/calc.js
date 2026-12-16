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

// Mengenrabatt-Automatik: Stufen 5/10/15/20 % bei Marge ab 25 %. Das Budget
// (maxDiscount = Marge minus Mindestmarge, in % vom Druckpreis) wird proportional
// auf die Stufen verteilt, damit größere Mengen stets einen größeren Rabatt geben.
// scaleCap begrenzt den Vorschlag zusätzlich auf den finanzierten Anteil des
// Mengenvorteils (fixe Kosten, die sich verteilen).
function autoDiscount(quantity, maxDiscount = Infinity, scaleCap = Infinity) {
  const step = quantity >= 50 ? 20 : quantity >= 25 ? 15 : quantity >= 10 ? 10 : quantity >= 5 ? 5 : 0;
  if (!step) return 0;
  if (maxDiscount === Infinity) return step;
  let discount = Math.min(step, maxDiscount * (step / 20));
  if (scaleCap !== Infinity) discount = Math.min(discount, scaleCap);
  return Math.floor(discount * 10) / 10;
}

// Preisrundung: '0.05' = nächste 5-Cent-Stufe, '0.09' = nächster Preis mit
// 9-Cent-Endung (Charm-Preis). Rundet nie unter die Gesamtkosten.
function applyRounding(price, mode, totalCosts) {
  if (!mode || !(price > 0)) return price;
  let rounded;
  if (mode === '0.05') {
    rounded = Math.round(price / 0.05) * 0.05;
    if (rounded < price && rounded < totalCosts) rounded += 0.05;
  } else if (mode === '0.09') {
    rounded = Math.ceil(price * 10 - 0.001) / 10 - 0.01;
    if (rounded < price - 1e-9) rounded += 0.1;
  } else {
    return price;
  }
  return Math.round(rounded * 100) / 100;
}

// enabled: Einrechnen-Schalter (Verschleiß ist immer aktiv)
function calculate(input) {
  const { printer, filament, enabled } = input;
  const quantity = Math.max(1, input.quantity);
  // Sammeldruck: Gewicht & Druckzeit gelten für die gesamte Menge (eine Platte
  // bzw. ein Auftrag), werden also nicht mit der Menge multipliziert.
  const plateMode = input.plateMode === true;

  const hoursPerUnit = input.hours + input.minutes / 60;
  const totalHours = plateMode ? hoursPerUnit : hoursPerUnit * quantity;

  // Material
  const pricePerKg = filament.pricePerKg != null ? filament.pricePerKg : filament.msrp;
  const materialCost = plateMode
    ? (input.weight / 1000) * pricePerKg
    : (input.weight / 1000) * pricePerKg * quantity;

  // Support-Material: Anteil in % vom Modellgewicht, eigener Preis pro kg
  const supportCost = plateMode
    ? (input.weight * (input.supportPercent || 0) / 100 / 1000) * (input.supportPricePerKg || 0)
    : (input.weight * (input.supportPercent || 0) / 100 / 1000) * (input.supportPricePerKg || 0) * quantity;

  // Strom
  const watts = input.wattsOverride != null && input.wattsOverride > 0 ? input.wattsOverride : getPrinterPower(printer, filament);
  const kwh = (watts / 1000) * totalHours;
  const energyCost = kwh * input.pricePerKwh;

  // Verschleiß (immer eingerechnet)
  const wearAuto = getWearPerHour(printer, filament);
  const wearPerHour = input.wearOverride != null && input.wearOverride >= 0 ? input.wearOverride : wearAuto.total;
  const wearCost = wearPerHour * totalHours;

  // Arbeit: eine Gesamtzeit für den Auftrag (Design, Modellierung, Slicen,
  // Nacharbeit) — wird nicht mit der Menge multipliziert
  const laborHours = (input.workMin || 0) / 60;
  const laborCost = laborHours * input.wagePerHour;

  // Verpackungsmaterial: einmal pro Auftrag
  const packagingCost = input.packagingMaterial;

  const costs = {
    materialCost: enabled.material ? materialCost : 0,
    supportCost: enabled.material ? supportCost : 0,
    energyCost: enabled.energy ? energyCost : 0,
    wearCost,
    laborCost: enabled.labor ? laborCost : 0,
    packagingCost: enabled.packaging ? packagingCost : 0
  };
  // Fehlquote: Risiko-Puffer auf Material, Strom und Verschleiß (immer aktiv)
  const riskBase = costs.materialCost + costs.supportCost + costs.energyCost + costs.wearCost;
  costs.riskCost = riskBase * (input.failurePercent || 0) / 100;
  const totalCosts = costs.materialCost + costs.supportCost + costs.energyCost + costs.wearCost + costs.riskCost + costs.laborCost + costs.packagingCost;

  // Rabatt nur auf die Druckkosten (Material, Support, Strom, Verschleiß,
  // Fehlquote) — Arbeit und Verpackung bleiben immer voll berechnet
  const printCosts = costs.materialCost + costs.supportCost + costs.energyCost + costs.wearCost + costs.riskCost;
  const otherCosts = costs.laborCost + costs.packagingCost;

  // Preis: Marge vor Rabatt (nur auf Druckkosten), dann Mengenrabatt — oder Festpreis.
  // Der Rabatt wird so begrenzt, dass die Mindestmarge erhalten bleibt.
  const discountPercent = Math.min(100, Math.max(0, input.discountPercent));
  let price;
  let discountEffective = discountPercent;
  if (input.mode === 'fixed') {
    price = Math.max(0, (input.fixedPrice || 0)) * quantity;
  } else {
    const printBase = printCosts * (1 + input.marginPercent / 100);
    if (printCosts > 0) {
      const minMargin = Math.max(0, input.minMarginPercent || 0);
      const maxDiscount = (input.marginPercent - minMargin) / (100 + input.marginPercent) * 100;
      discountEffective = Math.min(discountPercent, Math.max(0, maxDiscount));
    }
    price = printBase * (1 - discountEffective / 100) + otherCosts;
  }
  price = applyRounding(price, input.priceRounding, totalCosts);
  const priceBeforeDiscount = input.mode === 'fixed'
    ? price
    : printCosts * (1 + input.marginPercent / 100) + otherCosts;

  const profit = price - totalCosts;
  const marginAfter = price > 0 ? (profit / price) * 100 : 0;
  const markup = totalCosts > 0 ? (profit / totalCosts) * 100 : null;

  return {
    watts,
    hoursPerUnit,
    totalHours,
    kwh,
    costs,
    printCosts,
    otherCosts,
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
    discountPercent,
    discountEffective,
    discountCapped: discountEffective < discountPercent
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
  plateMode: false,
  pricePerKwh: 0.36,
  workMin: 0,
  wagePerHour: 10,
  packagingMaterial: 0,
  discountPercent: 0,
  marginPercent: 5,
  minMarginPercent: 3,
  priceRounding: ''
};
