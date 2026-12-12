import { SaxesParser } from 'saxes';
import { Unzip, UnzipInflate, type UnzipFile } from 'fflate';
import { parseHealthTimestamp, type DayKey } from './dates';
import { PLAUSIBLE } from './shortcut';
import type { MetricKind } from './types';

/**
 * Reads the zip from Health app > profile > Export All Health Data, streaming, so multi-hundred-MB
 * exports never sit in memory whole. Runs in a Web Worker in the app.
 *
 * Combining rules (raw exports list the same activity once per device, e.g. iPhone and Apple Watch):
 *  - Totals (steps, exercise minutes, active energy, workouts): summed per source, then the single
 *    source with the highest total is kept. Marked as an estimate when more than one source existed.
 *  - Sleep and mindful minutes: time ranges from all sources are merged, so overlaps count once.
 *  - Resting heart rate, HRV and heart rate: the mean of that day's samples.
 *  - Water: summed across sources (apps rarely duplicate it).
 */

type SumKind = 'steps' | 'exerciseMin' | 'activeEnergyKcal' | 'workoutMin';
type MeanKind = 'restingHr' | 'hrvSdnnMs' | 'heartRateAvg';
type IntervalKind = 'sleepMin' | 'mindfulMin';

const QUANTITY_TYPES: Record<string, { kind: MetricKind; mode: 'sum' | 'mean' | 'sumAll' }> = {
  HKQuantityTypeIdentifierStepCount: { kind: 'steps', mode: 'sum' },
  HKQuantityTypeIdentifierAppleExerciseTime: { kind: 'exerciseMin', mode: 'sum' },
  HKQuantityTypeIdentifierActiveEnergyBurned: { kind: 'activeEnergyKcal', mode: 'sum' },
  HKQuantityTypeIdentifierRestingHeartRate: { kind: 'restingHr', mode: 'mean' },
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: { kind: 'hrvSdnnMs', mode: 'mean' },
  HKQuantityTypeIdentifierHeartRate: { kind: 'heartRateAvg', mode: 'mean' },
  HKQuantityTypeIdentifierDietaryWater: { kind: 'waterMl', mode: 'sumAll' },
};

const ASLEEP_VALUES = new Set([
  'HKCategoryValueSleepAnalysisAsleep',
  'HKCategoryValueSleepAnalysisAsleepUnspecified',
  'HKCategoryValueSleepAnalysisAsleepCore',
  'HKCategoryValueSleepAnalysisAsleepDeep',
  'HKCategoryValueSleepAnalysisAsleepREM',
]);

/** Converts to the app's unit, or returns null for a unit it does not know (the sample is skipped). */
function convert(kind: MetricKind, value: number, unit: string | undefined): number | null {
  const u = (unit ?? '').trim();
  switch (kind) {
    case 'steps':
      return u === 'count' || u === '' ? value : null;
    case 'exerciseMin':
    case 'workoutMin':
      if (u === 'min' || u === '') return value;
      if (u === 's') return value / 60;
      if (u === 'hr') return value * 60;
      return null;
    case 'activeEnergyKcal':
      if (u === 'kcal' || u === 'Cal') return value;
      if (u === 'kJ') return value / 4.184;
      if (u === 'cal') return value / 1000;
      return null;
    case 'restingHr':
    case 'heartRateAvg':
      return u === 'count/min' || u === '' ? value : null;
    case 'hrvSdnnMs':
      return u === 'ms' || u === '' ? value : null;
    case 'waterMl':
      if (u === 'mL' || u === 'ml') return value;
      if (u === 'L') return value * 1000;
      if (u === 'fl_oz_us') return value * 29.5735;
      if (u === 'fl_oz_imp') return value * 28.4131;
      if (u === 'cup_us') return value * 236.588;
      return null;
    default:
      return null;
  }
}

export interface ExportMetric {
  kind: MetricKind;
  day: DayKey;
  value: number;
  sourceName?: string;
  estimate: boolean;
  method?: string;
}

export interface ExportResult {
  metrics: ExportMetric[];
  recordsRead: number;
  recordsUsed: number;
  skippedUnknownUnit: number;
  firstDay?: DayKey;
  lastDay?: DayKey;
}

