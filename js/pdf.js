// PDF-Export ohne Bibliothek — PDF 1.4, A4, Helvetica (WinAnsi), eine Seite.
// Global: buildOfferPdf(d) -> Blob

const PDF_BG = [0.9529, 0.9412, 0.9137];   // #f3f0e9
const PDF_TEXT = [0.1098, 0.1059, 0.098];  // #1c1b19
const PDF_DIM = [0.4784, 0.4627, 0.4275];  // #7a766d
const PDF_FAINT = [0.6039, 0.5882, 0.549]; // #9a968c
const PDF_BLUE = [61, 123, 253];           // #3d7bfd (0-255)

// Helvetica/Helvetica-Bold Breiten (AFM, /1000) für Byte 32..126
const W_HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
// Ergänzungen für häufige Latin-1-Zeichen (Umlaute & Co.)
const W_EXTRA_HELV = { 0xA0: 278, 0xC4: 667, 0xD6: 778, 0xDC: 722, 0xDF: 556, 0xE0: 556, 0xE1: 556, 0xE4: 556, 0xE7: 500, 0xE8: 556, 0xE9: 556, 0xED: 222, 0xF1: 556, 0xF3: 556, 0xF6: 556, 0xFA: 556, 0xFC: 556 };
const W_EXTRA_BOLD = { 0xA0: 278, 0xC4: 722, 0xD6: 778, 0xDC: 722, 0xDF: 611, 0xE0: 556, 0xE1: 556, 0xE4: 611, 0xE7: 556, 0xE8: 611, 0xE9: 611, 0xED: 278, 0xF1: 611, 0xF3: 611, 0xF6: 611, 0xFA: 611, 0xFC: 611 };

function pdfWinAnsiBytes(str) {
  const out = [];
  for (const ch of str) {
    let c = ch.codePointAt(0);
    if (c === 0x20AC) c = 0x80;                       // €
    else if (c === 0x202F || c === 0x00A0) c = 0xA0;  // (schmales) geschütztes Leerzeichen
    else if (c > 0xFF) c = 0x3F;                      // unbekannt -> ?
    if (c === 0x28 || c === 0x29 || c === 0x5C) out.push(0x5C);
    out.push(c);
  }
  return out;
}

function pdfTextWidth(str, bold, size) {
  const table = bold ? W_BOLD : W_HELV;
  const extra = bold ? W_EXTRA_BOLD : W_EXTRA_HELV;
  let w = 0;
  for (const ch of str) {
    let c = ch.codePointAt(0);
    if (c === 0x20AC) c = 0x80;
    else if (c === 0x202F || c === 0x00A0) c = 0xA0;
    else if (c > 0xFF) c = 0x3F;
    w += (c >= 32 && c <= 126) ? table[c - 32] : (extra[c] != null ? extra[c] : 556);
  }
  return w / 1000 * size;
}

function pdfFitSize(str, bold, start, min, maxWidth) {
  let size = start;
  while (size > min && pdfTextWidth(str, bold, size) > maxWidth) size -= 0.5;
  return size;
}

function pdfBlend(fg, alpha) {
  const bg = [243, 240, 233];
  return fg.map((v, i) => (v * alpha + bg[i] * (1 - alpha)) / 255);
}

function pdfNum(v) {
  return (Math.round(v * 1000) / 1000).toString();
}

// Logo: drei Layer-Polygone des Schicht-Wappens (32er-Raum), Deckkraft vorberechnet
function pdfLogoOps(x, y, size) {
  const s = size / 32;
  const px = (v) => x + v * s;
  const py = (v) => y + (32 - v) * s; // SVG-y nach unten, PDF-y nach oben
  const layers = [
    { poly: [[16, 2], [30, 9.5], [16, 17], [2, 9.5]], alpha: 1 },
    { poly: [[5, 13.2], [16, 19], [27, 13.2], [30, 14.75], [16, 22], [2, 14.75]], alpha: 0.62 },
    { poly: [[5, 19.2], [16, 25], [27, 19.2], [30, 20.75], [16, 28], [2, 20.75]], alpha: 0.3 }
  ];
  let ops = '';
  for (const { poly, alpha } of layers) {
    const c = pdfBlend(PDF_BLUE, alpha);
    ops += `${pdfNum(c[0])} ${pdfNum(c[1])} ${pdfNum(c[2])} rg `;
    poly.forEach(([lx, ly], i) => {
      ops += `${pdfNum(px(lx))} ${pdfNum(py(ly))} ${i === 0 ? 'm' : 'l'} `;
    });
    ops += 'h f ';
  }
  return ops;
}

