import { dayKeyOf } from './core/dates';
import { decodeShortcutHash, parseShortcutPayload, type ShortcutImport } from './core/shortcut';
import type { DailyMetric, MetricKind } from './core/types';
import type { Store } from './data/db';

export const DEFAULT_SHORTCUT_NAME = 'Sprout Health Sync';
export const LAST_SHORTCUT_IMPORT = 'lastShortcutImportAt';
export const LAST_EXPORT_IMPORT = 'lastExportImportAt';

export type HashImportResult =
  | { kind: 'none' }
  | { kind: 'error'; message: string }
  | { kind: 'ok'; import: ShortcutImport; saved: number };

/**
 * Reads Health data the Shortcut put after '#', saves it, then removes it from the address bar
 * so it is not kept in browser history.
 */
export async function importFromHash(store: Store, hash: string, now = new Date()): Promise<HashImportResult> {
  const raw = decodeShortcutHash(hash);
  if (raw === null) return { kind: 'none' };
  const parsed = parseShortcutPayload(raw, dayKeyOf(now));
  if ('error' in parsed) return { kind: 'error', message: parsed.error };
  const metrics: DailyMetric[] = (Object.entries(parsed.values) as [MetricKind, number][]).map(([kind, value]) => ({
    kind,
    day: parsed.day,
    value,
    source: 'shortcut',
    sourceName: 'Apple Health via Shortcut',
    // The Shortcut adds up every "asleep" sample, so overlapping sleep apps can count twice.
    estimate: kind === 'sleepMin',
    method: kind === 'sleepMin' ? 'Sum of asleep samples sent by the Shortcut' : undefined,
    importedAt: now.toISOString(),
  }));
  await store.saveMetrics(metrics);
  if (metrics.length > 0) await store.setMeta(LAST_SHORTCUT_IMPORT, now.toISOString());
  return { kind: 'ok', import: parsed, saved: metrics.length };
}

export function clearHashFromAddressBar(): void {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

/** Opens the Shortcuts app and runs the sync Shortcut, which reopens this app with fresh data. */
export function runShortcutUrl(name: string): string {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}`;
}

/** Picks the value to show for a day: the Shortcut's (fresher, from Apple Health's own de-duplication) over the export's. */
export function bestMetric(list: DailyMetric[], kind: MetricKind, day: string): DailyMetric | undefined {
  const matches = list.filter((m) => m.kind === kind && m.day === day);
  return matches.find((m) => m.source === 'shortcut') ?? matches.find((m) => m.source === 'export');
}
