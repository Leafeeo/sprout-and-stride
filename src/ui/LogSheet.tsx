import { useState } from 'preact/hooks';
import { useApp, newId } from '../state';
import { dayKeyOf, deviceTimeZone } from '../core/dates';
import { detectRedFlags, RED_FLAG_SYMPTOM_CHIPS } from '../core/redflags';
import type { ManualEntry, Scale5 } from '../core/types';
import { FocusHeading } from './common';

export type LogKind = 'water' | 'vegetables' | 'meal' | 'feel' | 'symptom' | 'note' | 'workout';

const KINDS: [LogKind, string][] = [
  ['water', 'Water'],
  ['vegetables', 'Vegetables'],
  ['meal', 'Meal'],
  ['feel', 'Mood and energy'],
  ['workout', 'Workout'],
  ['symptom', 'Symptom'],
  ['note', 'Note'],
];

export function useLogger() {
  const { store, toast, bump, raiseRedFlags } = useApp();
  return async (entry: ManualEntry, message?: string) => {
    const now = new Date();
    await store.addLog({ id: newId(), day: dayKeyOf(now), at: now.toISOString(), timeZone: deviceTimeZone(), entry });
    bump();
    // Free text is scanned for red flags; symptom chips listed as red flags always trigger.
    const text = entry.type === 'note' ? entry.text : entry.type === 'workout' ? entry.activity : entry.type === 'symptom' ? entry.label : '';
    const flags = detectRedFlags(text);
    if (entry.type === 'symptom' && RED_FLAG_SYMPTOM_CHIPS.some((c) => c.id === entry.symptomId) && flags.length === 0) {
      flags.push({ kind: entry.symptomId as never, phrase: entry.label });
    }
    if (flags.length > 0) raiseRedFlags(flags);
    else if (message) toast(message);
  };
}

