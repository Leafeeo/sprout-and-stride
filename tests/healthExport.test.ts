import { describe, expect, it } from 'vitest';
import { mergedMinutes, parseHealthExport } from '../src/core/healthExport';
import { exportXml, exportZip, rec, workout } from './fixtures/makeExport';

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';

function body(): string {
  let b = '';
  // Steps from iPhone and Watch for the same walk on Dec 10: must not be added together.
  b += rec(STEPS, 'Raptor’s iPhone', 'count', '3000', '2026-12-10 09:00:00 -0500', '2026-12-10 09:30:00 -0500');
  b += rec(STEPS, 'Raptor’s iPhone', 'count', '1000', '2026-12-10 18:00:00 -0500', '2026-12-10 18:10:00 -0500');
  b += rec(STEPS, 'Apple Watch', 'count', '3500', '2026-12-10 09:00:00 -0500', '2026-12-10 09:30:00 -0500');
  // Dec 11 only one source.
  b += rec(STEPS, 'Apple Watch', 'count', '2500', '2026-12-11 12:00:00 -0500', '2026-12-11 12:30:00 -0500');
  // Sleep night of Dec 10 → 11, Core then REM overlapping a duplicate from another app, plus InBed (ignored).
  b += rec(SLEEP, 'Apple Watch', null, 'HKCategoryValueSleepAnalysisInBed', '2026-12-10 22:30:00 -0500', '2026-12-11 06:30:00 -0500');
  b += rec(SLEEP, 'Apple Watch', null, 'HKCategoryValueSleepAnalysisAsleepCore', '2026-12-10 23:00:00 -0500', '2026-12-11 03:00:00 -0500');
  b += rec(SLEEP, 'Apple Watch', null, 'HKCategoryValueSleepAnalysisAsleepREM', '2026-12-11 03:00:00 -0500', '2026-12-11 06:00:00 -0500');
  b += rec(SLEEP, 'Sleep App', null, 'HKCategoryValueSleepAnalysisAsleepUnspecified', '2026-12-11 02:00:00 -0500', '2026-12-11 06:15:00 -0500');
  // Resting HR two readings, HRV one, water in litres and fl oz, an unknown unit.
  b += rec('HKQuantityTypeIdentifierRestingHeartRate', 'Apple Watch', 'count/min', '56', '2026-12-11 07:00:00 -0500');
  b += rec('HKQuantityTypeIdentifierRestingHeartRate', 'Apple Watch', 'count/min', '60', '2026-12-11 19:00:00 -0500');
  b += rec('HKQuantityTypeIdentifierHeartRateVariabilitySDNN', 'Apple Watch', 'ms', '42.5', '2026-12-11 03:00:00 -0500');
  b += rec('HKQuantityTypeIdentifierDietaryWater', 'Water App', 'L', '0.5', '2026-12-11 10:00:00 -0500');
  b += rec('HKQuantityTypeIdentifierDietaryWater', 'Other App', 'fl_oz_us', '8', '2026-12-11 14:00:00 -0500');
  b += rec('HKQuantityTypeIdentifierDietaryWater', 'Odd App', 'gallon_weird', '1', '2026-12-11 14:00:00 -0500');
  // Mindful session.
  b += rec('HKCategoryTypeIdentifierMindfulSession', 'Breathe', null, 'HKCategoryValueNotApplicable', '2026-12-11 20:00:00 -0500', '2026-12-11 20:05:00 -0500');
  // Workout recorded in Tokyo time: keeps its own local day.
  b += workout('Apple Watch', 30, '2026-12-12 07:00:00 +0900');
  // Implausible value is dropped.
  b += rec('HKQuantityTypeIdentifierRestingHeartRate', 'Bad App', 'count/min', '500', '2026-12-09 07:00:00 -0500');
  return b;
}

const find = (r: Awaited<ReturnType<typeof parseHealthExport>>, kind: string, day: string) =>
  r.metrics.find((m) => m.kind === kind && m.day === day);

describe('parseHealthExport', () => {
  it('reads a zipped export with correct combining rules', async () => {
    const zip = exportZip(exportXml(body()));
    const r = await parseHealthExport(new Blob([zip as BlobPart]));
    expect(find(r, 'steps', '2026-12-10')).toMatchObject({ value: 4000, sourceName: 'Raptor’s iPhone', estimate: true });
    expect(find(r, 'steps', '2026-12-11')).toMatchObject({ value: 2500, estimate: false });
    // 23:00 → 06:15 merged = 435 minutes; InBed ignored; attributed to wake day.
    expect(find(r, 'sleepMin', '2026-12-11')!.value).toBe(435);
    expect(find(r, 'sleepMin', '2026-12-10')).toBeUndefined();
    expect(find(r, 'restingHr', '2026-12-11')).toMatchObject({ value: 58, estimate: true });
    expect(find(r, 'hrvSdnnMs', '2026-12-11')!.value).toBe(42.5);
    expect(find(r, 'waterMl', '2026-12-11')!.value).toBeCloseTo(736.6, 1);
    expect(find(r, 'mindfulMin', '2026-12-11')!.value).toBe(5);
    expect(find(r, 'workoutMin', '2026-12-12')!.value).toBe(30);
    expect(find(r, 'restingHr', '2026-12-09')).toBeUndefined();
    expect(r.skippedUnknownUnit).toBe(1);
    expect(r.firstDay).toBe('2026-12-10');
    expect(r.lastDay).toBe('2026-12-12');
  });

  it('reads a bare export.xml too', async () => {
    const r = await parseHealthExport(new Blob([exportXml(body())]));
    expect(find(r, 'steps', '2026-12-11')!.value).toBe(2500);
  });

  it('rejects a zip without export.xml', async () => {
    const { zipSync, strToU8 } = await import('fflate');
    const zip = zipSync({ 'notes.txt': strToU8('hello') });
    await expect(parseHealthExport(new Blob([zip as BlobPart]))).rejects.toThrow(/export\.xml/);
  });

  it('rejects broken XML', async () => {
    await expect(parseHealthExport(new Blob(['<HealthData><Record type="x"'.repeat(3) + '</Oops>']))).rejects.toThrow();
  });
});

describe('mergedMinutes', () => {
  it('counts overlaps once and separate ranges separately', () => {
    const m = 60_000;
    expect(mergedMinutes([[0, 10 * m], [5 * m, 20 * m], [30 * m, 40 * m]])).toBe(30);
    expect(mergedMinutes([])).toBe(0);
  });
});