export class HealthExportAggregator {
  private sums = new Map<string, Map<string, number>>(); // kind|day -> source -> total
  private means = new Map<string, { total: number; n: number }>();
  private sumAll = new Map<string, number>();
  private intervals = new Map<string, [number, number][]>(); // kind|day -> [start,end] ms
  recordsRead = 0;
  recordsUsed = 0;
  skippedUnknownUnit = 0;

  onRecord(a: Record<string, string>): void {
    this.recordsRead++;
    const type = a.type ?? '';
    const q = QUANTITY_TYPES[type];
    if (q) {
      const start = parseHealthTimestamp(a.startDate ?? '');
      const raw = Number(a.value);
      if (!start || !Number.isFinite(raw)) return;
      const v = convert(q.kind, raw, a.unit);
      if (v === null) {
        this.skippedUnknownUnit++;
        return;
      }
      const key = `${q.kind}|${start.localDay}`;
      if (q.mode === 'sum') this.addSum(key, a.sourceName ?? 'Unknown source', v);
      else if (q.mode === 'mean') {
        const m = this.means.get(key) ?? { total: 0, n: 0 };
        m.total += v;
        m.n++;
        this.means.set(key, m);
      } else this.sumAll.set(key, (this.sumAll.get(key) ?? 0) + v);
      this.recordsUsed++;
      return;
    }
    if (type === 'HKCategoryTypeIdentifierSleepAnalysis' && ASLEEP_VALUES.has(a.value ?? '')) {
      // Sleep belongs to the day you woke up.
      this.addInterval('sleepMin', a, 'end');
    } else if (type === 'HKCategoryTypeIdentifierMindfulSession') {
      this.addInterval('mindfulMin', a, 'start');
    }
  }

  onWorkout(a: Record<string, string>): void {
    this.recordsRead++;
    const start = parseHealthTimestamp(a.startDate ?? '');
    const raw = Number(a.duration);
    if (!start || !Number.isFinite(raw)) return;
    const v = convert('workoutMin', raw, a.durationUnit);
    if (v === null) {
      this.skippedUnknownUnit++;
      return;
    }
    this.addSum(`workoutMin|${start.localDay}`, a.sourceName ?? 'Unknown source', v);
    this.recordsUsed++;
  }

  private addSum(key: string, source: string, v: number) {
    let bySource = this.sums.get(key);
    if (!bySource) this.sums.set(key, (bySource = new Map()));
    bySource.set(source, (bySource.get(source) ?? 0) + v);
  }

  private addInterval(kind: IntervalKind, a: Record<string, string>, dayFrom: 'start' | 'end') {
    const s = parseHealthTimestamp(a.startDate ?? '');
    const e = parseHealthTimestamp(a.endDate ?? '');
    if (!s || !e || e.instant <= s.instant) return;
    const day = dayFrom === 'end' ? e.localDay : s.localDay;
    const key = `${kind}|${day}`;
    let list = this.intervals.get(key);
    if (!list) this.intervals.set(key, (list = []));
    list.push([s.instant.getTime(), e.instant.getTime()]);
    this.recordsUsed++;
  }

  finish(): ExportResult {
    const metrics: ExportMetric[] = [];
    const push = (kind: MetricKind, day: string, value: number, extra: Partial<ExportMetric> = {}) => {
      const [lo, hi] = PLAUSIBLE[kind];
      if (value < lo || value > hi) return; // Implausible totals are dropped, never shown as measured.
      metrics.push({ kind, day, value: Math.round(value * 10) / 10, estimate: false, ...extra });
    };
    for (const [key, bySource] of this.sums) {
      const [kind, day] = key.split('|') as [SumKind, DayKey];
      let best: [string, number] = ['', -1];
      for (const entry of bySource) if (entry[1] > best[1]) best = entry;
      const multi = bySource.size > 1;
      push(kind, day, best[1], {
        sourceName: best[0],
        estimate: multi,
        method: multi ? `Highest of ${bySource.size} sources, to avoid counting the same activity twice` : undefined,
      });
    }
    for (const [key, m] of this.means) {
      const [kind, day] = key.split('|') as [MeanKind, DayKey];
      push(kind, day, m.total / m.n, {
        estimate: m.n > 1,
        method: m.n > 1 ? `Average of ${m.n} readings` : undefined,
      });
    }
    for (const [key, total] of this.sumAll) {
      const [kind, day] = key.split('|') as [MetricKind, DayKey];
      push(kind, day, total);
    }
    for (const [key, list] of this.intervals) {
      const [kind, day] = key.split('|') as [IntervalKind, DayKey];
      push(kind, day, mergedMinutes(list), list.length > 1 ? { method: 'Overlapping time counted once' } : {});
    }
    metrics.sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : x.kind < y.kind ? -1 : 1));
    return {
      metrics,
      recordsRead: this.recordsRead,
      recordsUsed: this.recordsUsed,
      skippedUnknownUnit: this.skippedUnknownUnit,
      firstDay: metrics[0]?.day,
      lastDay: metrics[metrics.length - 1]?.day,
    };
  }
}

