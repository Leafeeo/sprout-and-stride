// Writes a synthetic Apple Health export zip that resembles ~2 years from an iPhone + Apple Watch.
// Usage: node scripts/make-big-export.mjs <out.zip> [days]
import { Zip, ZipDeflate, strToU8 } from 'fflate';
import { createWriteStream } from 'node:fs';
const out = process.argv[2] ?? '/tmp/big-export.zip';
const days = Number(process.argv[3] ?? 730);
const ws = createWriteStream(out);
let records = 0, xmlBytes = 0;
const zip = new Zip((err, chunk, final) => { if (err) throw err; ws.write(Buffer.from(chunk)); if (final) ws.end(() => console.log(JSON.stringify({ out, days, records, xmlMB: +(xmlBytes / 1e6).toFixed(1) }))); });
const file = new ZipDeflate('apple_health_export/export.xml', { level: 1 });
zip.add(file);
const push = (s, last = false) => { const u = strToU8(s); xmlBytes += u.length; file.push(u, last); };
push(`<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE HealthData [\n<!ELEMENT HealthData (ExportDate,Me,(Record|Workout)*)>\n]>\n<HealthData locale="en_US">\n <ExportDate value="2026-12-12 08:00:00 -0500"/>\n <Me HKCharacteristicTypeIdentifierDateOfBirth=""/>\n`);
const pad = (n) => String(n).padStart(2, '0');
const rec = (type, src, unit, v, d, h, m, m2 = m) => { records++; return ` <Record type="${type}" sourceName="${src}" sourceVersion="17.1" device="&lt;&lt;HKDevice: 0x0&gt;, name:Apple Watch&gt;" unit="${unit}" creationDate="${d} ${pad(h)}:${pad(m2)}:00 -0500" startDate="${d} ${pad(h)}:${pad(m)}:00 -0500" endDate="${d} ${pad(h)}:${pad(m2)}:00 -0500" value="${v}"/>\n`; };
const start = Date.UTC(2024, 11, 12);
for (let i = 0; i < days; i++) {
  const d = new Date(start + i * 864e5).toISOString().slice(0, 10);
  let s = '';
  for (let h = 7; h < 22; h++) for (let m = 0; m < 60; m += 6) {
    s += rec('HKQuantityTypeIdentifierStepCount', 'iPhone', 'count', 40 + ((h * m) % 90), d, h, m, m + 5);
    s += rec('HKQuantityTypeIdentifierStepCount', 'Apple Watch', 'count', 38 + ((h * m) % 85), d, h, m, m + 5);
    s += rec('HKQuantityTypeIdentifierActiveEnergyBurned', 'Apple Watch', 'Cal', 2.5, d, h, m, m + 5);
  }
  for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m += 5) s += rec('HKQuantityTypeIdentifierHeartRate', 'Apple Watch', 'count/min', 60 + ((h + m) % 30), d, h, m);
  s += rec('HKQuantityTypeIdentifierRestingHeartRate', 'Apple Watch', 'count/min', 56, d, 7, 0);
  s += rec('HKQuantityTypeIdentifierHeartRateVariabilitySDNN', 'Apple Watch', 'ms', 45, d, 3, 0);
  for (let m = 0; m < 30; m += 1) s += rec('HKQuantityTypeIdentifierAppleExerciseTime', 'Apple Watch', 'min', 1, d, 18, m, m);
  for (let h = 0; h < 6; h++) { records++; s += ` <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" sourceVersion="17.1" creationDate="${d} 07:00:00 -0500" startDate="${d} ${pad(h)}:00:00 -0500" endDate="${d} ${pad(h)}:55:00 -0500" value="HKCategoryValueSleepAnalysisAsleepCore"/>\n`; }
  push(s);
}
push('</HealthData>\n', true);
zip.end();
