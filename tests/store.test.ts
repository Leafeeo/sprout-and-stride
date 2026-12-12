import { describe, expect, it, beforeEach } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { openDB } from 'idb';
import { Store } from '../src/data/db';
import { decryptBackup, encryptBackup, WrongPassphraseError } from '../src/data/crypto';
import { buildExportZip, csvCell } from '../src/data/exportData';
import type { DailyMetric, LogRecord } from '../src/core/types';

let n = 0;
let name = '';
beforeEach(() => {
  name = `test-db-${++n}`;
});

const metric = (over: Partial<DailyMetric> = {}): DailyMetric => ({
  kind: 'steps',
  day: '2026-12-11',
  value: 8123,
  source: 'shortcut',
  estimate: false,
  importedAt: '2026-12-11T21:00:00Z',
  ...over,
});
const log = (over: Partial<LogRecord> = {}): LogRecord => ({
  id: 'l1',
  day: '2026-12-11',
  at: '2026-12-11T12:00:00Z',
  timeZone: 'America/New_York',
  entry: { type: 'note', text: 'Secret note about knee' },
  ...over,
});

describe('Store', () => {
  it('stores values encrypted: no health value or note text in the raw database', async () => {
    const s = await Store.open(name);
    await s.saveMetrics([metric()]);
    await s.addLog(log());
    await s.saveProfile({ name: 'Raptor', ageBand: '18-44' });
    s.close();
    const raw = await openDB(name);
    const dump = JSON.stringify(
      [await raw.getAll('metrics'), await raw.getAll('logs'), await raw.getAll('profile')],
      (_k, v) => (v instanceof ArrayBuffer ? Array.from(new Uint8Array(v)) : v),
    );
    raw.close();
    expect(dump).not.toContain('8123');
    expect(dump).not.toContain('Secret note');
    expect(dump).not.toContain('Raptor');
    const again = await Store.open(name);
    expect(await again.getProfile()).toEqual({ name: 'Raptor', ageBand: '18-44' });
    expect((await again.metricsForDays('2026-12-11', '2026-12-11'))[0]!.value).toBe(8123);
  });

  it('upserts metrics by kind, day and source so re-imports never duplicate', async () => {
    const s = await Store.open(name);
    await s.saveMetrics([metric({ value: 100 })]);
    await s.saveMetrics([metric({ value: 200 })]);
    await s.saveMetrics([metric({ value: 300, source: 'export' })]);
    const got = await s.metricsForDays('2026-12-01', '2026-12-31');
    expect(got.map((m) => [m.source, m.value]).sort()).toEqual([
      ['export', 300],
      ['shortcut', 200],
    ]);
  });

  it('keeps weight out of the general logs', async () => {
    const s = await Store.open(name);
    await expect(s.addLog(log({ entry: { type: 'weight', kg: 70 } }))).rejects.toThrow();
    await s.addBody({ id: 'b1', day: '2026-12-11', at: '2026-12-11T07:00:00Z', kg: 70 });
    expect(await s.logsForDays('2026-12-01', '2026-12-31')).toEqual([]);
    expect(await s.allBody()).toHaveLength(1);
  });

  it('exports every record type to JSON and CSV', async () => {
    const s = await Store.open(name);
    await s.saveMetrics([metric(), metric({ kind: 'sleepMin', value: 421 })]);
    await s.addLog(log());
    await s.addBody({ id: 'b1', day: '2026-12-11', at: '2026-12-11T07:00:00Z', kg: 70 });
    const files = unzipSync(buildExportZip(await s.dumpAll()));
    expect(Object.keys(files).sort()).toEqual([
      'sprout-export/README.txt',
      'sprout-export/all-data.json',
      'sprout-export/body-measurements.csv',
      'sprout-export/health-metrics.csv',
      'sprout-export/logs.csv',
      'sprout-export/profile.json',
    ]);
    const csv = strFromU8(files['sprout-export/health-metrics.csv']!);
    expect(csv.split('\r\n')).toHaveLength(4);
    expect(csv).toContain('2026-12-11,sleepMin,421,min,shortcut');
    const all = JSON.parse(strFromU8(files['sprout-export/all-data.json']!));
    expect(all.logs[0].entry.text).toBe('Secret note about knee');
  });

  it('escapes CSV cells and neutralises formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  });

  it('delete-everything removes the database and its key', async () => {
    const s = await Store.open(name);
    await s.saveMetrics([metric()]);
    await s.destroy();
    const fresh = await Store.open(name);
    expect(await fresh.metricCount()).toBe(0);
    expect(await fresh.getProfile()).toEqual({});
  });

  it('backs up and restores with the right passphrase only', async () => {
    const s = await Store.open(name);
    await s.saveMetrics([metric()]);
    await s.addLog(log());
    await s.saveProfile({ ageBand: '45-64' });
    const file = await encryptBackup(await s.dumpAll(), 'correct horse battery', 100_000);
    const text = JSON.stringify(file);
    expect(text).not.toContain('8123');
    expect(text).not.toContain('Secret note');
    await expect(decryptBackup(JSON.parse(text), 'wrong')).rejects.toBeInstanceOf(WrongPassphraseError);
    await expect(decryptBackup({ format: 'other' }, 'x')).rejects.toThrow(/not a Sprout/);
    const tampered = JSON.parse(text);
    const ct: string = tampered.data ?? tampered.ciphertext;
    const key = 'data' in tampered ? 'data' : 'ciphertext';
    tampered[key] = (ct[0] === 'A' ? 'B' : 'A') + ct.slice(1);
    await expect(decryptBackup(tampered, 'correct horse battery')).rejects.toThrow();
    const weak = JSON.parse(text); weak.kdf.iterations = 10;
    await expect(decryptBackup(weak, 'correct horse battery')).rejects.toThrow(/damaged/);
    await s.destroy();
    const restored = await Store.open(name);
    await restored.replaceAll(await decryptBackup(JSON.parse(text), 'correct horse battery'));
    expect((await restored.dumpAll()).logs[0]!.entry).toEqual({ type: 'note', text: 'Secret note about knee' });
    expect(await restored.getProfile()).toEqual({ ageBand: '45-64' });
  });
});
