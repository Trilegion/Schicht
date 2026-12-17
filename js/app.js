// UI-Verdrahtung — Aufbau nach Referenz: nummerierte Karten + Angebots-Panel
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  function fmtEur(v) {
    return v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  }
  function fmtNum(v, digits = 2) {
    return v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  // ---------- Drucker-Select ----------
  const printerSel = $('printer-select');
  printerSel.innerHTML = '';
  PRINTERS.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name === 'Eigener Drucker' ? p.name : `Bambu Lab ${p.name}`;
    printerSel.appendChild(opt);
  });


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
  filSearch.addEventListener('focus', openFilList);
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

  // ---------- State & Felder ----------
  const state = { ...DEFAULTS, mode: 'margin' };

  const inputs = {
    part: $('part'),
    customer: $('customer'),
    count: $('count'),
    discount: $('discount'),
    minMargin: $('min-margin'),
    filPrice: $('fil-price'),
    weight: $('weight'),
    hours: $('hours'),
    minutes: $('minutes'),
    wear: $('wear'),
    supportPct: $('support-pct'),
    supportPrice: $('support-price'),
    failure: $('failure'),
    workMin: $('work-min'),
    wage: $('wage'),
    kwhPrice: $('kwh-price'),
    watts: $('watts'),
    packCost: $('pack-cost'),
    margin: $('margin'),
    marginSlider: $('margin-slider'),
    fixedPrice: $('fixed-price')
  };

  const toggles = {
    material: $('tg-material'),
    labor: $('tg-labor'),
    energy: $('tg-energy'),
    packaging: $('tg-packaging')
  };

  let currentPrinter = PRINTERS.find((p) => p.id === 'x2d') || PRINTERS[0];
  let currentFilament = FILAMENTS[0];
  let powerTouched = false;
  let wearTouched = false;
  let priceTouched = false;
  let discountTouched = false;
  let autoOverridden = null;

  function setInput(el, value, digits = 2) {
    // type=number akzeptiert nur Punkt-Dezimalwerte — Kommas würden still verworfen
    const v = Number(Number(value).toFixed(digits));
    el.value = Number.isFinite(v) ? String(v) : '';
  }
  function num(el, fallback) {
    const v = parseFloat(String(el.value).replace(',', '.'));
    return Number.isFinite(v) ? v : fallback;
  }

  function readInputs() {
    state.quantity = Math.max(1, Math.round(num(inputs.count, state.quantity)));
    state.weight = num(inputs.weight, state.weight);
    state.hours = num(inputs.hours, state.hours);
    state.minutes = num(inputs.minutes, state.minutes);
    state.supportPercent = num(inputs.supportPct, state.supportPercent);
    state.supportPricePerKg = num(inputs.supportPrice, state.supportPricePerKg);
    state.failurePercent = num(inputs.failure, state.failurePercent);
    state.workMin = num(inputs.workMin, state.workMin);
    state.wagePerHour = num(inputs.wage, state.wagePerHour);
    state.pricePerKwh = num(inputs.kwhPrice, state.pricePerKwh);
    state.packagingMaterial = num(inputs.packCost, state.packagingMaterial);
    state.discountPercent = num(inputs.discount, state.discountPercent);
    state.marginPercent = num(inputs.margin, state.marginPercent);
    state.minMarginPercent = num(inputs.minMargin, state.minMarginPercent);
    state.fixedPrice = num(inputs.fixedPrice, 0);
  }

  // ---------- Presets ----------
  function applyWearPreset() {
    if (wearTouched) return;
    const wearAuto = getWearPerHour(currentPrinter, currentFilament);
    setInput(inputs.wear, wearAuto.total);
  }

  function applyPrinterPreset() {
    if (!powerTouched) {
      const perMaterial = currentPrinter.power[currentFilament.cls];
      setInput(inputs.watts, perMaterial || Math.round(currentPrinter.powerPla * (POWER_FALLBACK_FACTOR[currentFilament.cls] || 1)), 0);
    }
    applyWearPreset();
    recalc();
  }

  function applyFilamentPreset() {
    if (!priceTouched) setInput(inputs.filPrice, currentFilament.msrp);
    wearTouched = false;
    applyPrinterPreset();
  }

  // ---------- Kalkulation & Anzeige ----------
  const SPLIT = [
    { key: 'materialCost', label: 'Filament', color: '#4a90f5' },
    { key: 'supportCost', label: 'Support-Material', color: '#9b6ef3' },
    { key: 'energyCost', label: 'Strom & Verschleiß', color: '#e0a422' },
    { key: 'riskCost', label: 'Fehlquote', color: '#f472b6' },
    { key: 'laborCost', label: 'Arbeit', color: '#34d399' },
    { key: 'packagingCost', label: 'Verpackungsmaterial', color: '#8a8a92' }
  ];

  // Skaleneffekt: fixe Kosten (Arbeit, Verpackung) verteilen sich auf mehr
  // Stücke. Der Vorschlag gibt höchstens die Hälfte dieses Vorteils als
  // Rabatt weiter — in % der Druckkosten-Grundlage.
  function scaleDiscountPct(input) {
    const q = input.quantity;
    if (q <= 1) return Infinity;
    const c1 = calculate({ ...input, quantity: 1, discountPercent: 0 });
    const cq = calculate({ ...input, discountPercent: 0 });
    const fixed = cq.otherCosts;
    const perUnit = cq.printCosts / cq.quantity;
    if (fixed <= 0 || perUnit <= 0) return Infinity;
    const m = Math.max(0, input.marginPercent) / 100;
    return 0.5 * fixed * (1 - 1 / q) / (perUnit * (1 + m)) * 100;
  }

  function recalc() {
    readInputs();

    const input = {
      printer: currentPrinter,
      filament: { ...currentFilament, pricePerKg: num(inputs.filPrice, currentFilament.msrp) },
      enabled: {
        material: toggles.material.checked,
        energy: toggles.energy.checked,
        labor: toggles.labor.checked,
        packaging: toggles.packaging.checked
      },
      quantity: state.quantity,
      plateMode: state.plateMode === true,
      weight: state.weight,
      hours: state.hours,
      minutes: state.minutes,
      supportPercent: state.supportPercent,
      supportPricePerKg: state.supportPricePerKg,
      failurePercent: state.failurePercent,
      workMin: state.workMin,
      wagePerHour: state.wagePerHour,
      pricePerKwh: state.pricePerKwh,
      packagingMaterial: state.packagingMaterial,
      wattsOverride: num(inputs.watts, 0),
      wearOverride: num(inputs.wear, -1) >= 0 ? num(inputs.wear, -1) : null,
      discountPercent: state.discountPercent,
      marginPercent: state.marginPercent,
      minMarginPercent: state.minMarginPercent,
      mode: state.mode,
      fixedPrice: state.fixedPrice
    };

    // Mengenrabatt-Automatik: aus bei Festpreis oder Sammeldruck
    let autoApplied = null;
    if (!discountTouched && state.mode !== 'fixed' && !input.plateMode) {
      const m = Math.max(0, state.marginPercent);
      const mm = Math.max(0, state.minMarginPercent);
      const maxRabatt = m - mm > 0 ? ((m - mm) / (100 + m)) * 100 : 0;
      let suggestion = 0;
      if (maxRabatt > 0) {
        const scalePct = scaleDiscountPct(input);
        suggestion = autoDiscount(input.quantity, maxRabatt, scalePct);
      }
      state.discountPercent = suggestion;
      setInput(inputs.discount, suggestion, 1);
      autoApplied = suggestion;
    }
    input.discountPercent = state.discountPercent;
    const r = calculate(input);

    // Karte-Fußzeilen
    $('out-material').textContent = toggles.material.checked ? fmtEur(r.costs.materialCost + r.costs.supportCost) : '—';
    $('out-labor').textContent = toggles.labor.checked ? fmtEur(r.costs.laborCost) : '—';
    $('out-energy').textContent = toggles.energy.checked ? fmtEur(r.costs.energyCost + r.costs.wearCost) : '—';
    $('out-packaging').textContent = toggles.packaging.checked ? fmtEur(r.costs.packagingCost) : '—';
    $('card-packaging').classList.toggle('card-off', !toggles.packaging.checked);

    // Drucker-Subline
    $('printer-subline').textContent = `${r.watts} W · ${fmtNum(r.wearPerHour, 2)} €/h Verschleiß`;

    // Strom-Hint
    $('energy-hint').textContent = r.totalHours > 0
      ? `ca. ${fmtNum(r.kwh, 2)} kWh gesamt · ${fmtNum(r.hoursPerUnit * 60, 0)} Min. Druckzeit je Stück`
      : 'Druckzeit eintragen für den Energieverbrauch.';

    // Arbeit-Pill
    $('labor-pill').textContent = `${fmtNum(state.workMin, 0)} Min.`;

    // UVP-Badge
    const isPresetPrice = Math.abs(num(inputs.filPrice, 0) - currentFilament.msrp) < 0.005;
    const badge = $('price-badge');
    badge.textContent = isPresetPrice ? 'UVP' : 'abweichend';
    badge.classList.toggle('badge-warm', true);

    // Angebots-Panel
    $('out-total').textContent = fmtEur(r.price);
    $('out-per-unit').textContent = `${r.quantity} ${r.quantity === 1 ? 'Stück' : 'Stücke'} · ${fmtEur(r.price / r.quantity)} / Stück`;
    $('out-costs').textContent = fmtEur(r.totalCosts);
    $('out-profit').textContent = fmtEur(Math.max(0, r.profit));
    $('out-profit').style.color = r.profit < 0 ? 'var(--neg)' : 'var(--pos)';
    $('out-margin-after').textContent = r.price > 0 ? `${fmtNum(r.marginAfter, 1)} %` : '—';
    $('out-markup').textContent = r.totalCosts > 0 ? `${fmtNum(r.markup, 1)} %` : '—';

    // Rabatt-Begrenzung: die Mindestmarge bleibt immer erhalten.
    // Hinweis nur bei manueller Eingabe über dem Limit — die Automatik schreibt
    // direkt den sicheren Wert ins Feld.
    const capHint = $('discount-cap');
    inputs.discount.disabled = state.mode === 'fixed';
    if (r.discountCapped && discountTouched && state.mode !== 'fixed') {
      capHint.textContent = `Rabatt auf ${fmtNum(r.discountEffective, 1)} % begrenzt — deine Mindestmarge von ${fmtNum(state.minMarginPercent, 0)} % bleibt erhalten.`;
      capHint.hidden = false;
    } else {
      capHint.hidden = true;
    }

    // Automatik-Hinweis: Automatik hat einen manuellen Rabatt ersetzt
    const autoHint = $('discount-auto');
    if (autoOverridden != null && autoApplied != null && parseFloat(String(autoOverridden).replace(',', '.')) !== autoApplied) {
      autoHint.textContent = `Die Automatik hat deinen Rabatt (${autoOverridden} %) für ${r.quantity} Stück auf ${fmtNum(autoApplied, 1)} % angepasst.`;
      autoHint.hidden = false;
    } else {
      autoHint.hidden = true;
    }

    // Festpreis-Warnung: Preis unter den Kosten
    const fixedWarn = $('fixed-warn');
    if (state.mode === 'fixed' && r.totalCosts > 0 && r.price < r.totalCosts - 0.005) {
      fixedWarn.textContent = `Festpreis liegt ${fmtEur(r.totalCosts - r.price)} unter den Kosten — damit machst du Verlust.`;
      fixedWarn.hidden = false;
    } else {
      fixedWarn.hidden = true;
    }

    saveState();

    // Kostenaufteilung — Strom und Verschleiß zusammen
    const grouped = { ...r.costs, energyCost: r.costs.energyCost + r.costs.wearCost };
    const bar = $('split-bar');
    bar.innerHTML = '';
    const rowsEl = $('split-rows');
    rowsEl.innerHTML = '';
    SPLIT.forEach(({ key, label, color }) => {
      const val = grouped[key];
      const share = r.totalCosts > 0 ? (val / r.totalCosts) * 100 : 0;
      if (share > 0.01) {
        const seg = document.createElement('i');
        seg.style.width = `${share}%`;
        seg.style.background = color;
        bar.appendChild(seg);
      }
      const row = document.createElement('div');
      row.className = `split-row${val === 0 ? ' muted' : ''}`;
      row.innerHTML = `<span><i class="dot" style="background:${color}"></i>${label}</span><b>${val > 0 ? fmtEur(val) : '0,00 €'}</b>`;
      rowsEl.appendChild(row);
    });
  }

  // ---------- Sammeldruck: Gewicht & Zeit gelten für die gesamte Menge ----------
  function setPlateMode(order) {
    state.plateMode = order;
    $('plate-toggle').querySelectorAll('.plate-opt').forEach((b) => {
      b.classList.toggle('active', (b.dataset.plate === 'order') === order);
    });
    $('plate-hint').hidden = !order;
    $('weight-label').textContent = order ? 'Gewicht (gesamt)' : 'Gewicht';
    $('hours-label').textContent = order ? 'Druckzeit gesamt' : 'Druckzeit';
  }

  $('plate-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('.plate-opt');
    if (!btn) return;
    setPlateMode(btn.dataset.plate === 'order');
    recalc();
  });

  // ---------- Persistenz: alle Eingaben lokal wiederherstellen ----------
  const STATE_KEY = 'schicht-state';

  function saveState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({
        part: inputs.part.value,
        customer: inputs.customer.value,
        count: inputs.count.value,
        discount: inputs.discount.value,
        discountTouched,
        filPrice: inputs.filPrice.value,
        priceTouched,
        weight: inputs.weight.value,
        hours: inputs.hours.value,
        minutes: inputs.minutes.value,
        wear: inputs.wear.value,
        wearTouched,
        supportPct: inputs.supportPct.value,
        supportPrice: inputs.supportPrice.value,
        failure: inputs.failure.value,
        watts: inputs.watts.value,
        powerTouched,
        workMin: inputs.workMin.value,
        wage: inputs.wage.value,
        kwhPrice: inputs.kwhPrice.value,
        packCost: inputs.packCost.value,
        margin: inputs.margin.value,
        marginSlider: inputs.marginSlider.value,
        fixedPrice: inputs.fixedPrice.value,
        toggles: {
          material: toggles.material.checked,
          labor: toggles.labor.checked,
          energy: toggles.energy.checked,
          packaging: toggles.packaging.checked
        },
        printer: currentPrinter.id,
        filament: currentFilament.id,
        mode: state.mode,
        plateMode: state.plateMode === true,
        minMargin: inputs.minMargin.value
      }));
    } catch (e) {}
  }

  function loadState() {
    try {
      const d = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      if (!d || typeof d !== 'object') return;
      if (d.part != null) inputs.part.value = d.part;
      if (d.customer != null) inputs.customer.value = d.customer;
      if (d.printer) {
        const p = PRINTERS.find((x) => x.id === d.printer);
        if (p) { currentPrinter = p; printerSel.value = p.id; }
      }
      if (d.filament) {
        const f = FILAMENTS.find((x) => x.id === d.filament);
        if (f) currentFilament = f;
      }
      if (d.mode === 'fixed' || d.mode === 'margin') state.mode = d.mode;
      if (typeof d.plateMode === 'boolean') setPlateMode(d.plateMode);
      opt(inputs.minMargin, d.minMargin, 0);
      const opt = (el, v, dg) => { if (v != null && v !== '') setInput(el, v, dg); };
      opt(inputs.count, d.count, 0);
      opt(inputs.discount, d.discount, 0);
      opt(inputs.filPrice, d.filPrice);
      opt(inputs.weight, d.weight, 0);
      opt(inputs.hours, d.hours, 1);
      opt(inputs.minutes, d.minutes, 0);
      opt(inputs.wear, d.wear);
      opt(inputs.supportPct, d.supportPct, 0);
      opt(inputs.supportPrice, d.supportPrice);
      opt(inputs.failure, d.failure, 0);
      opt(inputs.watts, d.watts, 0);
      if (d.workMin != null && d.workMin !== '') opt(inputs.workMin, (parseFloat(d.workMin) || 0) + (parseFloat(d.designMin) || 0), 0);
      else if (d.sliceMin != null || d.postMin != null || d.packMin != null || d.designMin != null) {
        opt(inputs.workMin, (parseFloat(d.sliceMin) || 0) + (parseFloat(d.postMin) || 0) + (parseFloat(d.packMin) || 0) + (parseFloat(d.designMin) || 0), 0);
      }
      opt(inputs.wage, d.wage, 0);
      opt(inputs.kwhPrice, d.kwhPrice);
      opt(inputs.packCost, d.packCost);
      opt(inputs.margin, d.margin, 0);
      if (d.marginSlider != null) inputs.marginSlider.value = d.marginSlider;
      opt(inputs.fixedPrice, d.fixedPrice);
      discountTouched = !!d.discountTouched;
      priceTouched = !!d.priceTouched;
      wearTouched = !!d.wearTouched;
      powerTouched = !!d.powerTouched;
      if (d.toggles) {
        Object.entries(toggles).forEach(([k, el]) => {
          if (typeof d.toggles[k] === 'boolean') el.checked = d.toggles[k];
        });
      }
    } catch (e) {}
  }

  // ---------- Marge / Festpreis: animierter Zieh-Schieber ----------
  const modeSwitch = $('mode-switch');
  const modeKnob = $('mode-knob');
  let dragStartX = null;
  let dragBase = 0;

  function knobTravel() {
    const kw = modeKnob.offsetWidth;
    if (!kw) return modeSwitch.clientWidth / 2;
    return Math.max(0, modeSwitch.clientWidth - 6 - kw);
  }

  function setMode(mode, animate = true) {
    state.mode = mode;
    modeSwitch.dataset.mode = mode;
    modeSwitch.classList.toggle('right', mode === 'fixed');
    modeSwitch.classList.toggle('dragging', !animate);
    $('margin-block').classList.toggle('hidden', mode !== 'margin');
    $('fixed-block').classList.toggle('hidden', mode !== 'fixed');
    recalc();
  }

  function modeFromPointer(x) {
    const rect = modeSwitch.getBoundingClientRect();
    return (x - rect.left) > rect.width / 2 ? 'fixed' : 'margin';
  }

  modeSwitch.addEventListener('pointerdown', (e) => {
    const travel = knobTravel();
    dragBase = state.mode === 'fixed' ? travel : 0;
    dragStartX = e.clientX;
    modeSwitch.classList.add('dragging');
    try { modeSwitch.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });

  modeSwitch.addEventListener('pointermove', (e) => {
    if (dragStartX === null) return;
    const t = Math.max(0, Math.min(knobTravel(), dragBase + (e.clientX - dragStartX)));
    modeKnob.style.transform = `translateX(${t}px)`;
  });

  function endDrag(e) {
    if (dragStartX === null) return;
    dragStartX = null;
    modeKnob.style.transform = '';
    modeSwitch.classList.remove('dragging');
    setMode(modeFromPointer(e.clientX));
  }
  modeSwitch.addEventListener('pointerup', endDrag);
  modeSwitch.addEventListener('pointercancel', () => {
    dragStartX = null;
    modeKnob.style.transform = '';
    modeSwitch.classList.remove('dragging');
    setMode(state.mode);
  });

  inputs.marginSlider.addEventListener('input', () => {
    inputs.margin.value = inputs.marginSlider.value;
    recalc();
  });
  inputs.margin.addEventListener('input', () => {
    inputs.marginSlider.value = Math.max(0, Math.min(100, num(inputs.margin, 0)));
    recalc();
  });

  // ---------- Export-Modal: Angebot als Bild ----------
  const modal = $('export-modal');
  const expLimits = { part: 40, customer: 30 };
  const expInputs = {
    part: $('exp-part'),
    customer: $('exp-customer'),
    split: $('exp-split')
  };

  function exportData() {
    readInputs();
    return {
      part: ((expInputs.part.value.trim() || inputs.part.value.trim() || '3D-Druck Teil')).slice(0, expLimits.part),
      customer: expInputs.customer.value.trim().slice(0, expLimits.customer),
      date: new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      quantity: state.quantity,
      showSplit: expInputs.split.checked,
      rows: [...document.querySelectorAll('#split-rows .split-row')].map((row) => ({
        label: row.querySelector('span').textContent.trim(),
        value: row.querySelector('b').textContent
      })),
      total: $('out-total').textContent
    };
  }

  function parseEur(s) {
    const v = parseFloat(String(s).replace(/[^0-9,-]/g, '').replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(v) ? v : 0;
  }

  function renderExpCard() {
    const d = exportData();
    const card = $('exp-card');
    const meta = [d.customer, d.date, `${d.quantity} ${d.quantity === 1 ? 'Stück' : 'Stücke'}`].filter(Boolean).join(' · ');
    card.innerHTML = `
      <div class="exp-part">${escapeHtml(d.part)}</div>
      <div class="exp-meta">${escapeHtml(meta)}</div>
      ${d.showSplit ? `
        <div class="exp-rows">
          ${d.rows.map((row) => `<div class="exp-row"><span>${escapeHtml(row.label)}</span><b>${escapeHtml(row.value)}</b></div>`).join('')}
        </div>` : ''}
      <div class="exp-total-label">Gesamtpreis</div>
      <div class="exp-total">${d.total}</div>
      <div class="exp-unit">${fmtEur(parseEur(d.total) / d.quantity)} / Stück</div>
      <svg class="exp-logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 30 9.5 16 17 2 9.5Z" fill="#3d7bfd"/><path d="M5 13.2 16 19l11-5.8 3 1.55L16 22 2 14.75Z" fill="#3d7bfd" opacity=".62"/><path d="M5 19.2 16 25l11-5.8 3 1.55L16 28 2 20.75Z" fill="#3d7bfd" opacity=".3"/></svg>
    `;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function openModal() {
    expInputs.part.value = inputs.part.value.slice(0, expLimits.part);
    expInputs.customer.value = inputs.customer.value.slice(0, expLimits.customer);
    renderExpCard();
    modal.hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  $('export-btn').addEventListener('click', openModal);
  $('export-close').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
  Object.values(expInputs).forEach((el) => el.addEventListener('input', renderExpCard));
  expInputs.split.addEventListener('change', renderExpCard);

  function fitFont(ctx, text, weight, startPx, minPx, maxWidth) {
    let size = startPx;
    while (size > minPx) {
      ctx.font = `${weight} ${size}px sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 1;
    }
    ctx.font = `${weight} ${size}px sans-serif`;
    return size;
  }

  function drawLogo(ctx, x, y, size) {
    const g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, '#5b93ff');
    g.addColorStop(1, '#2f6ae0');
    const s = size / 32;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(16, 2); ctx.lineTo(30, 9.5); ctx.lineTo(16, 17); ctx.lineTo(2, 9.5); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    ctx.moveTo(5, 13.2); ctx.lineTo(16, 19); ctx.lineTo(27, 13.2); ctx.lineTo(30, 14.75); ctx.lineTo(16, 22); ctx.lineTo(2, 14.75); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.moveTo(5, 19.2); ctx.lineTo(16, 25); ctx.lineTo(27, 19.2); ctx.lineTo(30, 20.75); ctx.lineTo(16, 28); ctx.lineTo(2, 20.75); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawExportCanvas() {
    const d = exportData();
    const showSplit = d.showSplit && d.rows.some((r) => r.value !== '0,00 €');
    const c = document.createElement('canvas');
    const ctx = c.getContext && c.getContext('2d');
    if (!ctx) return null;
    const W = 880;
    const pad = 56;
    const rowH = 30;
    const H = 250 + (showSplit ? 70 + d.rows.length * rowH : 0);
    c.width = W;
    c.height = H;

    ctx.fillStyle = '#f3f0e9';
    ctx.fillRect(0, 0, W, H);

    let y = 72;
    const partFont = fitFont(ctx, d.part, '700', 30, 20, W - pad * 2 - 48);
    ctx.fillStyle = '#1c1b19';
    ctx.fillText(d.part, pad, y);

    y += 28;
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#7a766d';
    const meta = [d.customer, d.date, `${d.quantity} ${d.quantity === 1 ? 'Stück' : 'Stücke'}`].filter(Boolean).join(' · ');
    ctx.fillText(meta, pad, y);

    y += 48;
    if (showSplit) {
      ctx.font = '600 12px sans-serif';
      ctx.fillStyle = '#1c1b19';
      ctx.fillText('KOSTENAUFTEILUNG', pad, y);
      ctx.font = '13px sans-serif';
      const costsText = $('out-costs').textContent;
      ctx.fillText(costsText, W - pad - ctx.measureText(costsText).width, y);
      y += 30;
      ctx.font = '14px sans-serif';
      d.rows.forEach((row) => {
        ctx.fillStyle = '#1c1b19';
        ctx.fillText(row.label, pad + 8, y);
        ctx.fillText(row.value, W - pad - ctx.measureText(row.value).width, y);
        y += rowH;
      });
      y += 16;
    }

    ctx.font = '600 12px sans-serif';
    ctx.fillStyle = '#7a766d';
    ctx.fillText('GESAMTPREIS', pad, y);
    y += 46;
    const totalFont = fitFont(ctx, d.total, '700', 48, 34, W - pad * 2 - 48);
    ctx.font = `700 ${totalFont}px sans-serif`;
    ctx.fillStyle = '#1c1b19';
    ctx.fillText(d.total, pad, y);
    y += 28;
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#7a766d';
    ctx.fillText(`${fmtEur(parseEur(d.total) / d.quantity)} / Stück`, pad, y);

    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#9a968c';
    ctx.fillText('Schicht · Kalkulation für 3D-Druck', pad, H - 32);

    ctx.font = '700 15px sans-serif';
    ctx.fillStyle = '#1c1b19';
    const wordmark = 'Schicht';
    const wordW = ctx.measureText(wordmark).width;
    drawLogo(ctx, W - pad - wordW - 40, H - 52, 30);
    ctx.fillText(wordmark, W - pad - wordW, H - 32);

    return c;
  }

  $('export-download').addEventListener('click', () => {
    const d = exportData();
    const slug = (d.part || 'angebot').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'angebot';
    let blob;
    if (exportFmt === 'pdf') {
      blob = buildOfferPdf({
        part: d.part,
        customer: d.customer,
        date: d.date,
        quantity: d.quantity,
        showSplit: d.showSplit,
        rows: d.rows,
        costs: $('out-costs').textContent,
        total: d.total,
        perUnit: fmtEur(parseEur(d.total) / d.quantity)
      });
    } else {
      const c = drawExportCanvas();
      if (!c) return;
      blob = null;
      const a = document.createElement('a');
      a.download = `schicht-${slug}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `schicht-${slug}.pdf`;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });

  // ---------- Projekte speichern/laden ----------
  const PROJECTS_KEY = 'schicht-projects';
  let currentProjectId = null;

  function readProjects() {
    try {
      const list = JSON.parse(localStorage.getItem(PROJECTS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function writeProjects(list) {
    try { localStorage.setItem(PROJECTS_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function projectData() {
    return {
      part: inputs.part.value,
      customer: inputs.customer.value,
      printerId: currentPrinter.id,
      filamentId: currentFilament.id,
      filPrice: inputs.filPrice.value,
      priceTouched,
      watts: inputs.watts.value,
      powerTouched,
      wear: inputs.wear.value,
      wearTouched,
      count: inputs.count.value,
      discount: inputs.discount.value,
      discountTouched,
      weight: inputs.weight.value,
      hours: inputs.hours.value,
      minutes: inputs.minutes.value,
      supportPct: inputs.supportPct.value,
      supportPrice: inputs.supportPrice.value,
      failure: inputs.failure.value,
      workMin: inputs.workMin.value,
      wage: inputs.wage.value,
      kwhPrice: inputs.kwhPrice.value,
      packCost: inputs.packCost.value,
      toggles: {
        material: toggles.material.checked,
        labor: toggles.labor.checked,
        energy: toggles.energy.checked,
        packaging: toggles.packaging.checked
      },
      mode: state.mode,
      plateMode: state.plateMode === true,
      minMargin: inputs.minMargin.value,
      margin: inputs.margin.value,
      fixedPrice: inputs.fixedPrice.value
    };
  }

  function applyProjectData(d) {
    if (!d || typeof d !== 'object') return;
    if (d.part != null) inputs.part.value = d.part;
    if (d.customer != null) inputs.customer.value = d.customer;
    const p = PRINTERS.find((x) => x.id === d.printerId);
    if (p) { currentPrinter = p; printerSel.value = p.id; }
    const f = FILAMENTS.find((x) => x.id === d.filamentId);
    if (f) { currentFilament = f; filSearch.value = f.name; }
    const setv = (el, v, dg) => { if (v != null && v !== '') setInput(el, v, dg); };
    setv(inputs.filPrice, d.filPrice); priceTouched = !!d.priceTouched;
    setv(inputs.watts, d.watts, 0); powerTouched = !!d.powerTouched;
    setv(inputs.wear, d.wear); wearTouched = !!d.wearTouched;
    setv(inputs.count, d.count, 0);
    setv(inputs.discount, d.discount, 0); discountTouched = !!d.discountTouched;
    setv(inputs.weight, d.weight, 1);
    setv(inputs.hours, d.hours, 1);
    setv(inputs.minutes, d.minutes, 0);
    setv(inputs.supportPct, d.supportPct, 0);
    setv(inputs.supportPrice, d.supportPrice);
    setv(inputs.failure, d.failure, 0);
    if (d.workMin != null && d.workMin !== '') setv(inputs.workMin, (parseFloat(d.workMin) || 0) + (parseFloat(d.designMin) || 0), 0);
    else setv(inputs.workMin, (parseFloat(d.sliceMin) || 0) + (parseFloat(d.postMin) || 0) + (parseFloat(d.packMin) || 0) + (parseFloat(d.designMin) || 0), 0);
    setv(inputs.wage, d.wage, 0);
    setv(inputs.kwhPrice, d.kwhPrice);
    setv(inputs.packCost, d.packCost);
    setv(inputs.margin, d.margin, 0);
    setv(inputs.fixedPrice, d.fixedPrice);
    if (d.toggles) {
      Object.entries(toggles).forEach(([k, el]) => {
        if (typeof d.toggles[k] === 'boolean') el.checked = d.toggles[k];
      });
    }
    if (d.mode === 'fixed' || d.mode === 'margin') setMode(d.mode);
    if (typeof d.plateMode === 'boolean') setPlateMode(d.plateMode);
    setv(inputs.minMargin, d.minMargin, 0);
    recalc();
  }

  function updateActiveBadge() {
    const badge = $('proj-active');
    const nameEl = $('proj-active-name');
    if (!badge || !nameEl) return;
    const proj = currentProjectId ? readProjects().find((p) => p.id === currentProjectId) : null;
    if (proj) {
      nameEl.textContent = proj.name;
      badge.hidden = false;
    } else {
      nameEl.textContent = '';
      badge.hidden = true;
    }
  }

  // ---------- Ansichten: Kalkulator / Bibliothek ----------
  const VIEW_LIB = '#/bibliothek';
  const VIEW_CALC = '#/';
  let libQuery = '';
  let libSort = 'new';

  function setView(view) {
    const calcEl = $('view-calc');
    const libEl = $('view-library');
    if (!calcEl || !libEl) return;
    const lib = view === 'library';
    calcEl.classList.toggle('hidden', lib);
    libEl.classList.toggle('hidden', !lib);
    document.querySelectorAll('.view-tab').forEach((b) => b.classList.toggle('active', b.dataset.view === (lib ? 'library' : 'calc')));
    if (lib) renderLibrary();
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.view-tab').forEach((b) => {
    b.addEventListener('click', () => {
      setView(b.dataset.view);
      const target = b.dataset.view === 'library' ? VIEW_LIB : VIEW_CALC;
      if (location.hash !== target) location.hash = target;
    });
  });
  window.addEventListener('hashchange', () => setView(location.hash === VIEW_LIB ? 'library' : 'calc'));
  if ($('lib-to-calc')) $('lib-to-calc').addEventListener('click', () => { setView('calc'); location.hash = VIEW_CALC; });
  document.querySelectorAll('a[href="#/bibliothek"]').forEach((a) => {
    a.addEventListener('click', (e) => { e.preventDefault(); setView('library'); location.hash = VIEW_LIB; });
  });

  function projectPreview(d) {
    try {
      const p = PRINTERS.find((x) => x.id === d.printerId) || currentPrinter;
      const f = FILAMENTS.find((x) => x.id === d.filamentId) || currentFilament;
      const price = d.filPrice != null && d.filPrice !== '' ? parseFloat(d.filPrice) : f.msrp;
      const r = calculate({
        printer: p,
        filament: { ...f, pricePerKg: price },
        enabled: d.toggles && typeof d.toggles === 'object'
          ? { material: d.toggles.material !== false, energy: d.toggles.energy !== false, labor: d.toggles.labor !== false, packaging: d.toggles.packaging === true }
          : { material: true, energy: true, labor: true, packaging: false },
        quantity: Math.max(1, parseInt(d.count, 10) || 1),
        plateMode: d.plateMode === true,
        weight: parseFloat(d.weight) || 0,
        hours: parseFloat(d.hours) || 0,
        minutes: parseFloat(d.minutes) || 0,
        supportPercent: parseFloat(d.supportPct) || 0,
        supportPricePerKg: parseFloat(d.supportPrice) || 0,
        failurePercent: parseFloat(d.failure) || 0,
        workMin: parseFloat(d.workMin) || 0,
        wagePerHour: parseFloat(d.wage) || 10,
        pricePerKwh: parseFloat(d.kwhPrice) || 0.36,
        packagingMaterial: parseFloat(d.packCost) || 0,
        wattsOverride: parseFloat(d.watts) || 0,
        wearOverride: d.wear != null && d.wear !== '' ? parseFloat(d.wear) : null,
        discountPercent: parseFloat(d.discount) || 0,
        marginPercent: parseFloat(d.margin) || 5,
        minMarginPercent: parseFloat(d.minMargin) || 3,
        mode: d.mode === 'fixed' ? 'fixed' : 'margin',
        fixedPrice: parseFloat(d.fixedPrice) || 0
      });
      return { total: fmtEur(r.price), qty: r.quantity, unit: fmtEur(r.price / r.quantity) };
    } catch (e) { return null; }
  }

  function renderLibrary() {
    if (!$('lib-grid') || !$('lib-count') || !$('lib-empty')) return;
    const list = readProjects();
    const q = libQuery.trim().toLowerCase();
    let filtered = list.filter((p) => {
      if (!q) return true;
      return [p.name, p.data && p.data.part, p.data && p.data.customer]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
    if (libSort === 'name') filtered = [...filtered].sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));

    $('lib-count').textContent = `${filtered.length} / ${list.length} Aufträge`;
    const grid = $('lib-grid');
    grid.innerHTML = '';
    const empty = $('lib-empty');
    if (!filtered.length) {
      empty.hidden = false;
      empty.querySelector('p').textContent = list.length
        ? 'Kein Auftrag passt zu dieser Suche.'
        : 'Noch keine Aufträge gespeichert. Speichere deine erste Kalkulation in der Karte „Auftrag".';
      return;
    }
    empty.hidden = true;

    filtered.forEach((proj) => {
      const card = document.createElement('div');
      card.className = 'card lib-card' + (proj.id === currentProjectId ? ' active-card' : '');

      const head = document.createElement('div');
      head.className = 'lib-card-head';
      const nameEl = document.createElement('span');
      nameEl.className = 'lib-name';
      nameEl.textContent = proj.name;
      head.appendChild(nameEl);
      if (proj.id === currentProjectId) {
        const badge = document.createElement('span');
        badge.className = 'badge-accent';
        badge.textContent = 'Aktiv';
        head.appendChild(badge);
      }
      card.appendChild(head);

      const d = proj.data || {};
      const metaParts = [d.customer, d.part].filter(Boolean);
      const dateStr = new Date(proj.savedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const meta = document.createElement('div');
      meta.className = 'lib-meta';
      meta.textContent = [...metaParts, dateStr].join(' · ');
      card.appendChild(meta);

      const vals = document.createElement('div');
      vals.className = 'lib-values';
      const prev = projectPreview(d);
      const items = [];
      if (prev) {
        items.push(['Gesamt', prev.total], ['Menge', String(prev.qty)], ['je Stück', prev.unit]);
      }
      if (d.printerId) {
        const pr = PRINTERS.find((x) => x.id === d.printerId);
        if (pr) items.push([pr.name, null]);
      }
      items.forEach(([label, value]) => {
        const s = document.createElement('span');
        s.append(label + ' ');
        if (value != null) {
          const b = document.createElement('b');
          b.textContent = value;
          s.appendChild(b);
        }
        vals.appendChild(s);
      });
      card.appendChild(vals);

      const actions = document.createElement('div');
      actions.className = 'lib-actions';
      const mkBtn = (cls, label) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = label;
        return b;
      };
      const btnLoad = mkBtn('btn btn-primary lib-load', 'Laden');
      const btnRename = mkBtn('btn lib-rename', 'Umbenennen');
      const btnDelete = mkBtn('btn btn-danger lib-delete', 'Löschen');
      actions.append(btnLoad, btnRename, btnDelete);
      card.appendChild(actions);

      btnLoad.addEventListener('click', () => loadProject(proj.id));
      btnRename.addEventListener('click', () => startInlineRename(card, proj));
      btnDelete.addEventListener('click', () => deleteProject(proj.id));

      grid.appendChild(card);
    });
  }

  function startInlineRename(card, proj) {
    const nameEl = card.querySelector('.lib-name');
    if (card.querySelector('.lib-name-input')) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input lib-name-input';
    input.maxLength = 60;
    input.value = proj.name;
    nameEl.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const commit = () => {
      if (done) return;
      done = true;
      const newName = input.value.trim().slice(0, 60);
      const list = readProjects();
      const p = list.find((x) => x.id === proj.id);
      if (p && newName) {
        p.name = newName;
        writeProjects(list);
        if (currentProjectId === proj.id) {
          $('proj-name').value = newName;
          updateActiveBadge();
        }
      }
      renderLibrary();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      if (e.key === 'Escape') { done = true; renderLibrary(); }
    });
    input.addEventListener('blur', commit);
  }

  function deleteProject(id) {
    let ok = true;
    try { ok = window.confirm('Projekt wirklich löschen?'); } catch (e) {}
    if (ok === false) return;
    writeProjects(readProjects().filter((p) => p.id !== id));
    if (currentProjectId === id) currentProjectId = null;
    updateActiveBadge();
    renderLibrary();
  }

  function loadProject(id) {
    const proj = readProjects().find((p) => p.id === id);
    if (!proj) return;
    currentProjectId = proj.id;
    $('proj-name').value = proj.name;
    applyProjectData(proj.data);
    updateActiveBadge();
    setView('calc');
    location.hash = VIEW_CALC;
  }

  if ($('lib-search')) $('lib-search').addEventListener('input', (e) => { libQuery = e.target.value; renderLibrary(); });
  if ($('lib-sort')) $('lib-sort').addEventListener('change', (e) => { libSort = e.target.value; renderLibrary(); });

  $('proj-save').addEventListener('click', () => {
    const name = ($('proj-name').value.trim() || inputs.part.value.trim() || 'Unbenannt').slice(0, 60);
    const list = readProjects();
    const existing = currentProjectId ? list.findIndex((p) => p.id === currentProjectId) : -1;
    if (existing >= 0) {
      list[existing].name = name;
      list[existing].savedAt = Date.now();
      list[existing].data = projectData();
    } else {
      currentProjectId = 'p' + Date.now().toString(36);
      list.unshift({ id: currentProjectId, name, savedAt: Date.now(), data: projectData() });
    }
    writeProjects(list.slice(0, 30));
    updateActiveBadge();
    renderLibrary();
  });

  // ---------- Export-Format: PNG oder PDF ----------
  let exportFmt = 'png';
  $('fmt-switch').addEventListener('click', (e) => {
    const btn = e.target.closest('.fmt-opt');
    if (!btn) return;
    exportFmt = btn.dataset.fmt;
    $('fmt-switch').querySelectorAll('.fmt-opt').forEach((b) => b.classList.toggle('active', b === btn));
  });

  // ---------- Zurücksetzen ----------
  $('reset-btn').addEventListener('click', () => {
    let ok = true;
    try { ok = window.confirm('Alle Eingaben zurücksetzen?'); } catch (e) {}
    if (ok === false) return;
    try { localStorage.removeItem('schicht-state'); } catch (e) {}
    currentProjectId = null;
    $('proj-name').value = '';
    updateActiveBadge();
    inputs.part.value = '';
    inputs.customer.value = '';
    powerTouched = false;
    wearTouched = false;
    priceTouched = false;
    discountTouched = false;
    setInput(inputs.count, DEFAULTS.quantity, 0);
    setInput(inputs.weight, DEFAULTS.weight, 0);
    setInput(inputs.hours, DEFAULTS.hours, 1);
    setInput(inputs.minutes, DEFAULTS.minutes, 0);
    setInput(inputs.supportPct, DEFAULTS.supportPercent, 0);
    setInput(inputs.supportPrice, DEFAULTS.supportPricePerKg);
    setInput(inputs.failure, DEFAULTS.failurePercent, 0);
    setInput(inputs.kwhPrice, DEFAULTS.pricePerKwh);
    setInput(inputs.workMin, DEFAULTS.workMin, 0);
    setInput(inputs.wage, DEFAULTS.wagePerHour, 0);
    setInput(inputs.packCost, DEFAULTS.packagingMaterial);
    setInput(inputs.margin, DEFAULTS.marginPercent, 0);
    inputs.marginSlider.value = DEFAULTS.marginPercent;
    setInput(inputs.minMargin, DEFAULTS.minMarginPercent, 0);
    setInput(inputs.fixedPrice, 0);
    toggles.material.checked = true;
    toggles.labor.checked = true;
    toggles.energy.checked = true;
    toggles.packaging.checked = false;
    currentPrinter = PRINTERS.find((p) => p.id === 'x2d') || PRINTERS[0];
    printerSel.value = currentPrinter.id;
    currentFilament = FILAMENTS[0];
    filSearch.value = currentFilament.name;
    setPlateMode(false);
    setMode('margin');
    applyFilamentPreset();
  });

  // ---------- Events ----------
  printerSel.addEventListener('change', () => {
    currentPrinter = PRINTERS.find((p) => p.id === printerSel.value) || PRINTERS[0];
    powerTouched = false;
    wearTouched = false;
    applyPrinterPreset();
  });
  inputs.watts.addEventListener('input', () => { powerTouched = true; recalc(); });
  inputs.wear.addEventListener('input', () => { wearTouched = true; recalc(); });
  inputs.filPrice.addEventListener('input', () => { priceTouched = true; recalc(); });
  inputs.count.addEventListener('input', () => {
    if (discountTouched) autoOverridden = inputs.discount.value;
    discountTouched = false;
    recalc();
  });
  inputs.discount.addEventListener('input', () => {
    discountTouched = true;
    autoOverridden = null;
    recalc();
  });

  // Gerüstwerte auf-/zuklappen
  $('advanced-toggle').addEventListener('click', () => {
    $('advanced-toggle').classList.toggle('open');
    $('advanced-body').classList.toggle('open');
  });

  Object.values(inputs).forEach((el) => {
    if (!['watts', 'wear', 'filPrice', 'count', 'discount', 'margin', 'marginSlider', 'fixedPrice'].includes(el.id)) {
      el.addEventListener('input', recalc);
    }
  });
  inputs.fixedPrice.addEventListener('input', recalc);
  Object.values(toggles).forEach((el) => el.addEventListener('change', recalc));

  // ---------- Init ----------
  const now = new Date();
  $('offer-date').textContent = now.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  $('price-date').textContent = now.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

  setInput(inputs.count, DEFAULTS.quantity, 0);
  setInput(inputs.weight, DEFAULTS.weight, 0);
  setInput(inputs.hours, DEFAULTS.hours, 1);
  setInput(inputs.minutes, DEFAULTS.minutes, 0);
  setInput(inputs.supportPct, DEFAULTS.supportPercent, 0);
  setInput(inputs.supportPrice, DEFAULTS.supportPricePerKg);
  setInput(inputs.failure, DEFAULTS.failurePercent, 0);
  setInput(inputs.kwhPrice, DEFAULTS.pricePerKwh);
  setInput(inputs.workMin, DEFAULTS.workMin, 0);
  setInput(inputs.wage, DEFAULTS.wagePerHour, 0);
  setInput(inputs.packCost, DEFAULTS.packagingMaterial);
  setInput(inputs.margin, DEFAULTS.marginPercent, 0);
  inputs.marginSlider.value = DEFAULTS.marginPercent;
  setInput(inputs.minMargin, DEFAULTS.minMarginPercent, 0);
  setInput(inputs.discount, DEFAULTS.discountPercent, 0);

  filSearch.value = currentFilament.name;
  loadState();
  applyFilamentPreset();
  setMode(state.mode, false);
  updateActiveBadge();
  setView(location.hash === VIEW_LIB ? 'library' : 'calc');

  // ---------- PWA: Service Worker ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  }
})();
