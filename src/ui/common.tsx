import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export function YesNo({ value, onChange, name }: { value: 'yes' | 'no' | undefined; onChange: (v: 'yes' | 'no') => void; name: string }) {
  return (
    <div class="yesno" role="group" aria-label={name}>
      <button type="button" class="btn choice" aria-pressed={value === 'yes'} onClick={() => onChange('yes')}>
        YES
      </button>
      <button type="button" class="btn choice" aria-pressed={value === 'no'} onClick={() => onChange('no')}>
        NO
      </button>
    </div>
  );
}

/** A screen heading that takes focus when shown, so VoiceOver announces each new step. */
export function FocusHeading({ children, level = 1 }: { children: ComponentChildren; level?: 1 | 2 }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return level === 1 ? (
    <h1 tabIndex={-1} ref={ref}>
      {children}
    </h1>
  ) : (
    <h2 tabIndex={-1} ref={ref}>
      {children}
    </h2>
  );
}

export function Dots({ step, total }: { step: number; total: number }) {
  return (
    <div class="progress-dots" role="img" aria-label={`Step ${step + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span class={i <= step ? 'on' : ''} />
      ))}
    </div>
  );
}

export const WELLNESS_NOTICE =
  'Sprout & Stride gives general wellness guidance. It is not medical advice, diagnosis or treatment. Check with a doctor before making medical decisions or if you have a health condition. For anything urgent, call your local emergency number.';

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

export function formatRelative(iso: string | undefined, now = new Date()): string {
  if (!iso) return 'never';
  const then = new Date(iso);
  const mins = Math.round((now.getTime() - then.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
