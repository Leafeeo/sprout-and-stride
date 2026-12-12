/** A calendar day as YYYY-MM-DD. */
export type DayKey = string;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDayKey(s: unknown): s is DayKey {
  if (typeof s !== 'string' || !DAY_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** The calendar day of an instant as seen in a given IANA time zone (default: the device's). */
export function dayKeyOf(instant: Date, timeZone?: string): DayKey {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** Adds whole days to a day key using calendar arithmetic (unaffected by daylight saving). */
export function addDays(day: DayKey, n: number): DayKey {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/**
 * Parses an Apple Health export timestamp like "2024-03-10 23:15:00 -0500".
 * Returns the instant and the local calendar day as recorded (in the offset it was recorded with),
 * so a record keeps the day it happened on even after you travel.
 */
export function parseHealthTimestamp(s: string): { instant: Date; localDay: DayKey; offsetMinutes: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})\s*([+-])(\d{2}):?(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, se, sign, oh, om] = m;
  const offsetMinutes = (sign === '-' ? -1 : 1) * (Number(oh) * 60 + Number(om));
  const utcMs = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(se)) - offsetMinutes * 60_000;
  const localDay = `${y}-${mo}-${d}`;
  if (!isDayKey(localDay)) return null;
  return { instant: new Date(utcMs), localDay, offsetMinutes };
}
