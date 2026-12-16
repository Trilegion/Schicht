// Minimaler PDF-Generator für das Angebot — ohne Abhängigkeiten
// Erzeugt eine einseitige A4-Datei (PDF 1.4, Helvetica, WinAnsi-Encoding).

function pdfEscapeText(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function pdfBytes(str) {
  const u8 = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code === 0x20AC) code = 0x80;
    else if (code === 0x202F || code === 0x2007) code = 0xA0;
    else if (code > 255) code = 0x3F;
    u8[i] = code;
  }
  return u8;
}

// Grobe Breitenschätzung für Helvetica (reicht für rechtsbündige Werte)
function pdfTextWidth(text, bold, size) {
  return size * (bold ? 0.56 : 0.52) * String(text).length;
}

function pdfFitSize(text, bold, startSize, minSize, maxWidth) {
  let size = startSize;
  while (size > minSize && pdfTextWidth(text, bold, size) > maxWidth) size -= 1;
  return size;
}

function buildOfferPdf(d) {
  const W = 595;
  const H = 842;
  const pad = 56;
  const maxTextW = W - pad * 2 - 48;

  const ink = '0.11 0.106 0.098';
  const gray = '0.478 0.463 0.427';
  const faint = '0.604 0.588 0.549';
  const paper = '0.953 0.941 0.914';

  let cs = `${paper} rg 0 0 ${W} ${H} re f\n`;

  function text(x, yCss, size, bold, color, s, alignRight) {
    const w = pdfTextWidth(s, bold, size);
    const xx = alignRight ? W - pad - w : x;
    const yy = H - yCss;
    cs += `${color} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${xx.toFixed(2)} ${yy.toFixed(2)} Td (${pdfEscapeText(s)}) Tj ET\n`;
  }

  let y = 96;
  const partSize = pdfFitSize(d.part, true, 26, 15, maxTextW);
  text(pad, y, partSize, true, ink, d.part);

  y += 28;
  const meta = [d.customer, d.date, `${d.quantity} ${d.quantity === 1 ? 'Stück' : 'Stücke'}`].filter(Boolean).join(' · ');
  text(pad, y, 10.5, false, gray, meta);

  const showSplit = d.showSplit && d.rows.some((r) => r.value !== '0,00 €');
  y += 44;
  if (showSplit) {
    text(pad, y, 9, true, gray, 'KOSTENAUFTEILUNG');
    text(W - pad, y, 10.5, false, ink, d.totalCosts, true);
    y += 26;
    d.rows.forEach((row) => {
      text(pad + 6, y, 11, false, ink, row.label);
      text(W - pad, y, 11, false, ink, row.value, true);
      y += 22;
    });
    y += 20;
  }

  text(pad, y, 9, true, gray, 'GESAMTPREIS');
  y += 42;
  const totalSize = pdfFitSize(d.total, true, 42, 26, maxTextW);
  text(pad, y, totalSize, true, ink, d.total);
  y += 26;
  text(pad, y, 11, false, gray, `${d.perUnit} / Stück`);

  // Fußzeile
  const footY = H - 34;
  text(pad, footY, 9, false, faint, 'Schicht · Kalkulation für 3D-Druck');

  const wordmark = 'Schicht';
  const wordW = pdfTextWidth(wordmark, true, 14);
  const logoSize = 22;
  const logoX = W - pad - wordW - logoSize - 10;
  const logoTopCss = H - 56;
  const s = logoSize / 32;

  function tri(pts, color) {
    const coords = pts.map((p, i) =>
      `${(logoX + p[0] * s).toFixed(2)} ${(H - logoTopCss + (32 - p[1]) * s).toFixed(2)} ${i === 0 ? 'm' : 'l'}`
    ).join(' ');
    cs += `${color} rg ${coords} f\n`;
  }
  tri([[16, 2], [30, 9.5], [16, 17], [2, 9.5]], '0.357 0.576 1');
  tri([[5, 13.2], [16, 19], [27, 13.2], [30, 14.75], [16, 22], [2, 14.75]], '0.58 0.714 0.965');
  tri([[5, 19.2], [16, 25], [27, 19.2], [30, 20.75], [16, 28], [2, 20.75]], '0.773 0.831 0.941');
  text(W - pad, footY + 2, 14, true, ink, wordmark, true);

  const objs = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objs[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`;
  objs[4] = `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`;
  objs[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[6] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  let out = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i < objs.length; i++) {
    offsets[i] = out.length;
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xrefPos = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return pdfBytes(out);
}
