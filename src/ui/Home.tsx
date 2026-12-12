import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../state';
import { addDays, dayKeyOf } from '../core/dates';
import { safetyStatus } from '../core/safety';
import type { DailyMetric, LogRecord, MetricKind, Scale5 } from '../core/types';
import { bestMetric, LAST_SHORTCUT_IMPORT } from '../healthSync';
import { Pip } from './Pip';
import { formatMinutes, formatRelative } from './common';
import { useLogger, type LogKind } from './LogSheet';

const WEEKLY_TARGET_MIN = 150; // WHO: 150–300 min moderate activity per week for adults.

export function Home({ openLog }: { openLog: (k: LogKind) => void }) {
  const { store, profile, version } = useApp();
  const [metrics, setMetrics] = useState<DailyMetric[]>([]);
  const [logs, setLogs] = useState<LogRecord[]>([]);
  const [lastSync, setLastSync] = useState<string>();
  const log = useLogger();
  const today = dayKeyOf(new Date());
  const weekStart = addDays(today, -6);

  useEffect(() => {
    void (async () => {
      setMetrics(await store.metricsForDays(weekStart, today));
      setLogs(await store.logsForDays(weekStart, today));
      setLastSync(await store.getMeta<string>(LAST_SHORTCUT_IMPORT));
    })();
  }, [version, today]);

  const todays = logs.filter((l) => l.day === today);
  const glasses = todays.reduce((s, l) => s + (l.entry.type === 'water' ? l.entry.glasses : 0), 0);
  const veg = todays.reduce((s, l) => s + (l.entry.type === 'vegetables' ? l.entry.portions : 0), 0);
  const lastMood = [...todays].reverse().find((l) => l.entry.type === 'mood');

  // Weekly active minutes: Apple exercise minutes where present, else logged workouts for that day.
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  let weekMin = 0;
  let daysWithData = 0;
  for (const d of days) {
    const ex = bestMetric(metrics, 'exerciseMin', d);
    const logged = logs.filter((l) => l.day === d && l.entry.type === 'workout').reduce((s, l) => s + (l.entry.type === 'workout' ? l.entry.minutes : 0), 0);
    if (ex) {
      weekMin += ex.value;
      daysWithData++;
    } else if (logged > 0) {
      weekMin += logged;
      daysWithData++;
    }
  }
  const safety = safetyStatus(profile);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';

  return (
    <main class="screen">
      <header class="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <p class="muted small">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>
            {greet}
            {profile.name ? `, ${profile.name}` : ''}
          </h1>
        </div>
      </header>

      {safety.recommendProfessional || safety.mode === 'conservative' ? (
        <div class="card warn" role="note">
          <p>
            <strong>Taking it gently.</strong> {safety.reasons.join(' ')}
          </p>
          {safety.parqDue ? <p class="small">Redo the PAR-Q+ in Settings.</p> : null}
        </div>
      ) : null}

      <section class="card" aria-labelledby="today-title">
        <div class="row" style={{ alignItems: 'flex-start' }}>
          <Pip size={56} />
          <div class="stack" style={{ gap: '4px' }}>
            <p class="eyebrow">Today's session</p>
            <h2 id="today-title">Daily sessions arrive in the next update</h2>
            <p class="muted small">The path, sessions, streaks and rest days are Stage 2. For now, log what you do and Pip will learn your routine.</p>
          </div>
        </div>
      </section>

      <section class="stack" aria-labelledby="health-title">
        <div class="row" style={{ justifyContent: 'space-between' }}>
          <h3 id="health-title">From Apple Health</h3>
          <span class="small muted">Updated {formatRelative(lastSync)}</span>
        </div>
        <div class="tiles">
          <MetricTile metrics={metrics} kind="steps" day={today} label="Steps today" fmt={(v) => Math.round(v).toLocaleString()} />
          <MetricTile metrics={metrics} kind="sleepMin" day={today} label="Sleep last night" fmt={formatMinutes} />
          <MetricTile metrics={metrics} kind="restingHr" day={today} label="Resting heart rate" fmt={(v) => `${Math.round(v)} bpm`} />
          <MetricTile metrics={metrics} kind="exerciseMin" day={today} label="Exercise today" fmt={(v) => `${Math.round(v)} min`} />
        </div>
        {!lastSync && metrics.length === 0 ? (
          <p class="small muted">No Apple Health data yet. Set up the Shortcut in the Data tab, or import your Health export there.</p>
        ) : null}
      </section>

      <section class="stack" aria-labelledby="week-title">
        <div class="row" style={{ justifyContent: 'space-between' }}>
          <h3 id="week-title">Active minutes this week</h3>
          <span>{daysWithData > 0 ? `${Math.round(weekMin)} of ${WEEKLY_TARGET_MIN}` : ''}</span>
        </div>
        {daysWithData > 0 ? (
          <>
            <div class="bar" role="img" aria-label={`${Math.round(weekMin)} of ${WEEKLY_TARGET_MIN} minutes`}>
              <span style={{ width: `${Math.min(100, (weekMin / WEEKLY_TARGET_MIN) * 100)}%` }} />
            </div>
            <p class="small muted">
              From Apple Health exercise minutes and your logged workouts, {daysWithData} of 7 days with data. The 150-minute goal comes from WHO guidelines.
            </p>
          </>
        ) : (
          <p class="small muted">Not enough data yet. Log a workout or sync Apple Health to see this.</p>
        )}
      </section>

      <section class="stack" aria-labelledby="quick-title">
        <h3 id="quick-title">Quick log</h3>
        <div class="row">
          <button class="btn" style={{ flex: 1 }} onClick={() => log({ type: 'water', glasses: 1 }, `Water: ${glasses + 1} ${glasses + 1 === 1 ? 'glass' : 'glasses'} today`)}>
            + Water ({glasses})
          </button>
          <button class="btn" style={{ flex: 1 }} onClick={() => log({ type: 'vegetables', portions: 1 }, `Fruit and veg: ${veg + 1} today`)}>
            + Fruit or veg ({veg})
          </button>
        </div>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend class="small" style={{ marginBottom: '6px' }}>
            Mood right now{lastMood && lastMood.entry.type === 'mood' ? ` (last: ${lastMood.entry.value} of 5)` : ''}
          </legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '6px' }}>
            {([1, 2, 3, 4, 5] as Scale5[]).map((v) => (
              <button class="btn" aria-label={`Mood ${v} of 5`} onClick={() => log({ type: 'mood', value: v }, `Mood ${v} of 5 saved`)}>
                {v}
              </button>
            ))}
          </div>
          <p class="small muted" style={{ marginTop: '4px' }}>
            1 = low, 5 = great
          </p>
        </fieldset>
        <div class="row wrap">
          <button class="btn" onClick={() => openLog('workout')}>
            Workout
          </button>
          <button class="btn" onClick={() => openLog('feel')}>
            Energy and stress
          </button>
          <button class="btn" onClick={() => openLog('symptom')}>
            Symptom
          </button>
          <button class="btn" onClick={() => openLog('note')}>
            Note
          </button>
        </div>
      </section>
    </main>
  );
}

function MetricTile({ metrics, kind, day, label, fmt }: { metrics: DailyMetric[]; kind: MetricKind; day: string; label: string; fmt: (v: number) => string }) {
  const m = bestMetric(metrics, kind, day);
  return (
    <div class="tile">
      <span class="label">{label}</span>
      {m ? (
        <>
          <span class="value">{fmt(m.value)}</span>
          <span class="src">
            {m.source === 'shortcut' ? 'Apple Health via Shortcut' : `Health export${m.sourceName ? `, ${m.sourceName}` : ''}`}
            {m.estimate ? ' · estimate' : ''}
          </span>
        </>
      ) : (
        <span class="src">No data for today yet</span>
      )}
    </div>
  );
}
