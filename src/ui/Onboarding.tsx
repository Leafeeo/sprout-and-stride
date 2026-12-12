import { useState } from 'preact/hooks';
import { useApp } from '../state';
import { Pip } from './Pip';
import { Dots, FocusHeading, WELLNESS_NOTICE, YesNo } from './common';
import { ParqForm } from './Parq';
import { PARQ_VERSION } from '../core/parq';
import type { ActivityLevel, AgeBand, FocusArea, Profile } from '../core/types';

const STEPS = ['welcome', 'notice', 'age', 'parq', 'extra', 'goals', 'health'] as const;
type Step = (typeof STEPS)[number];

const FOCUS: { id: FocusArea; label: string }[] = [
  { id: 'movement', label: 'Move more' },
  { id: 'strength', label: 'Get stronger' },
  { id: 'cardio', label: 'Build stamina' },
  { id: 'flexibility', label: 'Loosen up' },
  { id: 'sleep', label: 'Sleep better' },
  { id: 'nourish', label: 'Eat and drink well' },
  { id: 'mind', label: 'Feel calmer' },
];

export function Onboarding({ onFinished }: { onFinished: () => void }) {
  const { profile, saveProfile } = useApp();
  const [step, setStep] = useState<Step>('welcome');
  const [p, setP] = useState<Profile>(profile);
  const go = (s: Step) => {
    setStep(s);
    window.scrollTo(0, 0);
  };
  const update = async (patch: Partial<Profile>, next?: Step) => {
    const merged = { ...p, ...patch };
    setP(merged);
    await saveProfile(merged);
    if (next) go(next);
  };
  const idx = STEPS.indexOf(step);

  return (
    <main class="screen">
      <Dots step={idx} total={STEPS.length} />
      {step === 'welcome' && (
        <div class="stack">
          <Pip size={96} mood="cheer" />
          <FocusHeading>Hi, I'm Pip.</FocusHeading>
          <p>Sprout & Stride turns small daily actions for movement, sleep, food and calm into a path that grows with you.</p>
          <p class="muted">Everything you enter stays on this phone, encrypted. No accounts, no ads, no tracking.</p>
          <p class="muted small">Setup takes about 3 minutes, and you can stop and come back at any point.</p>
          <button class="btn primary block" onClick={() => go('notice')}>
            Let's start
          </button>
        </div>
      )}
      {step === 'notice' && (
        <div class="stack">
          <FocusHeading>Before we begin</FocusHeading>
          <div class="card warn">
            <p>{WELLNESS_NOTICE}</p>
          </div>
          <button class="btn primary block" onClick={() => update({ wellnessAcknowledgedAt: new Date().toISOString() }, 'age')}>
            I understand
          </button>
        </div>
      )}
      {step === 'age' && <AgeStep value={p.ageBand} onPick={(ageBand) => update({ ageBand }, ageBand === 'under18' ? undefined : 'parq')} onReset={() => update({ ageBand: undefined })} />}
      {step === 'parq' && (
        <ParqForm
          initial={p.parq?.answers}
          onDone={(r) =>
            update(
              {
                parq: {
                  answers: r.answers,
                  outcome: r.outcome,
                  completedAt: new Date().toISOString(),
                  version: PARQ_VERSION,
                  declarationName: r.declarationName,
                  declarationAt: new Date().toISOString(),
                  listedConditions: r.listedConditions,
                },
              },
              'extra',
            )
          }
        />
      )}
      {step === 'extra' && <ExtraStep p={p} onDone={(patch) => update(patch, 'goals')} />}
      {step === 'goals' && <GoalsStep p={p} onDone={(patch) => update(patch, 'health')} />}
      {step === 'health' && (
        <div class="stack">
          <Pip size={72} />
          <FocusHeading>Bring in your Apple Health data</FocusHeading>
          <p>
            Safari can't read Apple Health directly, so a small Shortcut does it for you: it reads today's steps, sleep and heart data on your phone and
            opens this app with them. Nothing is sent anywhere else.
          </p>
          <p class="muted">You can set it up now from the Data tab, or later. The app works with manual logging in the meantime.</p>
          <button
            class="btn primary block"
            onClick={async () => {
              if (navigator.storage?.persist) await navigator.storage.persist().catch(() => false);
              await update({ onboardedAt: new Date().toISOString() });
              onFinished();
            }}
          >
            Finish setup
          </button>
        </div>
      )}
    </main>
  );
}

