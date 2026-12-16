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

// Mengenrabatt-Automatik: Stufen 5/10/15/20 % bei Marge ab 25 % (20 % Rabatt auf
// Faktor 1,25 = Break-even). Darunter wird die Stufe proportional zum sicheren
// Maximum gestaffelt, damit größere Mengen stets einen größeren Rabatt geben,
// ohne unter die Kosten zu rutschen. maxDiscount = sicherer Maximalrabatt in %.
function autoDiscount(quantity, maxDiscount = Infinity) {
  const step = quantity >= 50 ? 20 : quantity >= 25 ? 15 : quantity >= 10 ? 10 : quantity >= 5 ? 5 : 0;
  if (!step) return 0;
  const scaled = maxDiscount === Infinity ? step : maxDiscount * (step / 20);
  const discount = Math.min(step, scaled);
  return Math.floor(discount * 10) / 10;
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

  // Arbeit: Design einmal pro Auftrag, Slicen & Nacharbeit (inkl. Verpacken) je Stück
  const laborHours = input.designMin / 60 + ((input.workMin || 0) / 60) * quantity;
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

  // Preis: Marge vor Rabatt, dann Mengenrabatt — oder Festpreis.
  // Der Rabatt wird so begrenzt, dass der Preis nie unter die Gesamtkosten fällt.
  const discountPercent = Math.min(100, Math.max(0, input.discountPercent));
  let price;
  let discountEffective = discountPercent;
  if (input.mode === 'fixed') {
    price = Math.max(0, (input.fixedPrice || 0)) * quantity;
  } else {
    const base = totalCosts * (1 + input.marginPercent / 100);
    if (totalCosts > 0) {
      const maxDiscount = (1 - totalCosts / base) * 100;
      discountEffective = Math.min(discountPercent, Math.max(0, maxDiscount));
    }
    price = base * (1 - discountEffective / 100);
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
  designMin: 0,
  workMin: 0,
  wagePerHour: 10,
  packagingMaterial: 0,
  discountPercent: 0,
  marginPercent: 5
};
