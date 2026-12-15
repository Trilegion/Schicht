// UI-Verdrahtung
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = { ...DEFAULTS };

  // ---------- Formatierung ----------
  function fmtEur(v) {
    return v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  }
  function fmtNum(v, digits = 2) {
    return v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  // ---------- Theme ----------
  const themeToggle = $('theme-toggle');
  themeToggle.addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('schicht-theme', next); } catch (e) {}
  });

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
  fillSelect(printerSel, PRINTERS, (p) => p.id, (p) => p.name);

  const classSel = $('material-class-select');
  fillSelect(classSel, Object.entries(MATERIAL_CLASSES), ([k]) => k, ([k, v]) => v.label);

  // ---------- Filament-Combobox mit Suche ----------
  const filBox = $('fil-combobox');
  const filSearch = $('filament-search');
  const filList = $('filament-list');
  let filActiveIndex = -1;
  let filFiltered = [];

  function renderFilList() {
    const query = filSearch.value.trim().toLowerCase();
    filFiltered = FILAMENTS.filter((f) => !query || f.name.toLowerCase().includes(query));
    filList.innerHTML = '';
    filActiveIndex = -1;
    if (!filFiltered.length) {
      const empty = document.createElement('div');
      empty.className = 'combobox-empty';
      empty.textContent = 'Kein Filament gefunden';
      filList.appendChild(empty);
      return;
    }
    filFiltered.forEach((f) => {
      const item = document.createElement('div');
      item.className = 'combobox-item';
      item.setAttribute('role', 'option');
      if (f.id === currentFilament.id) item.classList.add('selected');
      item.innerHTML = `<span>${f.name}</span><b>${fmtEur(f.msrp)}/kg</b>`;
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        selectFilament(f);
      });
      filList.appendChild(item);
    });
  }

  function openFilList() {
    renderFilList();
    filList.classList.add('open');
    filBox.classList.add('open');
  }

  function closeFilList() {
    filList.classList.remove('open');
    filBox.classList.remove('open');
  }

  function selectFilament(f) {
    currentFilament = f;
    filSearch.value = f.name;
    closeFilList();
    applyFilamentPreset();
  }

  filSearch.addEventListener('focus', () => {
    if (document.activeElement === filSearch && !filSearch.value) filSearch.select();
    openFilList();
  });
  filSearch.addEventListener('input', openFilList);
  filSearch.addEventListener('blur', () => setTimeout(closeFilList, 120));
  filSearch.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!filList.classList.contains('open')) openFilList();
      const items = [...filList.querySelectorAll('.combobox-item')];
      if (!items.length) return;
      filActiveIndex = e.key === 'ArrowDown'
        ? Math.min(filActiveIndex + 1, items.length - 1)
        : Math.max(filActiveIndex - 1, 0);
      items.forEach((el, i) => el.classList.toggle('active', i === filActiveIndex));
      items[filActiveIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filActiveIndex >= 0 ? filFiltered[filActiveIndex] : filFiltered[0];
      if (target) selectFilament(target);
    } else if (e.key === 'Escape') {
      closeFilList();
      filSearch.value = currentFilament.name;
      filSearch.blur();
    }
  });
  document.addEventListener('click', (e) => {
    if (!filBox.contains(e.target)) closeFilList();
  });

  // ---------- Input-Binding ----------
  const inputs = {
    watts: $('watts'),
    wear: $('wear'),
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
    margin: $('margin')
  };

  const toggles = {
    energy: $('tg-energy'),
    material: $('tg-material'),
    labor: $('tg-labor'),
    packaging: $('tg-packaging'),
    wear: $('tg-wear')
  };

  function setInput(el, value, digits = 2) {
    el.value = Number(value.toFixed(digits)).toLocaleString('de-DE', { maximumFractionDigits: digits });
  }

  function num(el, fallback) {
    const v = parseFloat(String(el.value).replace(',', '.'));
    return Number.isFinite(v) ? v : fallback;
  }

  function readInputs() {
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
  }

  // ---------- Preset-Anwendung ----------
  let currentPrinter = PRINTERS[0];
  let currentFilament = FILAMENTS[0];
  let powerTouched = false;
  let wearTouched = false;

  function applyPrinterPreset() {
    const p = currentPrinter;
    if (!powerTouched) {
      const perMaterial = p.power[classSel.value];
      setInput(inputs.watts, perMaterial || Math.round(p.powerPla * (POWER_FALLBACK_FACTOR[classSel.value] || 1)), 0);
    }
    if (!wearTouched) {
      setInput(inputs.wear, getWearPerHour(p, currentFilament).total, 3);
    }
    recalc();
  }

  function applyFilamentPreset() {
    setInput(inputs.filPrice, currentFilament.msrp);
    classSel.value = currentFilament.cls;
    applyPrinterPreset();
  }

  // ---------- Kalkulation & Anzeige ----------
  const BREAKDOWN = [
    { key: 'energyCost',    label: 'Strom',      color: '#4a9d6e' },
    { key: 'materialCost',  label: 'Material',   color: '#4a7fc9' },
    { key: 'laborCost',     label: 'Arbeitszeit', color: '#9a6fd0' },
    { key: 'packagingCost', label: 'Verpackung', color: '#d0a03f' },
    { key: 'wearCost',      label: 'Verschleiß', color: '#c96442' }
  ];

  function recalc() {
    readInputs();

    const r = calculate({
      printer: currentPrinter,
      filament: { ...currentFilament, pricePerKg: num(inputs.filPrice, currentFilament.msrp) },
      power: { pricePerKwh: state.powerPricePerKwh, wagePerHour: state.wagePerHour },
      enabled: {
        energy: toggles.energy.checked,
        material: toggles.material.checked,
        labor: toggles.labor.checked,
        packaging: toggles.packaging.checked,
        wear: toggles.wear.checked
      },
      weight: state.weight,
      hours: state.hours,
      minutes: state.minutes,
      count: state.count,
      scrapPercent: state.scrapPercent,
      powerOverride: num(inputs.watts, 0),
      wearOverride: num(inputs.wear, 0),
      setupMinutes: state.setupMinutes,
      postMinutes: state.postMinutes,
      packagingFixed: state.packagingFixed,
      packagingPerUnit: state.packagingPerUnit,
      marginPercent: state.marginPercent
    });

    $('out-hours').textContent = r.totalHours > 0 ? `${fmtNum(r.totalHours)} h Druck` : '';

    const rows = $('breakdown-rows');
    rows.innerHTML = '';
    BREAKDOWN.forEach(({ key, label, color }) => {
      if (r.costsDisabled[key]) return;
      const val = r[key];
      const pct = r.directCost > 0 ? (val / r.directCost) * 100 : 0;
      const detail = {
        energyCost: `${fmtNum(r.kwh)} kWh · ${r.watts} W`,
        materialCost: `${fmtNum(state.weight * state.count)} g${state.scrapPercent > 0 ? ` + ${state.scrapPercent} % Fehldruck` : ''}`,
        laborCost: `${fmtNum(r.laborHours, 1)} h · ${fmtEur(state.wagePerHour)}/h`,
        packagingCost: `${state.count} ×`,
        wearCost: `${fmtNum(r.wearPerHour, 3)} €/h`
      }[key] || '';
      const div = document.createElement('div');
      div.className = 'row';
      div.innerHTML = `<span><i class="dot" style="background:${color}"></i>${label} <small>${detail}</small></span><b>${fmtEur(val)} <small>${fmtNum(pct, 0)} %</small></b>`;
      rows.appendChild(div);
    });

    if (!rows.children.length) {
      const div = document.createElement('div');
      div.className = 'row';
      div.innerHTML = '<span><small>Alle Kostenblöcke sind ausgeschaltet</small></span>';
      rows.appendChild(div);
    }

    $('out-direct').textContent = fmtEur(r.directCost);
    $('out-margin').textContent = fmtEur(r.marginAmount);
    $('out-total').textContent = fmtEur(r.total);
    $('out-per-unit').textContent = state.count > 1
      ? `${fmtEur(r.perUnit)} pro Stück · ${state.count} Stück`
      : (r.totalHours > 0 ? `${fmtEur(r.total / Math.max(r.totalHours, 0.001))} pro Druckstunde` : '');
  }

  // ---------- Events ----------
  printerSel.addEventListener('change', () => {
    currentPrinter = PRINTERS.find((p) => p.id === printerSel.value) || PRINTERS[0];
    powerTouched = false;
    wearTouched = false;
    applyPrinterPreset();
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
  Object.values(toggles).forEach((el) => el.addEventListener('change', recalc));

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
  filSearch.value = currentFilament.name;
  applyFilamentPreset();
})();
