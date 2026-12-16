// Slicer-Import (Gcode/3MF) — läuft komplett lokal, kein Upload.
// Global: parseSlicerFile(file, density) -> Promise<{ seconds?, grams? }>

function parseDurationToSeconds(str) {
  const re = /(\d+(?:[.,]\d+)?)\s*(d|h|m|s)/gi;
  let m, sec = 0, found = false;
  while ((m = re.exec(str))) {
    const v = parseFloat(String(m[1]).replace(',', '.'));
    const u = m[2].toLowerCase();
    if (u === 'd') sec += v * 86400;
    else if (u === 'h') sec += v * 3600;
    else if (u === 'm') sec += v * 60;
    else sec += v;
    found = true;
  }
  return found ? Math.round(sec) : null;
}

function sumNumbers(str) {
  const nums = String(str).match(/\d+(?:\.\d+)?/g);
  if (!nums) return null;
  return nums.reduce((a, v) => a + parseFloat(v), 0);
}

function parseGcodeText(text, density) {
  // Tolerant: optionale Leerzeichen vor dem Doppelpunkt, Wert endet am Semikolon
  // (Bambu/Orca schreiben "model printing time: X; total printing time: Y" in
  // EINE Zeile — der Wert darf deshalb nicht über das Semikolon hinaus laufen)
  const timeNormalRe = /;\s*estimated printing time \(normal mode\)\s*=\s*([^;\n]+)/i;
  const modelTimeRe = /;\s*model printing time\s*:\s*([^;\n]+)/i;
  const totalTimeRe = /;\s*total printing time\s*:\s*([^;\n]+)/i;
  const totalWeightRe = /;\s*total filament weight(?:\s*\[g\])?\s*:\s*([^;\n]+)/i;
  const filamentGRe = /;\s*filament used \[g\]\s*=\s*([^;\n]+)/i;
  const curaTimeRe = /;\s*TIME:\s*(\d+)\s*$/i;
  const curaFilRe = /;\s*Filament used:\s*([\d.]+)\s*m/i;

  // Getrennt gemerkt: die Gesamtzeit (Bambu/Orca) gewinnt immer — egal an
  // welcher Stelle der Datei sie steht; Modell-/Normalzeit nur als Fallback.
  let seconds = null, totalSeconds = null, grams = null, totalGrams = null, lengthM = null;
  const lines = text.split('\n');
  for (const line of lines) {
    let m;
    if ((m = line.match(timeNormalRe))) {
      const s = parseDurationToSeconds(m[1]);
      if (s != null) seconds = s;
    }
    if ((m = line.match(modelTimeRe))) {
      const s = parseDurationToSeconds(m[1]);
      if (s != null) seconds = s;
    }
    if ((m = line.match(totalTimeRe))) {
      const s = parseDurationToSeconds(m[1]);
      if (s != null) totalSeconds = s;
    }
    if ((m = line.match(totalWeightRe))) {
      const g = sumNumbers(m[1]);
      if (g != null) totalGrams = g;
    }
    if ((m = line.match(filamentGRe))) {
      const g = sumNumbers(m[1]);
      if (g != null) grams = g;
    }
    if ((m = line.match(curaTimeRe))) seconds = parseInt(m[1], 10);
    if ((m = line.match(curaFilRe))) lengthM = parseFloat(m[1]);
  }
  if (grams == null && lengthM != null) {
    // Cura-Fallback: Länge in m -> Volumen in mm³ -> g (Dichte g/cm³)
    grams = lengthM * 1000 * Math.PI * Math.pow(1.75 / 2, 2) * density / 1000;
  }
  return {
    seconds: totalSeconds != null ? totalSeconds : seconds,
    grams: totalGrams != null ? totalGrams : grams
  };
}

function findEocd(bytes) {
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return i;
  }
  return -1;
}

function readZipCentralDirectory(bytes) {
  const eocd = findEocd(bytes);
  if (eocd < 0) throw new Error('Keine gültige 3MF-/ZIP-Datei erkannt.');
  const u16 = (o) => bytes[o] | (bytes[o + 1] << 8);
  const u32 = (o) => (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0;
  const count = u16(eocd + 10);
  let off = u32(eocd + 16);
  const entries = [];
  const decoder = new TextDecoder('utf-8', { fatal: false });
  for (let n = 0; n < count; n++) {
    if (!(bytes[off] === 0x50 && bytes[off + 1] === 0x4b && bytes[off + 2] === 0x01 && bytes[off + 3] === 0x02)) break;
    entries.push({
      method: u16(off + 10),
      compSize: u32(off + 20),
      nameLen: u16(off + 28),
      extraLen: u16(off + 30),
      commentLen: u16(off + 32),
      localOff: u32(off + 42),
      name: decoder.decode(bytes.subarray(off + 46, off + 46 + u16(off + 28)))
    });
    off += 46 + u16(off + 28) + u16(off + 30) + u16(off + 32);
  }
  return entries;
}

async function extractZipEntry(bytes, entry) {
  const lo = entry.localOff;
  if (!(bytes[lo] === 0x50 && bytes[lo + 1] === 0x4b && bytes[lo + 2] === 0x03 && bytes[lo + 3] === 0x04)) {
    throw new Error('Beschädigter ZIP-Eintrag: ' + entry.name);
  }
  const nameLen = bytes[lo + 26] | (bytes[lo + 27] << 8);
  const extraLen = bytes[lo + 28] | (bytes[lo + 29] << 8);
  const start = lo + 30 + nameLen + extraLen;
  const comp = bytes.subarray(start, start + entry.compSize);
  if (entry.method === 0) return comp;
  if (entry.method === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('3MF-Entpacken wird von diesem Browser nicht unterstützt.');
    }
    const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error('Nicht unterstütztes ZIP-Kompressionsverfahren in der 3MF.');
}

async function parseSlicerFile(file, density) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  const results = [];

  if (isZip) {
    const entries = readZipCentralDirectory(bytes);
    const gcodeEntries = entries.filter((e) => /(^|\/)plate[^/]*\.gcode$/i.test(e.name));
    if (!gcodeEntries.length) {
      throw new Error('Keine Slicer-Daten in der 3MF gefunden — die Datei ist vermutlich nicht geslict, bitte Gcode exportieren.');
    }
    for (const entry of gcodeEntries) {
      const data = await extractZipEntry(bytes, entry);
      const text = new TextDecoder('utf-8', { fatal: false }).decode(data);
      results.push(parseGcodeText(text, density));
    }
  } else {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    results.push(parseGcodeText(text, density));
  }

  // Bei mehreren Platten: die mit dem größten Filamentverbrauch (Fallback: längste Zeit)
  let best = null;
  for (const r of results) {
    if (r.seconds == null && r.grams == null) continue;
    if (!best || ((r.grams || 0) > (best.grams || 0))) best = r;
  }
  if (!best) {
    throw new Error('Keine Druckzeit oder Filamentgewicht gefunden — die Datei ist vermutlich nicht geslict, bitte Gcode exportieren.');
  }
  return best;
}
