import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../state';
import { addDays, dayKeyOf } from '../core/dates';
import type { LogRecord } from '../core/types';
import type { LogKind } from './LogSheet';

export function describeEntry(r: LogRecord): string {
  const e = r.entry;
  switch (e.type) {
    case 'water':
      return `Water: ${e.glasses} ${e.glasses === 1 ? 'glass' : 'glasses'}`;
    case 'vegetables':
      return `Fruit and veg: ${e.portions} ${e.portions === 1 ? 'portion' : 'portions'}`;
    case 'meal':
      return `Meal: ${e.meal}`;
    case 'mood':
      return `Mood: ${e.value} of 5`;
    case 'energy':
      return `Energy: ${e.value} of 5`;
    case 'stress':
      return `Stress: ${e.value} of 5`;
    case 'symptom':
      return `Symptom: ${e.label}`;
    case 'note':
      return `Note: ${e.text.length > 80 ? e.text.slice(0, 80) + '…' : e.text}`;
    case 'workout':
      return `Workout: ${e.activity}, ${e.minutes} min, ${e.effort}`;
    case 'weight':
      return 'Body measurement';
  }
}

export function LogScreen({ openLog }: { openLog: (k: LogKind) => void }) {
  const { store, version, bump } = useApp();
  const [logs, setLogs] = useState<LogRecord[]>([]);
  const today = dayKeyOf(new Date());
  useEffect(() => {
    void store.logsForDays(addDays(today, -1), today).then((l) => setLogs(l.reverse()));
  }, [version]);
  const groups: [string, LogRecord[]][] = [
    ['Today', logs.filter((l) => l.day === today)],
    ['Yesterday', logs.filter((l) => l.day !== today)],
  ];
  return (
    <main class="screen">
      <h1>Log</h1>
      <div class="row wrap">
        {(
          [
            ['water', 'Water'],
            ['vegetables', 'Fruit and veg'],
            ['meal', 'Meal'],
            ['feel', 'Mood and energy'],
            ['workout', 'Workout'],
            ['symptom', 'Symptom'],
            ['note', 'Note'],
          ] as [LogKind, string][]
        ).map(([k, label]) => (
          <button class="btn" onClick={() => openLog(k)}>
            {label}
          </button>
        ))}
      </div>
      {groups.map(([title, items]) => (
        <section class="stack">
          <h2>{title}</h2>
          {items.length === 0 ? (
            <p class="muted small">Nothing logged.</p>
          ) : (
            <ul class="list">
              {items.map((l) => (
                <li>
                  <span class="small muted" style={{ minWidth: '4.5em' }}>
                    {new Date(l.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: l.timeZone })}
                  </span>
                  <span style={{ flex: 1 }}>{describeEntry(l)}</span>
                  <button
                    class="btn"
                    aria-label={`Delete ${describeEntry(l)}`}
                    onClick={async () => {
                      await store.deleteLog(l.id);
                      bump();
                    }}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </main>
  );
}
