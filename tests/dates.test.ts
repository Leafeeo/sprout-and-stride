import { describe, expect, it } from 'vitest';
import { addDays, dayKeyOf, isDayKey, parseHealthTimestamp } from '../src/core/dates';

describe('dates', () => {
  it('validates day keys', () => {
    expect(isDayKey('2026-02-28')).toBe(true);
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('12/12/2026')).toBe(false);
  });
  it('gives the local day in a time zone', () => {
    const instant = new Date('2026-12-12T03:30:00Z');
    expect(dayKeyOf(instant, 'America/New_York')).toBe('2026-12-11');
    expect(dayKeyOf(instant, 'Asia/Tokyo')).toBe('2026-12-12');
  });
  it('adds days across daylight saving changes', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('parses Health export timestamps keeping the recorded local day', () => {
    const p = parseHealthTimestamp('2026-03-10 23:15:00 -0500')!;
    expect(p.localDay).toBe('2026-03-10');
    expect(p.instant.toISOString()).toBe('2026-03-11T04:15:00.000Z');
    expect(parseHealthTimestamp('nonsense')).toBeNull();
  });
});
