import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../state';
import { addDays, dayKeyOf } from '../core/dates';
import type { ExportResult } from '../core/healthExport';
import { METRIC_META, type DailyMetric, type MetricKind } from '../core/types';
import { bestMetric, DEFAULT_SHORTCUT_NAME, LAST_EXPORT_IMPORT, LAST_SHORTCUT_IMPORT, runShortcutUrl } from '../healthSync';
import { formatMinutes, formatRelative } from './common';
import { ShortcutGuide } from './ShortcutGuide';

const SHOWN: MetricKind[] = ['steps', 'exerciseMin', 'sleepMin', 'restingHr', 'hrvSdnnMs', 'mindfulMin', 'waterMl'];

export function DataScreen() {
  const { store, profile, version, bump, toast } = useApp();
  const [metrics, setMetrics] = useState<DailyMetric[]>([]);
  const [lastShortcut, setLastShortcut] = useState<string>();
  const [lastExport, setLastExport] = useState<string>();
  const [showGuide, setShowGuide] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [exportSummary, setExportSummary] = useState<string>();
  const today = dayKeyOf(new Date());
  const appUrl = location.origin + location.pathname;
  const shortcutName = profile.shortcutName ?? DEFAULT_SHORTCUT_NAME;

  useEffect(() => {
    void (async () => {
      setMetrics(await store.metricsForDays(addDays(today, -6), today));
      setLastShortcut(await store.getMeta<string>(LAST_SHORTCUT_IMPORT));
      setLastExport(await store.getMeta<string>(LAST_EXPORT_IMPORT));
    })();
  }, [version]);

  const importExport = (file: File) => {
    setProgress(0);
    setExportSummary(undefined);
    const worker = new Worker(new URL('../workers/exportWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = async (e: MessageEvent) => {
      const msg = e.data as { type: 'progress'; read: number; total: number } | { type: 'done'; result: ExportResult } | { type: 'error'; message: string };
      if (msg.type === 'progress') setProgress(msg.total ? msg.read / msg.total : 0);
      else if (msg.type === 'error') {
        worker.terminate();
        setProgress(null);
        toast(`Import failed: ${msg.message}`);
      } else {
        worker.terminate();
        const now = new Date().toISOString();
        await store.saveMetrics(msg.result.metrics.map((m) => ({ ...m, source: 'export' as const, importedAt: now })));
        await store.setMeta(LAST_EXPORT_IMPORT, now);
        setProgress(null);
        const r = msg.result;
        setExportSummary(
          r.metrics.length === 0
            ? 'The export had no data the app uses yet.'
            : `Imported ${r.metrics.length.toLocaleString()} daily values from ${r.firstDay} to ${r.lastDay}.${r.skippedUnknownUnit ? ` Skipped ${r.skippedUnknownUnit} readings in units the app doesn't know.` : ''}`,
        );
        bump();
      }
    };
    worker.onerror = () => {
      worker.terminate();
      setProgress(null);
      toast('Import failed. The file may be damaged.');
    };
    worker.postMessage(file);
  };

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));

  return (
    <main class="screen">
      <h1>Your data</h1>

      <section class="card" aria-labelledby="sync-title">
        <h2 id="sync-title">Apple Health sync</h2>
        <p>
          Last update from the Shortcut: <strong>{formatRelative(lastShortcut)}</strong>
        </p>
        <p class="small muted">Data is as fresh as the last time the Shortcut ran. It runs each time you open the app from its home-screen icon, and daily if you set up the automation.</p>
        <a class="btn primary block" href={runShortcutUrl(shortcutName)}>
          Update from Health
        </a>
        <button class="btn block" onClick={() => setShowGuide(!showGuide)} aria-expanded={showGuide}>
          {showGuide ? 'Hide setup steps' : lastShortcut ? 'Shortcut setup steps' : 'Set up the Shortcut'}
        </button>
        {showGuide ? <ShortcutGuide appUrl={appUrl} /> : null}
      </section>

      <section class="card" aria-labelledby="export-title">
        <h2 id="export-title">Import your full history</h2>
        <p class="small">
          In the Health app, tap your picture, then <strong>Export All Health Data</strong>, and save the file to Files. Then choose it here. It is read on this phone; nothing is uploaded.
        </p>
        <p class="small muted">Last import: {formatRelative(lastExport)}. Importing again updates the same days without duplicating them.</p>
        <label class="btn block">
          Choose export.zip
          <input
            type="file"
            accept=".zip,.xml,application/zip,text/xml"
            class="sr-only"
            disabled={progress !== null}
            onChange={(e) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) importExport(f);
              (e.target as HTMLInputElement).value = '';
            }}
          />
        </label>
        {progress !== null ? (
          <div class="stack" aria-live="polite">
            <div class="bar">
              <span style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p class="small">Reading… {Math.round(progress * 100)}%. Keep this screen open.</p>
          </div>
        ) : null}
        {exportSummary ? <p class="small" aria-live="polite">{exportSummary}</p> : null}
      </section>

      <section class="stack" aria-labelledby="recent-title">
        <h2 id="recent-title">Last 7 days</h2>
        <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Last 7 days of health data, scrolls sideways">
          <table class="data">
            <thead>
              <tr>
                <th scope="col">Day</th>
                {SHOWN.map((k) => (
                  <th scope="col">{METRIC_META[k].label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr>
                  <th scope="row">{new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</th>
                  {SHOWN.map((k) => {
                    const m = bestMetric(metrics, k, d);
                    if (!m) return <td class="muted">–</td>;
                    const v = k === 'sleepMin' ? formatMinutes(m.value) : `${Math.round(m.value).toLocaleString()} ${METRIC_META[k].unit}`;
                    return <td title={m.method ?? ''}>{m.estimate ? `≈ ${v}` : v}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="small muted">≈ marks an estimate: a value the app calculated, such as choosing one source when two devices counted the same steps.</p>
      </section>
    </main>
  );
}
