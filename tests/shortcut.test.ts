import { describe, expect, it } from 'vitest';
import { decodeShortcutHash, parseLooseNumber, parseShortcutPayload } from '../src/core/shortcut';

describe('parseLooseNumber', () => {
  it.each([
    [8123, 8123],
    ['8123', 8123],
    ['8,123', 8123],
    ['8 123', 8123],
    ['8 123', 8123],
    ['7,5', 7.5],
    ['7.5', 7.5],
    ['1.234,5', 1234.5],
    ['1,234.5', 1234.5],
    ['62 count/min', 62],
    ['1.234.567', 1234567],
  ])('%s → %s', (input, out) => expect(parseLooseNumber(input)).toBe(out));
  it('rejects non-numbers', () => {
    expect(parseLooseNumber('abc')).toBeNull();
    expect(parseLooseNumber(undefined)).toBeNull();
    expect(parseLooseNumber(NaN)).toBeNull();
  });
});

describe('Shortcut payload', () => {
  const today = '2026-12-12';
  it('reads a typical payload', () => {
    const r = parseShortcutPayload(
      JSON.stringify({ v: 1, day: '2026-12-11', steps: '8,123', sleepHours: '7,5', restingHr: '58 count/min', hrv: 41.2 }),
      today,
    );
    expect(r).toEqual({
      day: '2026-12-11',
      dayAssumed: false,
      values: { steps: 8123, sleepMin: 450, restingHr: 58, hrvSdnnMs: 41.2 },
      warnings: [],
    });
  });
  it('uses today and warns when the day is malformed', () => {
    const r = parseShortcutPayload(JSON.stringify({ v: '1', day: 'Dec 11', steps: 10 }), today);
    if ('error' in r) throw new Error(r.error);
    expect(r.day).toBe(today);
    expect(r.warnings[0]).toMatch(/YYYY-MM-DD/);
  });
  it('skips empty values (no samples) quietly', () => {
    const r = parseShortcutPayload(JSON.stringify({ v: 1, day: today, hrv: '', steps: 5 }), today);
    if ('error' in r) throw new Error(r.error);
    expect(r.values).toEqual({ steps: 5 });
    expect(r.warnings).toEqual([]);
  });
  it('rejects implausible values instead of storing them', () => {
    const r = parseShortcutPayload(JSON.stringify({ v: 1, restingHr: 400, steps: -5 }), today);
    if ('error' in r) throw new Error(r.error);
    expect(r.values).toEqual({});
    expect(r.warnings.join(' ')).toMatch(/plausible/);
  });
  it('errors on malformed JSON, missing or future versions', () => {
    expect(parseShortcutPayload('{oops', today)).toHaveProperty('error');
    expect(parseShortcutPayload('{"steps":1}', today)).toHaveProperty('error');
    expect(parseShortcutPayload('{"v":2}', today)).toHaveProperty('error');
    expect(parseShortcutPayload('[1,2]', today)).toHaveProperty('error');
  });
  it('decodes the hash parameter', () => {
    const json = JSON.stringify({ v: 1, steps: 5 });
    expect(decodeShortcutHash('#hs=' + encodeURIComponent(json))).toBe(json);
    expect(decodeShortcutHash('#other=1&hs=' + encodeURIComponent(json))).toBe(json);
    expect(decodeShortcutHash('#nothing')).toBeNull();
    expect(decodeShortcutHash('#hs=%E0%A4%A')).toBeNull();
  });
});
