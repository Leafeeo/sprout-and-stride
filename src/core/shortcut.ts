import { isDayKey, type DayKey } from './dates';
import type { MetricKind } from './types';

/**
 * The Shortcut opens the app at  <app url>#hs=<URL-encoded JSON>.
 * The part after '#' is never sent to any server; the app reads it locally and then clears it.
 *
 * Payload version 1 (built with a Dictionary action in Shortcuts):
 *   { "v": 1, "day": "2026-12-12", "steps": 8123, "sleepMin": 421, "restingHr": 58, ... }
 * Every field except "v" is optional. Shortcuts may send numbers as text, with thousands
 * separators, decimal commas or trailing units ("62 count/min"); the parser accepts those.
 */

export const SHORTCUT_PARAM = 'hs';
export const SHORTCUT_PAYLOAD_VERSION = 1;

/** Accepted field names, including friendly aliases, mapped to metric kinds and unit conversions. */
const FIELDS: Record<string, { kind: MetricKind; factor?: number }> = {
  steps: { kind: 'steps' },
  exerciseMin: { kind: 'exerciseMin' },
  exerciseMinutes: { kind: 'exerciseMin' },
  workoutMin: { kind: 'workoutMin' },
  workoutMinutes: { kind: 'workoutMin' },
  sleepMin: { kind: 'sleepMin' },
  sleepMinutes: { kind: 'sleepMin' },
  sleepHours: { kind: 'sleepMin', factor: 60 },
  sleepSec: { kind: 'sleepMin', factor: 1 / 60 },
  restingHr: { kind: 'restingHr' },
  restingHeartRate: { kind: 'restingHr' },
  hrv: { kind: 'hrvSdnnMs' },
  hrvMs: { kind: 'hrvSdnnMs' },
  hrAvg: { kind: 'heartRateAvg' },
  heartRateAvg: { kind: 'heartRateAvg' },
  mindfulMin: { kind: 'mindfulMin' },
  mindfulMinutes: { kind: 'mindfulMin' },
  waterMl: { kind: 'waterMl' },
  waterL: { kind: 'waterMl', factor: 1000 },
  activeKcal: { kind: 'activeEnergyKcal' },
  activeEnergyKcal: { kind: 'activeEnergyKcal' },
};

/** Plausible ranges; values outside are rejected rather than stored as if measured. */
export const PLAUSIBLE: Record<MetricKind, [number, number]> = {
  steps: [0, 100_000],
  exerciseMin: [0, 1_440],
  workoutMin: [0, 1_440],
  sleepMin: [0, 1_440],
  restingHr: [25, 200],
  hrvSdnnMs: [1, 300],
  heartRateAvg: [25, 230],
  mindfulMin: [0, 1_440],
  waterMl: [0, 15_000],
  activeEnergyKcal: [0, 10_000],
};

export interface ShortcutImport {
  day: DayKey;
  /** True when the payload had no usable day and the device's today was used. */
  dayAssumed: boolean;
  values: Partial<Record<MetricKind, number>>;
  warnings: string[];
}

/** Parses "8,123", "8 123", "7,5", "62 count/min", "1.234,5" and plain numbers. Returns null when not a number. */
export function parseLooseNumber(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/ | /g, ' ');
  const m = /^-?[\d.,' ]*\d/.exec(s);
  if (!m) return null;
  s = m[0].replace(/[ ']/g, '');
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    // Whichever separator comes last is the decimal point.
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    // "8,123" or "12,345,678" are thousands; "7,5" or "7,25" are decimals.
    s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot >= 0 && /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function decodeShortcutHash(hash: string): string | null {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  for (const part of h.split('&')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq) === SHORTCUT_PARAM) {
      try {
        return decodeURIComponent(part.slice(eq + 1).replace(/\+/g, '%20'));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function parseShortcutPayload(raw: string, today: DayKey): ShortcutImport | { error: string } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { error: 'The Shortcut sent data the app could not read. Check that its last action is "Get dictionary from input" followed by "URL Encode".' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: 'The Shortcut data was empty.' };
  const obj = data as Record<string, unknown>;
  const version = parseLooseNumber(obj.v ?? obj.version);
  if (version === null) return { error: 'The Shortcut data has no version. Please rebuild the Shortcut from the current setup guide.' };
  if (version > SHORTCUT_PAYLOAD_VERSION) return { error: 'This Shortcut is newer than the app. Reload the app to update it.' };

  const warnings: string[] = [];
  let day: DayKey = today;
  let dayAssumed = true;
  const rawDay = typeof obj.day === 'string' ? obj.day.trim() : typeof obj.date === 'string' ? obj.date.trim() : undefined;
  if (rawDay && isDayKey(rawDay)) {
    day = rawDay;
    dayAssumed = false;
  } else if (rawDay) {
    warnings.push(`The date "${rawDay}" was not in YYYY-MM-DD form, so today was used.`);
  }

  const values: Partial<Record<MetricKind, number>> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === 'v' || key === 'version' || key === 'day' || key === 'date') continue;
    const field = FIELDS[key];
    if (!field) {
      warnings.push(`Ignored unknown field "${key}".`);
      continue;
    }
    if (value === '' || value === null || value === undefined) continue; // Shortcuts sends empty text when there are no samples.
    const n = parseLooseNumber(value);
    if (n === null) {
      warnings.push(`"${key}" was not a number and was skipped.`);
      continue;
    }
    const converted = n * (field.factor ?? 1);
    const [lo, hi] = PLAUSIBLE[field.kind];
    if (converted < lo || converted > hi) {
      warnings.push(`"${key}" = ${n} is outside the plausible range and was not saved.`);
      continue;
    }
    values[field.kind] = Math.round(converted * 10) / 10;
  }
  if (Object.keys(values).length === 0) warnings.push('No health values were included. Check the Shortcut has permission to read Health data.');
  return { day, dayAssumed, values, warnings };
}