function buildOfferPdf(d) {
  const W = 595, H = 842, PAD = 56, MAXW = W - PAD * 2;
  const DARK = [0.1098, 0.1059, 0.098];
  const CREAM = [0.9529, 0.9412, 0.9137];
  const DIM = [0.4784, 0.4627, 0.4275];
  const FAINT = [0.6588, 0.6431, 0.6039];
  const RULE = [0.8902, 0.8784, 0.8353];
  const esc = (s) => Array.from(pdfWinAnsiBytes(s), (b) => String.fromCharCode(b)).join('');
  const text = (x, y, str, { bold = false, size = 14, color = DARK, right = false } = {}) => {
    let tx = x;
    if (right) tx = x - pdfTextWidth(str, bold, size);
    return `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color.map(pdfNum).join(' ')} rg 1 0 0 1 ${pdfNum(tx)} ${pdfNum(y)} Tm (${esc(str)}) Tj ET\n`;
  };
  const rect = (x, y, w, h, color) => `${color.map(pdfNum).join(' ')} rg ${pdfNum(x)} ${pdfNum(y)} ${pdfNum(w)} ${pdfNum(h)} re f\n`;

  let ops = rect(0, 0, W, H, CREAM);

  // Kopfzeile: Logo + Wortmarke links, ANGEBOT + Datum rechts, Linie darunter
  ops += pdfLogoOps(PAD, H - 74, 26);
  ops += text(PAD + 36, H - 64, 'Schicht', { bold: true, size: 15 });
  ops += text(W - PAD, H - 60, 'ANGEBOT', { bold: true, size: 11, right: true });
  ops += text(W - PAD, H - 76, d.date, { size: 10, color: FAINT, right: true });
  ops += rect(PAD, H - 92, MAXW, 0.8, DARK);

  // Teil + Meta
  const partSize = pdfFitSize(d.part, true, 28, 17, MAXW);
  let y = H - 136;
  ops += text(PAD, y, d.part, { bold: true, size: partSize });
  y -= 24;
  const meta = [d.customer, d.date, `${d.quantity} ${d.quantity === 1 ? 'Stück' : 'Stücke'}`].filter(Boolean).join(' · ');
  ops += text(PAD, y, meta, { size: 12, color: DIM });

  // Kostenaufteilung als Tabelle
  const showSplit = d.showSplit && d.rows.some((r) => r.value !== '0,00 €');
  if (showSplit) {
    y -= 44;
    ops += text(PAD, y, 'KOSTENAUFTEILUNG', { bold: true, size: 10, color: FAINT });
    ops += text(W - PAD, y, 'BETRAG (EUR)', { bold: true, size: 10, color: FAINT, right: true });
    y -= 8;
    ops += rect(PAD, y, MAXW, 0.7, RULE);
    y -= 22;
    for (const row of d.rows) {
      ops += text(PAD + 6, y, row.label, { size: 12 });
      ops += text(W - PAD - 6, y, row.value, { size: 12, right: true });
      y -= 20;
      ops += rect(PAD, y, MAXW, 0.5, RULE);
    }
    y -= 24;
    ops += text(PAD + 6, y, 'Kosten gesamt', { bold: true, size: 12 });
    ops += text(W - PAD - 6, y, d.costs, { bold: true, size: 12, right: true });
  }

  // Gesamtpreis-Block unten
  const blockTop = 224, blockH = 104, blockBottom = blockTop - blockH;
  ops += rect(PAD, blockBottom, MAXW, blockH, DARK);
  ops += text(PAD + 24, blockTop - 34, 'GESAMTPREIS', { bold: true, size: 10, color: FAINT });
  ops += text(W - PAD - 24, blockTop - 34, d.perUnit + ' / Stück', { size: 11, color: FAINT, right: true });
  const totalSize = pdfFitSize(d.total, true, 40, 24, MAXW - 48);
  ops += text(PAD + 24, blockBottom + 26, d.total, { bold: true, size: totalSize, color: CREAM });

  // Fußzeile
  ops += rect(PAD, 64, MAXW, 0.7, RULE);
  ops += text(PAD, 48, 'Schicht · Kalkulation für 3D-Druck', { size: 9, color: FAINT });
  ops += text(W - PAD, 48, 'Alle Preise inkl. Material, Arbeit, Strom, Verschleiß und Verpackung.', { size: 9, color: FAINT, right: true });

  const streamBytes = Array.from(ops, (ch) => ch.charCodeAt(0) & 0xFF);

  const objects = [];
  objects.push(`<< /Type /Catalog /Pages 2 0 R >>`);
  objects.push(`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`);
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`);
  objects.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`);
  objects.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`);
  objects.push({ stream: streamBytes });

  const chunks = [];
  let pos = 0;
  const offsets = [0];
  const push = (bytes) => { chunks.push(bytes); pos += bytes.length; };
  const strBytes = (s) => Array.from(s, (ch) => ch.charCodeAt(0) & 0xFF);

  push(strBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
  objects.forEach((obj, i) => {
    offsets.push(pos);
    if (obj.stream) {
      push(strBytes(`${i + 1} 0 obj\n<< /Length ${obj.stream.length} >>\nstream\n`));
      push(obj.stream);
      push(strBytes('\nendstream\nendobj\n'));
    } else {
      push(strBytes(`${i + 1} 0 obj\n${obj}\nendobj\n`));
    }
  });

  const xrefPos = pos;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(strBytes(xref));
  push(strBytes(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`));

  return new Blob([new Uint8Array(chunks.flat())], { type: 'application/pdf' });
}
