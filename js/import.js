// Slicer-Datei-Import — rein lokal, kein Upload
// Liest Druckzeit und Filamentgewicht aus Gcode-Metadaten (PrusaSlicer, Bambu/Orca, Cura)
// und aus geslicten 3MF-Projekten (Bambu Studio, OrcaSlicer) per eingebautem ZIP-Entpacken.

function parseDurationToHours(s) {
  const tokens = String(s).matchAll(/(\d+(?:[.,]\d+)?)\s*(d|h|m|s)/gi);
  let hours = 0;
  let found = false;
  for (const t of tokens) {
    const v = parseFloat(String(t[1]).replace(',', '.'));
    if (!Number.isFinite(v)) continue;
    found = true;
    const unit = t[2].toLowerCase();
    if (unit === 'd') hours += v * 24;
    else if (unit === 'h') hours += v;
    else if (unit === 'm') hours += v / 60;
    else hours += v / 3600;
  }
  return found ? hours : null;
}

function sumNumberList(s) {
  const parts = String(s).split(/[,;]+/).map((p) => parseFloat(p.trim()));
  let sum = 0;
  let found = false;
  for (const p of parts) {
    if (Number.isFinite(p)) { sum += p; found = true; }
  }
  return found ? sum : null;
}

// Filamentgewicht aus Cura-Meterangabe: Länge × Querschnitt × Dichte
function metersToGrams(meters, density) {
  const volumeMm3 = meters * 1000 * Math.PI * Math.pow(1.75 / 2, 2);
  return (volumeMm3 * density) / 1000;
}

function parseGcodeText(text, density) {
  let hours = null;
  let grams = null;

  let m;
  const timeRe = /;\s*(?:estimated printing time[^=\n]*|model printing time|total estimated printing time)\s*[=:]\s*([^\n]+)/gi;
  while ((m = timeRe.exec(text)) !== null) {
    const h = parseDurationToHours(m[1]);
    if (h != null) hours = h;
  }

  const secondsRe = /;\s*TIME\s*:\s*(\d+(?:\.\d+)?)/gi;
  while ((m = secondsRe.exec(text)) !== null) {
    const h = parseFloat(m[1]) / 3600;
    if (Number.isFinite(h)) hours = h;
  }

  const gramsRe = /;\s*(?:filament used \[g\]|total filament weight \[g\]|total filament used \[g\]|model filament used \[g\])\s*[:=]\s*([0-9.,;\s]+)/gi;
  while ((m = gramsRe.exec(text)) !== null) {
    const g = sumNumberList(m[1]);
    if (g != null && g > 0) grams = g;
  }

  if (grams == null) {
    const metersRe = /;\s*filament used\s*:\s*([\d.,]+)\s*m/gi;
    while ((m = metersRe.exec(text)) !== null) {
      const meters = parseFloat(String(m[1]).replace(',', '.'));
      if (Number.isFinite(meters) && meters > 0) grams = metersToGrams(meters, density);
    }
  }

  return { hours, grams };
}

// --- Minimaler ZIP-Lesezugriff für 3MF (nur STORE/DEFLATE, kein ZIP64) ---

function zipEntries(buf) {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let eocd = -1;
  const minEocd = Math.max(0, u8.length - 22 - 65535);
  for (let i = u8.length - 22; i >= minEocd; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Keine gültige ZIP/3MF-Struktur gefunden.');
  const count = dv.getUint16(eocd + 10, true);
  let ptr = dv.getUint32(eocd + 16, true);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (ptr + 46 > u8.length || dv.getUint32(ptr, true) !== 0x02014b50) break;
    const method = dv.getUint16(ptr + 10, true);
    const compSize = dv.getUint32(ptr + 20, true);
    const nameLen = dv.getUint16(ptr + 28, true);
    const extraLen = dv.getUint16(ptr + 30, true);
    const commentLen = dv.getUint16(ptr + 32, true);
    const localOff = dv.getUint32(ptr + 42, true);
    const name = new TextDecoder().decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
    entries.push({ name, method, compSize, localOff });
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function zipReadText(buf, entry) {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  const off = entry.localOff;
  if (off + 30 > u8.length || dv.getUint32(off, true) !== 0x04034b50) {
    throw new Error('Ungültiger ZIP-Eintrag.');
  }
  const nameLen = dv.getUint16(off + 26, true);
  const extraLen = dv.getUint16(off + 28, true);
  const start = off + 30 + nameLen + extraLen;
  const data = u8.subarray(start, start + entry.compSize);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error('ZIP-Kompressionsverfahren nicht unterstützt.');
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Dieser Browser kann 3MF nicht entpacken — bitte Gcode verwenden.');
  }
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

async function parse3mfFile(buf, density) {
  const entries = zipEntries(buf);
  const plates = entries.filter((e) => /plate[^/]*\.gcode$/i.test(e.name));
  for (const plate of plates) {
    const text = await zipReadText(buf, plate);
    const r = parseGcodeText(text, density);
    if (r.hours != null || r.grams != null) return { ...r, source: plate.name };
  }
  return null;
}

// Ergebnis: { hours, grams, source } oder null; wirft bei unlesbarer Datei
async function parseSlicerFile(file, density) {
  const name = file.name || 'Datei';
  if (/\.3mf$/i.test(name)) {
    const buf = await file.arrayBuffer();
    const r = await parse3mfFile(buf, density);
    if (!r) {
      throw new Error('In dieser 3MF steckt keine Slicer-Schätzung (vermutlich nicht geslict). Bitte als Gcode exportieren.');
    }
    return { ...r, source: name };
  }
  const text = await file.text();
  const r = parseGcodeText(text, density);
  if (r.hours == null && r.grams == null) {
    throw new Error('Keine Druckzeit oder Filamentgewicht in der Datei gefunden.');
  }
  return { ...r, source: name };
}
