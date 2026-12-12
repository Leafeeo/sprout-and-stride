import { strToU8, zipSync } from 'fflate';
import type { AllData } from './db';
import { METRIC_META } from '../core/types';

export function csvCell(v: unknown): string {
  if (v === undefined || v === null) return '';
  const s = String(v);
  // Neutralise spreadsheet formula injection and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** All data in open formats: one JSON file with everything, plus a CSV per record type. */
export function buildExportZip(data: AllData, now = new Date()): Uint8Array {
  const metrics = toCsv(
    ['day', 'metric', 'value', 'unit', 'source', 'source_name', 'estimate', 'method', 'imported_at'],
    data.metrics
      .slice()
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind < b.kind ? -1 : 1))
      .map((m) => [m.day, m.kind, m.value, METRIC_META[m.kind].unit, m.source, m.sourceName, m.estimate, m.method, m.importedAt]),
  );
  const logs = toCsv(
    ['day', 'time', 'time_zone', 'type', 'details'],
    data.logs.map((l) => {
      const { type, ...rest } = l.entry;
      return [l.day, l.at, l.timeZone, type, JSON.stringify(rest)];
    }),
  );
  const body = toCsv(['day', 'time', 'weight_kg'], data.body.map((b) => [b.day, b.at, b.kg]));
  const files: Record<string, Uint8Array> = {
    'sprout-export/all-data.json': strToU8(JSON.stringify({ exportedAt: now.toISOString(), format: 'sprout-and-stride-export', version: 1, ...data }, null, 2)),
    'sprout-export/health-metrics.csv': strToU8(metrics),
    'sprout-export/logs.csv': strToU8(logs),
    'sprout-export/profile.json': strToU8(JSON.stringify(data.profile, null, 2)),
    'sprout-export/README.txt': strToU8(
      'Exported from Sprout & Stride. all-data.json has everything; the CSV files have one row per record and open in any spreadsheet.\r\n',
    ),
  };
  if (data.body.length > 0) files['sprout-export/body-measurements.csv'] = strToU8(body);
  return zipSync(files);
}
