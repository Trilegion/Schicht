// UI-Verdrahtung
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = { ...DEFAULTS };

  // ---------- Presets befüllen ----------
  function fillSelect(sel, items, valueFn, labelFn) {
    sel.innerHTML = '';
    items.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = valueFn(item);
      opt.textContent = labelFn(item);
      sel.appendChild(opt);
    });
  }

  const printerSel = $('printer-select');
  fillSelect(
    printerSel,
    PRINTERS,
    (p) => p.id,
    (p) => `${p.name} — ${fmtEur(p.price)}${p.powerEst ? ' (W geschätzt)' : ''}`
  );

  const classes = Object.entries(MATERIAL_CLASSES);
  const classSel = $('material-class-select');
  fillSelect(classSel, classes, ([k]) => k, ([k, v]) => v.label);

  const filSel = $('filament-select');
  fillSelect(
    filSel,
    FILAMENTS,
    (f) => f.id,
    (f) => {
      let label = `${f.name} — ${fmtEur(f.msrp)}/kg`;
      if (f.spoolWeightKg && f.spoolPrice != null) {
        label += ` (${String(f.spoolWeightKg).replace('.', ',')} kg Spule: ${fmtEur(f.spoolPrice)})`;
      } else if (f.refill != null) {
        label += ` (Refill ${fmtEur(f.refill)}/kg)`;
      }
      return label;
    }
  );

  // ---------- Formatierung ----------
  function fmtEur(v) {
    return v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  }
  function fmtNum(v, digits = 2) {
    return v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  // ---------- Input-Binding ----------
  const inputs = {
    watts: $('watts'),
    printerPrice: $('printer-price'),
    filPrice: $('fil-price'),
    weight: $('weight'),
    scrap: $('scrap'),
    hours: $('hours'),
    minutes: $('minutes'),
    count: $('count'),
    kwhPrice: $('kwh-price'),
    setupMin: $('setup-min'),
    postMin: $('post-min'),
    wage: $('wage'),
    packFixed: $('pack-fixed'),
    packUnit: $('pack-unit'),
    wear: $('wear'),
    margin: $('margin'),
    vat: $('vat')
  };

  function setInput(el, value, digits = 2) {
    el.value = Number(value.toFixed(digits)).toLocaleString('de-DE', { maximumFractionDigits: digits });
  }

  function readInputs() {
    const num = (el, fallback) => {
      const v = parseFloat(String(el.value).replace(',', '.'));
      return Number.isFinite(v) ? v : fallback;
    };
    state.weight = num(inputs.weight, state.weight);
    state.hours = num(inputs.hours, state.hours);
    state.minutes = num(inputs.minutes, state.minutes);
    state.count = Math.max(1, Math.round(num(inputs.count, state.count)));
    state.scrapPercent = num(inputs.scrap, state.scrapPercent);
    state.powerPricePerKwh = num(inputs.kwhPrice, state.powerPricePerKwh);
    state.setupMinutes = num(inputs.setupMin, state.setupMinutes);
    state.postMinutes = num(inputs.postMin, state.postMinutes);
    state.wagePerHour = num(inputs.wage, state.wagePerHour);
    state.packagingFixed = num(inputs.packFixed, state.packagingFixed);
    state.packagingPerUnit = num(inputs.packUnit, state.packagingPerUnit);
    state.marginPercent = num(inputs.margin, state.marginPercent);
    state.vatPercent = num(inputs.vat, state.vatPercent);
  }

  // ---------- Preset-Anwendung ----------
  let currentPrinter = PRINTERS[0];
  let currentFilament = FILAMENTS[0];
  let powerTouched = false;
  let wearTouched = false;

  function applyPrinterPreset() {
    const p = currentPrinter;
    if (!powerTouched) {
      const cls = classSel.value;
      const perMaterial = p.power[cls];
      const watts = perMaterial || Math.round(p.powerPla * (POWER_FALLBACK_FACTOR[cls] || 1));
      setInput(inputs.watts, watts, 0);
      $('power-est-tag').classList.toggle('hidden', !perMaterial && !p.powerEst);
    }
    setInput(inputs.printerPrice, p.price, 0);
    $('power-max').textContent = `${p.powerMax} W${p.powerMaxEst ? ' (geschätzt)' : ''}`;
    $('printer-note').textContent = p.note || '';
    recalc();
  }

  function applyFilamentPreset() {
    const f = currentFilament;
    setInput(inputs.filPrice, f.msrp);
    $('fil-est-tag').classList.toggle('hidden', !f.msrpEst);
    classSel.value = f.cls;
    applyPrinterPreset();
  }

  function autoWear() {
    const w = getWearPerHour(currentPrinter, currentFilament);
    if (!wearTouched) setInput(inputs.wear, w.total, 3);
    $('wear-detail').textContent =
      `Abschreibung: ${fmtEur(currentPrinter.price)} ÷ ${currentPrinter.lifetimeHours} h` +
      `${currentPrinter.lifetimeEst ? ' (geschätzt)' : ''} + Hotend ${fmtEur(currentPrinter.hotendPrice)} ÷ ${w.nozzleLifeHours} h` +
      ` (${currentPrinter.nozzleType === 'hardened' ? 'gehärtete' : 'Edelstahl'}düse, ` +
      `${MATERIAL_CLASSES[currentFilament.cls].abrasive ? 'abrasiv' : 'nicht abrasiv'})`;
  }

  // ---------- Kalkulation & Anzeige ----------
  const BREAKDOWN = [
    { key: 'energyCost',    label: 'Strom',              color: '#00c853' },
    { key: 'materialCost',  label: 'Material',           color: '#3b82f6' },
    { key: 'laborCost',     label: 'Arbeitszeit',        color: '#a855f7' },
    { key: 'packagingCost', label: 'Verpackung',         color: '#f59e0b' },
    { key: 'wearCost',      label: 'Verschleiß',         color: '#ef4444' }
  ];

  function recalc() {
    readInputs();
    autoWear();

    const input = {
      printer: currentPrinter,
      filament: { ...currentFilament, pricePerKg: parseFloat(String(inputs.filPrice.value).replace(',', '.')) || currentFilament.msrp },
      power: {
        pricePerKwh: state.powerPricePerKwh,
        wagePerHour: state.wagePerHour
      },
      weight: state.weight,
      hours: state.hours,
      minutes: state.minutes,
      count: state.count,
      scrapPercent: state.scrapPercent,
      powerOverride: parseFloat(String(inputs.watts.value).replace(',', '.')),
      setupMinutes: state.setupMinutes,
      postMinutes: state.postMinutes,
      packagingFixed: state.packagingFixed,
      packagingPerUnit: state.packagingPerUnit,
      wearOverride: parseFloat(String(inputs.wear.value).replace(',', '.')),
      marginPercent: state.marginPercent,
      vatPercent: state.vatPercent
    };

    const r = calculate(input);

    $('out-total').textContent = fmtEur(r.total);
    $('out-per-unit').textContent = state.count > 1
      ? `${fmtEur(r.perUnit)} pro Stück · ${state.count} Stück`
      : `${fmtNum(r.hoursPerUnit)} h Druckzeit`;
    $('out-hours').textContent = `${fmtNum(r.totalHours)} h Druck`;

    const rows = $('breakdown-rows');
    rows.innerHTML = '';
    BREAKDOWN.forEach(({ key, label, color }) => {
      const val = r[key];
      const pct = r.directCost > 0 ? (val / r.directCost) * 100 : 0;
      const div = document.createElement('div');
      div.className = 'row';
      const detail = {
        energyCost: `${fmtNum(r.kwh)} kWh · ${input.watts} W`,
        materialCost: `${fmtNum(state.weight * state.count)} g${state.scrapPercent > 0 ? ` + ${state.scrapPercent} % Verschnitt` : ''}`,
        laborCost: `${fmtNum(r.laborHours, 1)} h · ${fmtEur(state.wagePerHour)}/h`,
        packagingCost: state.packagingPerUnit > 0 ? `${fmtEur(state.packagingFixed)} + ${fmtEur(state.packagingPerUnit)}/Stück` : 'fix',
        wearCost: `${fmtNum(r.wearPerHour, 3)} €/h`
      }[key] || '';
      div.innerHTML = `<span><i class="dot" style="background:${color}"></i>${label} <small>${detail}</small></span><b>${fmtEur(val)} <small>${fmtNum(pct, 0)} %</small></b>`;
      rows.appendChild(div);
    });

    $('out-direct').textContent = fmtEur(r.directCost);
    $('out-margin-label').textContent = state.marginPercent >= 0 ? 'Aufschlag' : 'Rabatt';
    $('out-margin').textContent = fmtEur(r.marginAmount);
    $('out-vat-label').textContent = `MwSt (${fmtNum(state.vatPercent, 0)} %)`;
    $('out-vat').textContent = fmtEur(r.vatAmount);
    $('out-gross').textContent = fmtEur(r.gross);

    const detail = $('detail-rows');
    detail.innerHTML = '';
    [
      ['Leistungsaufnahme', `${input.watts} W (Max ${currentPrinter.powerMax} W)`],
      ['Energieverbrauch', `${fmtNum(r.kwh)} kWh`],
      ['Materialkosten Basis', fmtEur(r.materialBase * state.count)],
      ['Verschnittkosten', fmtEur(r.scrapCost)],
      ['Düsen-Nominalleben', `${r.wearAuto.nozzleLifeHours} h`],
      ['Abschreibung', `${fmtNum(r.wearAuto.amortization, 3)} €/h`],
      ['Hotend-Verschleiß', `${fmtNum(r.wearAuto.hotend, 3)} €/h`],
      ['Kosten pro Druckstunde', `${fmtEur(r.directCost / Math.max(r.totalHours, 0.001))}/h`]
    ].forEach(([label, value]) => {
      const div = document.createElement('div');
      div.className = 'row';
      div.innerHTML = `<span>${label}</span><b>${value}</b>`;
      detail.appendChild(div);
    });
  }

  // ---------- Events ----------
  printerSel.addEventListener('change', () => {
    currentPrinter = PRINTERS.find((p) => p.id === printerSel.value) || PRINTERS[0];
    powerTouched = false;
    wearTouched = false;
    applyPrinterPreset();
  });
  filSel.addEventListener('change', () => {
    currentFilament = FILAMENTS.find((f) => f.id === filSel.value) || FILAMENTS[0];
    applyFilamentPreset();
  });
  classSel.addEventListener('change', () => {
    powerTouched = false;
    wearTouched = false;
    applyPrinterPreset();
  });
  inputs.watts.addEventListener('input', () => { powerTouched = true; recalc(); });
  inputs.wear.addEventListener('input', () => { wearTouched = true; recalc(); });
  Object.values(inputs).forEach((el) => {
    if (el !== inputs.watts && el !== inputs.wear) el.addEventListener('input', recalc);
  });

  // ---------- Init ----------
  setInput(inputs.weight, DEFAULTS.weight, 0);
  setInput(inputs.hours, DEFAULTS.hours, 1);
  setInput(inputs.minutes, DEFAULTS.minutes, 0);
  setInput(inputs.count, DEFAULTS.count, 0);
  setInput(inputs.scrap, DEFAULTS.scrapPercent, 0);
  setInput(inputs.kwhPrice, DEFAULTS.powerPricePerKwh);
  setInput(inputs.setupMin, DEFAULTS.setupMinutes, 0);
  setInput(inputs.postMin, DEFAULTS.postMinutes, 0);
  setInput(inputs.wage, DEFAULTS.wagePerHour, 0);
  setInput(inputs.packFixed, DEFAULTS.packagingFixed);
  setInput(inputs.packUnit, DEFAULTS.packagingPerUnit);
  setInput(inputs.margin, DEFAULTS.marginPercent, 0);
  setInput(inputs.vat, DEFAULTS.vatPercent, 0);
  applyFilamentPreset();
})();
