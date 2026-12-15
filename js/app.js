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

  // ---------- Theme ----------
  $('theme-toggle').addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('schicht-theme', next); } catch (e) {}
  });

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
    filPrice: $('fil-price'),
    weight: $('weight'),
    hours: $('hours'),
    minutes: $('minutes'),
    scrap: $('scrap'),
    designMin: $('design-min'),
    sliceMin: $('slice-min'),
    postMin: $('post-min'),
    packMin: $('pack-min'),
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
  let passCode = null;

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
    state.scrapPercent = num(inputs.scrap, state.scrapPercent);
    state.designMin = num(inputs.designMin, state.designMin);
    state.sliceMin = num(inputs.sliceMin, state.sliceMin);
    state.postMin = num(inputs.postMin, state.postMin);
    state.packMin = num(inputs.packMin, state.packMin);
    state.wagePerHour = num(inputs.wage, state.wagePerHour);
    state.pricePerKwh = num(inputs.kwhPrice, state.pricePerKwh);
    state.packagingMaterial = num(inputs.packCost, state.packagingMaterial);
    state.discountPercent = num(inputs.discount, state.discountPercent);
    state.marginPercent = num(inputs.margin, state.marginPercent);
    state.fixedPrice = num(inputs.fixedPrice, 0);
  }

  // ---------- Presets ----------
  function applyPrinterPreset() {
    if (!powerTouched) {
      const perMaterial = currentPrinter.power[currentFilament.cls];
      setInput(inputs.watts, perMaterial || Math.round(currentPrinter.powerPla * (POWER_FALLBACK_FACTOR[currentFilament.cls] || 1)), 0);
    }
    recalc();
  }

  function applyFilamentPreset() {
    if (!priceTouched) setInput(inputs.filPrice, currentFilament.msrp);
    applyPrinterPreset();
  }

  // ---------- Kalkulation & Anzeige ----------
  const SPLIT = [
    { key: 'materialCost', label: 'Filament', color: '#4a90f5' },
    { key: 'energyCost', label: 'Strom', color: '#e0a422' },
    { key: 'wearCost', label: 'Verschleiß', color: '#38bdf8' },
    { key: 'laborCost', label: 'Arbeit', color: '#34d399' },
    { key: 'packagingCost', label: 'Verpackungsmaterial', color: '#8a8a92' }
  ];

  function recalc() {
    readInputs();

    // Mengenrabatt-Automatik
    if (!discountTouched) {
      state.discountPercent = autoDiscount(state.quantity);
      setInput(inputs.discount, state.discountPercent, 0);
      $('auto-badge').textContent = 'Automatik';
    } else {
      $('auto-badge').textContent = 'Manuell';
    }

    const r = calculate({
      printer: currentPrinter,
      filament: { ...currentFilament, pricePerKg: num(inputs.filPrice, currentFilament.msrp) },
      enabled: {
        material: toggles.material.checked,
        energy: toggles.energy.checked,
        labor: toggles.labor.checked,
        packaging: toggles.packaging.checked
      },
      quantity: state.quantity,
      weight: state.weight,
      hours: state.hours,
      minutes: state.minutes,
      scrapPercent: state.scrapPercent,
      designMin: state.designMin,
      sliceMin: state.sliceMin,
      postMin: state.postMin,
      packMin: state.packMin,
      wagePerHour: state.wagePerHour,
      pricePerKwh: state.pricePerKwh,
      packagingMaterial: state.packagingMaterial,
      wattsOverride: num(inputs.watts, 0),
      discountPercent: state.discountPercent,
      marginPercent: state.marginPercent,
      mode: state.mode,
      fixedPrice: state.fixedPrice
    });

    // Karte-Fußzeilen
    $('out-material').textContent = toggles.material.checked ? fmtEur(r.costs.materialCost) : '—';
    $('out-labor').textContent = toggles.labor.checked ? fmtEur(r.costs.laborCost) : '—';
    $('out-energy').textContent = toggles.energy.checked ? fmtEur(r.costs.energyCost) : '—';
    $('out-packaging').textContent = toggles.packaging.checked ? fmtEur(r.costs.packagingCost) : '—';
    $('card-packaging').classList.toggle('card-off', !toggles.packaging.checked);

    // Drucker-Subline
    $('printer-subline').textContent = `${r.watts} W · ${fmtNum(r.wearPerHour, 2)} €/h Verschleiß`;

    // Strom-Hint
    $('energy-hint').textContent = r.totalHours > 0
      ? `ca. ${fmtNum(r.kwh, 2)} kWh gesamt · ${fmtNum(r.hoursPerUnit * 60, 0)} Min. Druckzeit je Stück`
      : 'Druckzeit eintragen für den Energieverbrauch.';

    // Arbeit-Pill
    const totalMin = state.designMin + state.sliceMin + (state.postMin + state.packMin) * state.quantity;
    $('labor-pill').textContent = `${fmtNum(totalMin, 0)} Min.`;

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

    // Kostenaufteilung
    const bar = $('split-bar');
    bar.innerHTML = '';
    const rowsEl = $('split-rows');
    rowsEl.innerHTML = '';
    SPLIT.forEach(({ key, label, color }) => {
      const val = r.costs[key];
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

  // ---------- Marge / Festpreis ----------
  function setMode(mode) {
    state.mode = mode;
    $('seg-margin').classList.toggle('active', mode === 'margin');
    $('seg-fixed').classList.toggle('active', mode === 'fixed');
    $('margin-block').classList.toggle('hidden', mode !== 'margin');
    $('fixed-block').classList.toggle('hidden', mode !== 'fixed');
    recalc();
  }
  $('seg-margin').addEventListener('click', () => setMode('margin'));
  $('seg-fixed').addEventListener('click', () => setMode('fixed'));

  inputs.marginSlider.addEventListener('input', () => {
    inputs.margin.value = inputs.marginSlider.value;
    recalc();
  });
  inputs.margin.addEventListener('input', () => {
    inputs.marginSlider.value = Math.max(0, Math.min(100, num(inputs.margin, 0)));
    recalc();
  });

  // ---------- Design-Pass ----------
  function randomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let tail = '';
    for (let i = 0; i < 6; i++) tail += chars[Math.floor(Math.random() * chars.length)];
    return `DP-2026-${tail}`;
  }

  function passSnapshot() {
    return {
      customer: inputs.customer.value,
      part: inputs.part.value,
      count: inputs.count.value,
      discount: inputs.discount.value,
      printer: printerSel.value,
      filPrice: inputs.filPrice.value,
      weight: inputs.weight.value,
      hours: inputs.hours.value,
      minutes: inputs.minutes.value,
      scrap: inputs.scrap.value,
      designMin: inputs.designMin.value,
      sliceMin: inputs.sliceMin.value,
      postMin: inputs.postMin.value,
      packMin: inputs.packMin.value,
      wage: inputs.wage.value,
      kwhPrice: inputs.kwhPrice.value,
      watts: inputs.watts.value,
      packCost: inputs.packCost.value,
      filament: currentFilament.id,
      margin: inputs.margin.value
    };
  }

  function passApply(data) {
    if (!data) return;
    inputs.customer.value = data.customer || '';
    inputs.part.value = data.part || '';
    if (data.count) { inputs.count.value = data.count; discountTouched = false; }
    if (data.filPrice) { inputs.filPrice.value = data.filPrice; priceTouched = true; }
    ['weight', 'hours', 'minutes', 'scrap', 'designMin', 'sliceMin', 'postMin', 'packMin', 'wage', 'kwhPrice', 'watts', 'packCost', 'margin'].forEach((k) => {
      if (data[k] != null && data[k] !== '') inputs[k].value = data[k];
    });
    if (data.printer) {
      printerSel.value = data.printer;
      currentPrinter = PRINTERS.find((p) => p.id === data.printer) || currentPrinter;
      powerTouched = true;
      wearTouched = true;
    }
    if (data.filament) {
      const f = FILAMENTS.find((x) => x.id === data.filament);
      if (f) { currentFilament = f; filSearch.value = f.name; }
    }
    $('pass-status').textContent = `Geladen: ${passCode}`;
    recalc();
  }

  $('pass-new').addEventListener('click', () => {
    passCode = randomCode();
    $('pass-code').value = passCode;
    try {
      localStorage.setItem(`schicht-pass:${passCode}`, JSON.stringify(passSnapshot()));
      $('pass-status').textContent = `Code erzeugt und gespeichert: ${passCode}`;
    } catch (e) {
      $('pass-status').textContent = 'Speichern nicht möglich (lokaler Speicher blockiert).';
    }
  });

  $('pass-load').addEventListener('click', () => {
    const code = $('pass-code').value.trim();
    if (!code) { $('pass-status').textContent = 'Bitte zuerst einen Code eingeben.'; return; }
    try {
      const raw = localStorage.getItem(`schicht-pass:${code}`);
      if (!raw) { $('pass-status').textContent = 'Kein Angebot unter diesem Code gefunden.'; return; }
      passCode = code;
      passApply(JSON.parse(raw));
    } catch (e) {
      $('pass-status').textContent = 'Code konnte nicht gelesen werden.';
    }
  });

  // ---------- Export als Bild ----------
  $('export-btn').addEventListener('click', () => {
    const c = document.createElement('canvas');
    c.width = 880;
    c.height = 640;
    const ctx = c.getContext && c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#f3f0e9';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = '#1c1b19';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('DEIN ANGEBOT', 48, 64);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#7a766d';
    ctx.fillText($('offer-date').textContent, 48, 88);

    ctx.fillStyle = '#1c1b19';
    ctx.font = '700 52px sans-serif';
    ctx.fillText($('out-total').textContent, 48, 170);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#7a766d';
    ctx.fillText($('out-per-unit').textContent, 48, 200);

    let y = 260;
    ctx.font = '600 12px sans-serif';
    ctx.fillStyle = '#1c1b19';
    ctx.fillText('KOSTENAUFTEILUNG', 48, y);
    ctx.font = '14px sans-serif';
    ctx.fillText($('out-costs').textContent, c.width - 48 - ctx.measureText($('out-costs').textContent).width, y);

    y += 34;
    document.querySelectorAll('#split-rows .split-row').forEach((row) => {
      const label = row.querySelector('span').textContent.trim();
      const value = row.querySelector('b').textContent;
      ctx.fillStyle = '#1c1b19';
      ctx.fillText(label, 56, y);
      ctx.fillText(value, c.width - 48 - ctx.measureText(value).width, y);
      y += 28;
    });

    y += 18;
    ctx.fillStyle = '#1c1b19';
    ctx.font = '600 12px sans-serif';
    ctx.fillText('GEWINN', 48, y);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#188a4b';
    ctx.fillText($('out-profit').textContent, 48, y + 24);

    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#9a968c';
    ctx.fillText('Schicht · Kalkulation für 3D-Druck', 48, c.height - 40);

    const a = document.createElement('a');
    a.download = 'schicht-angebot.png';
    a.href = c.toDataURL('image/png');
    a.click();
  });

  // ---------- Events ----------
  printerSel.addEventListener('change', () => {
    currentPrinter = PRINTERS.find((p) => p.id === printerSel.value) || PRINTERS[0];
    powerTouched = false;
    applyPrinterPreset();
  });
  inputs.watts.addEventListener('input', () => { powerTouched = true; recalc(); });
  inputs.filPrice.addEventListener('input', () => { priceTouched = true; recalc(); });
  inputs.count.addEventListener('input', () => { discountTouched = false; recalc(); });
  inputs.discount.addEventListener('input', () => { discountTouched = true; recalc(); });

  // Gerüstwerte auf-/zuklappen
  $('advanced-toggle').addEventListener('click', () => {
    $('advanced-toggle').classList.toggle('open');
    $('advanced-body').classList.toggle('open');
  });

  Object.values(inputs).forEach((el) => {
    if (!['watts', 'filPrice', 'count', 'discount', 'margin', 'marginSlider', 'fixedPrice'].includes(el.id)) {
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
  setInput(inputs.scrap, DEFAULTS.scrapPercent, 0);
  setInput(inputs.kwhPrice, DEFAULTS.pricePerKwh);
  setInput(inputs.designMin, DEFAULTS.designMin, 0);
  setInput(inputs.sliceMin, DEFAULTS.sliceMin, 0);
  setInput(inputs.postMin, DEFAULTS.postMin, 0);
  setInput(inputs.packMin, DEFAULTS.packMin, 0);
  setInput(inputs.wage, DEFAULTS.wagePerHour, 0);
  setInput(inputs.packCost, DEFAULTS.packagingMaterial);
  setInput(inputs.margin, DEFAULTS.marginPercent, 0);
  inputs.marginSlider.value = DEFAULTS.marginPercent;
  setInput(inputs.discount, DEFAULTS.discountPercent, 0);

  filSearch.value = currentFilament.name;
  applyFilamentPreset();
})();