/** Total minutes covered by a set of time ranges, with overlaps counted once. */
export function mergedMinutes(list: [number, number][]): number {
  const sorted = [...list].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curStart = -Infinity;
  let curEnd = -Infinity;
  for (const [s, e] of sorted) {
    if (s > curEnd) {
      if (curEnd > curStart) total += curEnd - curStart;
      curStart = s;
      curEnd = e;
    } else if (e > curEnd) curEnd = e;
  }
  if (curEnd > curStart) total += curEnd - curStart;
  return total / 60_000;
}

/** Feeds export.xml text to the aggregator. Returns a push function and a close function. */
export function createXmlFeeder(agg: HealthExportAggregator) {
  const parser = new SaxesParser({ xmlns: false, position: false });
  let error: Error | null = null;
  parser.on('opentag', (node) => {
    if (node.name === 'Record') agg.onRecord(node.attributes as Record<string, string>);
    else if (node.name === 'Workout') agg.onWorkout(node.attributes as Record<string, string>);
  });
  parser.on('error', (e) => {
    error = e;
  });
  return {
    write(text: string) {
      if (error) throw error;
      parser.write(text);
    },
    close() {
      parser.close();
      if (error) throw error;
    },
  };
}

export type Progress = (bytesRead: number, totalBytes: number) => void;

/** Streams a Health export zip (or a bare export.xml) and returns daily metrics. */
export async function parseHealthExport(file: Blob, onProgress?: Progress): Promise<ExportResult> {
  const agg = new HealthExportAggregator();
  const feeder = createXmlFeeder(agg);
  const decoder = new TextDecoder('utf-8');
  const total = file.size;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const isZip = head[0] === 0x50 && head[1] === 0x4b;

  let found = false;
  let pending: Promise<void> = Promise.resolve();
  let streamError: unknown = null;

  const feed = (chunk: Uint8Array, final: boolean) => {
    try {
      feeder.write(decoder.decode(chunk, { stream: !final }));
    } catch (e) {
      streamError = e;
    }
  };

  let unzip: Unzip | null = null;
  if (isZip) {
    unzip = new Unzip((f: UnzipFile) => {
      // export.xml (not export_cda.xml) holds the records.
      if (/(^|\/)export\.xml$/.test(f.name)) {
        found = true;
        f.ondata = (err, data, final) => {
          if (err) streamError = err;
          else feed(data, final);
        };
        f.start();
      }
    });
    unzip.register(UnzipInflate);
  }

  const reader = file.stream().getReader();
  let read = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    read += value.byteLength;
    if (unzip) unzip.push(value, false);
    else {
      found = true;
      feed(value, false);
    }
    if (streamError) throw streamError instanceof Error ? streamError : new Error(String(streamError));
    onProgress?.(read, total);
    // Let the event loop breathe so progress can be shown.
    pending = new Promise((r) => setTimeout(r, 0));
    await pending;
  }
  if (unzip) unzip.push(new Uint8Array(0), true);
  else feed(new Uint8Array(0), true);
  if (streamError) throw streamError instanceof Error ? streamError : new Error(String(streamError));
  if (!found) throw new Error('This file does not contain export.xml. Choose the zip from Health > Export All Health Data.');
  feeder.close();
  return agg.finish();
}