export function LogSheet({ initial, onClose }: { initial: LogKind; onClose: () => void }) {
  const [kind, setKind] = useState<LogKind>(initial);
  const log = useLogger();
  const done = async (e: ManualEntry, msg: string) => {
    await log(e, msg);
    onClose();
  };
  return (
    <div class="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Log something">
        <div class="row" style={{ justifyContent: 'space-between' }}>
          <FocusHeading level={2}>Log</FocusHeading>
          <button class="btn" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>
        <div class="chips" role="group" aria-label="What to log">
          {KINDS.map(([k, label]) => (
            <button class="btn choice" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {label}
            </button>
          ))}
        </div>
        {kind === 'water' && <Counter unit="glass" units="glasses" hint="One glass is about 250 ml." onSave={(n) => done({ type: 'water', glasses: n }, `Logged ${n} ${n === 1 ? 'glass' : 'glasses'} of water`)} />}
        {kind === 'vegetables' && (
          <Counter unit="portion" units="portions" hint="A portion is about 80 g, roughly a handful." onSave={(n) => done({ type: 'vegetables', portions: n }, `Logged ${n} ${n === 1 ? 'portion' : 'portions'} of fruit or veg`)} />
        )}
        {kind === 'meal' && (
          <div class="yesno">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((m) => (
              <button class="btn" onClick={() => done({ type: 'meal', meal: m }, `Logged ${m} at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`)}>
                {m[0]!.toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        )}
        {kind === 'feel' && <FeelForm onSave={async (entries) => {
          for (const e of entries) await log(e);
          onClose();
        }} />}
        {kind === 'workout' && <WorkoutForm onSave={(e) => done(e, `Logged ${e.type === 'workout' ? e.minutes : ''} min of ${e.type === 'workout' ? e.activity : ''}`)} />}
        {kind === 'symptom' && (
          <div class="stack">
            <p class="muted small">Pick what you felt. Any of these will show safety advice straight away.</p>
            {RED_FLAG_SYMPTOM_CHIPS.map((c) => (
              <button class="btn block" onClick={() => done({ type: 'symptom', symptomId: c.id, label: c.label }, '')}>
                {c.label}
              </button>
            ))}
            <p class="muted small">Something else? Use a note.</p>
          </div>
        )}
        {kind === 'note' && <NoteForm onSave={(text) => done({ type: 'note', text }, 'Note saved')} />}
      </div>
    </div>
  );
}

function Counter({ unit, units, hint, onSave }: { unit: string; units: string; hint: string; onSave: (n: number) => void }) {
  const [n, setN] = useState(1);
  return (
    <div class="stack">
      <div class="row" style={{ justifyContent: 'center', gap: '18px' }}>
        <button class="btn" aria-label={`One fewer ${unit}`} onClick={() => setN(Math.max(1, n - 1))} style={{ width: '56px' }}>
          −
        </button>
        <p aria-live="polite" style={{ fontSize: '2rem', fontWeight: 800, minWidth: '4ch', textAlign: 'center' }}>
          {n}
        </p>
        <button class="btn" aria-label={`One more ${unit}`} onClick={() => setN(Math.min(20, n + 1))} style={{ width: '56px' }}>
          +
        </button>
      </div>
      <p class="muted small" style={{ textAlign: 'center' }}>
        {n === 1 ? unit : units}. {hint}
      </p>
      <button class="btn primary block" onClick={() => onSave(n)}>
        Save
      </button>
    </div>
  );
}

function Scale({ label, low, high, value, onChange }: { label: string; low: string; high: string; value?: Scale5; onChange: (v: Scale5) => void }) {
  return (
    <fieldset class="stack" style={{ border: 'none', padding: 0, margin: 0 }}>
      <legend style={{ fontWeight: 700, marginBottom: '6px' }}>{label}</legend>
      <div class="row" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '6px' }}>
        {([1, 2, 3, 4, 5] as Scale5[]).map((v) => (
          <button class="btn choice" aria-pressed={value === v} aria-label={`${label} ${v} of 5`} onClick={() => onChange(v)}>
            {v}
          </button>
        ))}
      </div>
      <div class="row small muted" style={{ justifyContent: 'space-between' }}>
        <span>1 = {low}</span>
        <span>5 = {high}</span>
      </div>
    </fieldset>
  );
}

function FeelForm({ onSave }: { onSave: (e: ManualEntry[]) => void }) {
  const [mood, setMood] = useState<Scale5>();
  const [energy, setEnergy] = useState<Scale5>();
  const [stress, setStress] = useState<Scale5>();
  const entries: ManualEntry[] = [];
  if (mood) entries.push({ type: 'mood', value: mood });
  if (energy) entries.push({ type: 'energy', value: energy });
  if (stress) entries.push({ type: 'stress', value: stress });
  return (
    <div class="stack">
      <Scale label="Mood" low="low" high="great" value={mood} onChange={setMood} />
      <Scale label="Energy" low="drained" high="full of energy" value={energy} onChange={setEnergy} />
      <Scale label="Stress" low="calm" high="very stressed" value={stress} onChange={setStress} />
      <button class="btn primary block" disabled={entries.length === 0} onClick={() => onSave(entries)}>
        Save
      </button>
    </div>
  );
}

function WorkoutForm({ onSave }: { onSave: (e: ManualEntry) => void }) {
  const [activity, setActivity] = useState('Walk');
  const [minutes, setMinutes] = useState('20');
  const [effort, setEffort] = useState<'easy' | 'moderate' | 'hard'>('moderate');
  const mins = Number(minutes);
  const valid = activity.trim().length > 0 && Number.isFinite(mins) && mins >= 1 && mins <= 600;
  return (
    <div class="stack">
      <label class="field">
        Activity
        <input type="text" value={activity} onInput={(e) => setActivity((e.target as HTMLInputElement).value)} />
      </label>
      <label class="field">
        Minutes
        <input type="number" inputMode="numeric" min={1} max={600} value={minutes} onInput={(e) => setMinutes((e.target as HTMLInputElement).value)} />
      </label>
      <div class="chips" role="group" aria-label="Effort">
        {(['easy', 'moderate', 'hard'] as const).map((e) => (
          <button class="btn choice" aria-pressed={effort === e} onClick={() => setEffort(e)}>
            {e[0]!.toUpperCase() + e.slice(1)}
          </button>
        ))}
      </div>
      <button class="btn primary block" disabled={!valid} onClick={() => onSave({ type: 'workout', activity: activity.trim(), minutes: Math.round(mins), effort })}>
        Save workout
      </button>
    </div>
  );
}

function NoteForm({ onSave }: { onSave: (t: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div class="stack">
      <label class="field">
        Note
        <textarea value={text} maxLength={2000} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      </label>
      <p class="muted small">Notes stay on this phone, encrypted.</p>
      <button class="btn primary block" disabled={text.trim().length === 0} onClick={() => onSave(text.trim())}>
        Save note
      </button>
    </div>
  );
}
