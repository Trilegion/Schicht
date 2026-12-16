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
    supportPct: $('support-pct'),
    supportPrice: $('support-price'),
    failure: $('failure'),
    wear: $('wear'),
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
    { key: 'laborCost', label: 'Arbeit', color: '#34d399' },
    { key: 'packagingCost', label: 'Verpackungsmaterial', color: '#8a8a92' },
    { key: 'riskCost', label: 'Fehlquote', color: '#f472b6' }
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
      supportPercent: state.supportPercent,
      supportPricePerKg: state.supportPricePerKg,
      failurePercent: state.failurePercent,
      designMin: state.designMin,
      sliceMin: state.sliceMin,
      postMin: state.postMin,
      packMin: state.packMin,
      wagePerHour: state.wagePerHour,
      pricePerKwh: state.pricePerKwh,
      packagingMaterial: state.packagingMaterial,
      wattsOverride: num(inputs.watts, 0),
      wearOverride: num(inputs.wear, -1) >= 0 ? num(inputs.wear, -1) : null,
      discountPercent: state.discountPercent,
      marginPercent: state.marginPercent,
      mode: state.mode,
      fixedPrice: state.fixedPrice
    });

    // Karte-Fußzeilen
    $('out-material').textContent = toggles.material.checked
      ? fmtEur(r.costs.materialCost + r.costs.supportCost)
      : '—';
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
      totalCosts: $('out-costs').textContent,
      total: $('out-total').textContent,
      perUnit: fmtEur(parseEur($('out-total').textContent) / state.quantity)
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

  let exportFmt = 'png';
  const fmtSwitch = $('fmt-switch');
  fmtSwitch.addEventListener('click', (e) => {
    const btn = e.target.closest('.fmt-opt');
    if (!btn) return;
    exportFmt = btn.dataset.fmt;
    fmtSwitch.querySelectorAll('.fmt-opt').forEach((b) => b.classList.toggle('active', b === btn));
  });

  function offerSlug() {
    return (exportData().part || 'angebot').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'angebot';
  }

  $('export-download').addEventListener('click', () => {
    const a = document.createElement('a');
    if (exportFmt === 'pdf') {
      const bytes = buildOfferPdf(exportData());
      a.download = `schicht-${offerSlug()}.pdf`;
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return;
    }
    const c = drawExportCanvas();
    if (!c) return;
    a.download = `schicht-${offerSlug()}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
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
  inputs.count.addEventListener('input', () => { discountTouched = false; recalc(); });
  inputs.discount.addEventListener('input', () => { discountTouched = true; recalc(); });

  // Gerüstwerte auf-/zuklappen
  $('advanced-toggle').addEventListener('click', () => {
    $('advanced-toggle').classList.toggle('open');
    $('advanced-body').classList.toggle('open');
  });

  // ---------- Slicer-Import ----------
  const importFile = $('import-file');
  const importStatus = $('import-status');
  $('import-btn').addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', async () => {
    const file = importFile.files && importFile.files[0];
    importFile.value = '';
    if (!file) return;
    importStatus.className = 'hint';
    importStatus.textContent = 'Datei wird gelesen…';
    try {
      const density = (MATERIAL_CLASSES[currentFilament.cls] || {}).density || 1.24;
      const r = await parseSlicerFile(file, density);
      if (r.hours != null) {
        const h = Math.floor(r.hours);
        setInput(inputs.hours, h, 0);
        setInput(inputs.minutes, Math.round((r.hours - h) * 60), 0);
      }
      if (r.grams != null) setInput(inputs.weight, r.grams, 1);
      if (!inputs.part.value.trim()) {
        inputs.part.value = file.name.replace(/\.(gcode|gco|3mf)$/i, '').slice(0, 60);
      }
      const parts = [];
      if (r.hours != null) {
        parts.push(`${fmtNum(Math.floor(r.hours), 0)} Std. ${fmtNum(Math.round((r.hours - Math.floor(r.hours)) * 60), 0)} Min.`);
      }
      if (r.grams != null) parts.push(`${fmtNum(r.grams, 1)} g Filament`);
      importStatus.className = 'hint hint-ok';
      importStatus.textContent = `✓ ${parts.join(' · ')} übernommen aus ${r.source}`;
    } catch (err) {
      importStatus.className = 'hint hint-err';
      importStatus.textContent = err && err.message ? err.message : 'Datei konnte nicht gelesen werden.';
    }
    recalc();
  });

  // ---------- Projekte speichern/laden ----------
  const projStoreKey = 'schicht-projects';
  const projName = $('proj-name');
  const projSelect = $('proj-select');
  let currentProjectId = null;

  function readProjects() {
    try { return JSON.parse(localStorage.getItem(projStoreKey) || '[]'); } catch (e) { return []; }
  }
  function writeProjects(list) {
    try { localStorage.setItem(projStoreKey, JSON.stringify(list)); } catch (e) {}
  }
  function refreshProjSelect(selectedId) {
    const list = readProjects();
    projSelect.innerHTML = '';
    if (!list.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '— nichts gespeichert';
      projSelect.appendChild(opt);
      return;
    }
    list.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const d = new Date(p.savedAt);
      opt.textContent = `${p.name} · ${d.toLocaleDateString('de-DE')}`;
      if (p.id === selectedId) opt.selected = true;
      projSelect.appendChild(opt);
    });
  }

  function projectData() {
    readInputs();
    return {
      v: 1,
      part: inputs.part.value,
      customer: inputs.customer.value,
      printerId: currentPrinter.id,
      filamentId: currentFilament.id,
      priceTouched, powerTouched, wearTouched, discountTouched,
      filPrice: num(inputs.filPrice, 0),
      watts: num(inputs.watts, 0),
      wear: num(inputs.wear, -1),
      quantity: num(inputs.count, 1),
      discount: num(inputs.discount, 0),
      weight: state.weight,
      hours: state.hours,
      minutes: state.minutes,
      supportPercent: state.supportPercent,
      supportPricePerKg: state.supportPricePerKg,
      failurePercent: state.failurePercent,
      designMin: state.designMin,
      sliceMin: state.sliceMin,
      postMin: state.postMin,
      packMin: state.packMin,
      wagePerHour: state.wagePerHour,
      pricePerKwh: state.pricePerKwh,
      packagingMaterial: state.packagingMaterial,
      materialOn: toggles.material.checked,
      laborOn: toggles.labor.checked,
      energyOn: toggles.energy.checked,
      packagingOn: toggles.packaging.checked,
      mode: state.mode,
      marginPercent: state.marginPercent,
      fixedPrice: num(inputs.fixedPrice, 0)
    };
  }

  function applyProject(p) {
    const d = p.data || p;
    currentPrinter = PRINTERS.find((x) => x.id === d.printerId) || currentPrinter;
    printerSel.value = currentPrinter.id;
    currentFilament = FILAMENTS.find((x) => x.id === d.filamentId) || currentFilament;
    filSearch.value = currentFilament.name;
    inputs.part.value = d.part || '';
    inputs.customer.value = d.customer || '';
    priceTouched = !!d.priceTouched;
    powerTouched = !!d.powerTouched;
    wearTouched = !!d.wearTouched;
    discountTouched = !!d.discountTouched;
    setInput(inputs.filPrice, d.filPrice != null ? d.filPrice : currentFilament.msrp);
    setInput(inputs.watts, d.watts || 0, 0);
    setInput(inputs.wear, d.wear >= 0 ? d.wear : getWearPerHour(currentPrinter, currentFilament).total);
    setInput(inputs.count, d.quantity || 1, 0);
    setInput(inputs.discount, d.discount || 0, 0);
    setInput(inputs.weight, d.weight || 0, 1);
    setInput(inputs.hours, d.hours || 0, 1);
    setInput(inputs.minutes, d.minutes || 0, 0);
    setInput(inputs.supportPct, d.supportPercent || 0, 0);
    setInput(inputs.supportPrice, d.supportPricePerKg || 0);
    setInput(inputs.failure, d.failurePercent || 0, 0);
    setInput(inputs.designMin, d.designMin || 0, 0);
    setInput(inputs.sliceMin, d.sliceMin || 0, 0);
    setInput(inputs.postMin, d.postMin || 0, 0);
    setInput(inputs.packMin, d.packMin || 0, 0);
    setInput(inputs.wage, d.wagePerHour || 0, 0);
    setInput(inputs.kwhPrice, d.pricePerKwh || 0);
    setInput(inputs.packCost, d.packagingMaterial || 0);
    setInput(inputs.margin, d.marginPercent != null ? d.marginPercent : DEFAULTS.marginPercent, 0);
    inputs.marginSlider.value = num(inputs.margin, 0);
    setInput(inputs.fixedPrice, d.fixedPrice || 0);
    toggles.material.checked = d.materialOn !== false;
    toggles.labor.checked = d.laborOn !== false;
    toggles.energy.checked = d.energyOn !== false;
    toggles.packaging.checked = !!d.packagingOn;
    setMode(d.mode === 'fixed' ? 'fixed' : 'margin', false);
    recalc();
  }

  $('proj-save').addEventListener('click', () => {
    const list = readProjects();
    const name = projName.value.trim() || inputs.part.value.trim() || 'Unbenanntes Projekt';
    if (currentProjectId) {
      const existing = list.find((p) => p.id === currentProjectId);
      if (existing) {
        existing.name = name;
        existing.savedAt = Date.now();
        existing.data = projectData();
        writeProjects(list);
        refreshProjSelect(currentProjectId);
        return;
      }
    }
    const p = { id: `p${Date.now().toString(36)}`, name, savedAt: Date.now(), data: projectData() };
    currentProjectId = p.id;
    list.unshift(p);
    writeProjects(list.slice(0, 30));
    refreshProjSelect(currentProjectId);
  });

  $('proj-load').addEventListener('click', () => {
    const p = readProjects().find((x) => x.id === projSelect.value);
    if (!p) return;
    currentProjectId = p.id;
    projName.value = p.name;
    applyProject(p);
  });

  $('proj-delete').addEventListener('click', () => {
    const id = projSelect.value;
    if (!id) return;
    writeProjects(readProjects().filter((p) => p.id !== id));
    if (currentProjectId === id) currentProjectId = null;
    refreshProjSelect();
  });

  refreshProjSelect();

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
  setInput(inputs.kwhPrice, DEFAULTS.pricePerKwh);
  setInput(inputs.designMin, DEFAULTS.designMin, 0);
  setInput(inputs.sliceMin, DEFAULTS.sliceMin, 0);
  setInput(inputs.postMin, DEFAULTS.postMin, 0);
  setInput(inputs.packMin, DEFAULTS.packMin, 0);
  setInput(inputs.wage, DEFAULTS.wagePerHour, 0);
  setInput(inputs.packCost, DEFAULTS.packagingMaterial);
  setInput(inputs.supportPct, DEFAULTS.supportPercent, 0);
  setInput(inputs.supportPrice, DEFAULTS.supportPricePerKg);
  setInput(inputs.failure, DEFAULTS.failurePercent, 0);
  setInput(inputs.margin, DEFAULTS.marginPercent, 0);
  inputs.marginSlider.value = DEFAULTS.marginPercent;
  setInput(inputs.discount, DEFAULTS.discountPercent, 0);

  filSearch.value = currentFilament.name;
  applyFilamentPreset();
  setMode('margin', false);
})();