function AgeStep({ value, onPick, onReset }: { value?: AgeBand; onPick: (a: AgeBand) => void; onReset: () => void }) {
  const opts: [AgeBand, string][] = [
    ['under18', 'Under 18'],
    ['18-44', '18 to 44'],
    ['45-64', '45 to 64'],
    ['65plus', '65 or older'],
  ];
  if (value === 'under18')
    return (
      <div class="stack">
        <FocusHeading>This app is for adults</FocusHeading>
        <p>Sprout & Stride is built and checked for people 18 and over. Exercise advice for younger people is different, and it hasn't been reviewed for that yet.</p>
        <p>A parent, school nurse or doctor can help you find activities that suit you.</p>
        <button class="btn block" onClick={onReset}>
          I picked the wrong age
        </button>
      </div>
    );
  return (
    <div class="stack">
      <FocusHeading>How old are you?</FocusHeading>
      <p class="muted">Some advice depends on age, for example balance work after 65.</p>
      {opts.map(([id, label]) => (
        <button class="btn block choice" aria-pressed={value === id} onClick={() => onPick(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function ExtraStep({ p, onDone }: { p: Profile; onDone: (patch: Partial<Profile>) => void }) {
  const [pregnant, setPregnant] = useState<'yes' | 'no' | undefined>(p.pregnant === undefined ? undefined : p.pregnant ? 'yes' : 'no');
  const [surgery, setSurgery] = useState<'yes' | 'no' | undefined>(p.recentSurgery === undefined ? undefined : p.recentSurgery ? 'yes' : 'no');
  return (
    <div class="stack">
      <FocusHeading>Two more questions</FocusHeading>
      <p class="muted small">These are Sprout & Stride's own questions, not part of the PAR-Q+. A yes keeps your plans gentle.</p>
      <div class="card">
        <p>Are you pregnant, or have you given birth in the last 6 months?</p>
        <YesNo name="Pregnancy" value={pregnant} onChange={setPregnant} />
      </div>
      <div class="card">
        <p>Have you had surgery in the last 3 months?</p>
        <YesNo name="Recent surgery" value={surgery} onChange={setSurgery} />
      </div>
      <button class="btn primary block" disabled={!pregnant || !surgery} onClick={() => onDone({ pregnant: pregnant === 'yes', recentSurgery: surgery === 'yes' })}>
        Continue
      </button>
    </div>
  );
}

function GoalsStep({ p, onDone }: { p: Profile; onDone: (patch: Partial<Profile>) => void }) {
  const [level, setLevel] = useState<ActivityLevel | undefined>(p.activityLevel);
  const [focus, setFocus] = useState<FocusArea[]>(p.focusAreas ?? []);
  const [avoid, setAvoid] = useState(p.avoidMovements ?? '');
  const [wheelchair, setWheelchair] = useState<'yes' | 'no' | undefined>(p.usesWheelchair === undefined ? undefined : p.usesWheelchair ? 'yes' : 'no');
  const levels: [ActivityLevel, string][] = [
    ['rarely', 'Rarely active right now'],
    ['sometimes', 'Active once or twice a week'],
    ['regularly', 'Active 3 or more days a week'],
    ['very', 'I train hard most days'],
  ];
  const toggle = (f: FocusArea) =>
    setFocus((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : cur.length >= 3 ? cur : [...cur, f]));
  return (
    <div class="stack">
      <FocusHeading>What would you like to work on?</FocusHeading>
      <h2>How active are you now?</h2>
      {levels.map(([id, label]) => (
        <button class="btn block choice" aria-pressed={level === id} onClick={() => setLevel(id)}>
          {label}
        </button>
      ))}
      <h2>Pick up to 3 areas</h2>
      <div class="chips">
        {FOCUS.map((f) => (
          <button class="btn choice" aria-pressed={focus.includes(f.id)} onClick={() => toggle(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <div class="card">
        <p>Do you use a wheelchair?</p>
        <YesNo name="Wheelchair use" value={wheelchair} onChange={setWheelchair} />
      </div>
      <label class="field">
        Any movements to avoid? (optional)
        <textarea placeholder="For example: kneeling, jumping, overhead lifting" value={avoid} onInput={(e) => setAvoid((e.target as HTMLTextAreaElement).value)} />
      </label>
      <button
        class="btn primary block"
        disabled={!level || focus.length === 0 || !wheelchair}
        onClick={() => onDone({ activityLevel: level, focusAreas: focus, avoidMovements: avoid.trim() || undefined, usesWheelchair: wheelchair === 'yes' })}
      >
        Continue
      </button>
    </div>
  );
}
