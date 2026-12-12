import { useState } from 'preact/hooks';
import * as P from '../core/parq';
import { YesNo, FocusHeading } from './common';

export interface ParqResult {
  answers: P.ParqAnswers;
  outcome: Exclude<P.ParqOutcome, 'incomplete'>;
  declarationName?: string;
  listedConditions?: string;
}

/** The full PAR-Q+, wording unchanged. Page 1, then pages 2–3 if any YES, then page 4 and the declaration. */
export function ParqForm({ initial, onDone }: { initial?: P.ParqAnswers; onDone: (r: ParqResult) => void }) {
  const [a, setA] = useState<P.ParqAnswers>(initial ?? {});
  const [lists, setLists] = useState<Record<string, string>>({});
  const [page, setPage] = useState<'general' | 'followup' | 'result'>('general');
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const set = (id: string, v: 'yes' | 'no') => setA((prev) => ({ ...prev, [id]: v }));

  const generalDone = P.GENERAL_QUESTIONS.every((q) => a[q.id]);
  const outcome = P.evaluateParq(a);

  if (page === 'general') {
    return (
      <div class="stack">
        <p class="eyebrow">Readiness check</p>
        <FocusHeading>{P.PARQ_TITLE}</FocusHeading>
        <p>
          <strong>{P.PARQ_SUBTITLE}</strong>
        </p>
        <p>{P.PARQ_INTRO}</p>
        <h2>{P.GENERAL_HEADING}</h2>
        <p>{P.GENERAL_INSTRUCTION}</p>
        {P.GENERAL_QUESTIONS.map((q) => (
          <div class="card" key={q.id}>
            <p>
              <strong>{q.number})</strong> {q.text}
            </p>
            {q.note ? <p class="small muted">{q.note}</p> : null}
            <YesNo name={`Question ${q.number}`} value={a[q.id]} onChange={(v) => set(q.id, v)} />
            {q.listPrompt && a[q.id] === 'yes' ? (
              <label class="field small">
                {q.listPrompt}
                <textarea value={lists[q.id] ?? ''} onInput={(e) => setLists({ ...lists, [q.id]: (e.target as HTMLTextAreaElement).value })} />
              </label>
            ) : null}
          </div>
        ))}
        {generalDone ? (
          P.anyGeneralYes(a) ? (
            <div class="card soft">
              <p>
                <strong>{P.ANY_YES_TEXT}</strong>
              </p>
            </div>
          ) : (
            <div class="card soft">
              {P.ALL_NO_TEXT.map((t) => (
                <p>{t}</p>
              ))}
            </div>
          )
        ) : null}
        <button class="btn primary block" disabled={!generalDone} onClick={() => setPage(P.anyGeneralYes(a) ? 'followup' : 'result')}>
          Continue
        </button>
        <p class="small muted">
          {P.PARQ_COPYRIGHT}. Version {P.PARQ_VERSION}. <a href={P.PARQ_SOURCE_URL} target="_blank" rel="noopener noreferrer">Official form (PDF)</a>
        </p>
      </div>
    );
  }

  if (page === 'followup') {
    const required = P.requiredQuestionIds(a);
    const done = required.every((id) => a[id]);
    return (
      <div class="stack">
        <p class="eyebrow">PAR-Q+ pages 2 and 3</p>
        <FocusHeading>{P.FOLLOWUP_HEADING}</FocusHeading>
        {P.FOLLOWUP_SECTIONS.map((s) => (
          <div class="card" key={s.id}>
            <p>
              <strong>{s.number}.</strong> {s.text}
            </p>
            <p class="small muted">
              {s.presentInstruction}. {s.absentInstruction}.
            </p>
            <YesNo name={`Follow-up question ${s.number}`} value={a[s.id]} onChange={(v) => set(s.id, v)} />
            {a[s.id] === 'yes'
              ? s.subs.map((x) => (
                  <div class="stack" key={x.id} style={{ paddingLeft: '8px', borderLeft: '3px solid var(--line)' }}>
                    <p>
                      <strong>{x.label}</strong> {x.text}
                    </p>
                    {x.note ? <p class="small muted">{x.note}</p> : null}
                    <YesNo name={`Question ${x.label}`} value={a[x.id]} onChange={(v) => set(x.id, v)} />
                  </div>
                ))
              : null}
          </div>
        ))}
        <label class="field small">
          {P.FOLLOWUP_LIST_PROMPT}
          <textarea value={lists.followup ?? ''} onInput={(e) => setLists({ ...lists, followup: (e.target as HTMLTextAreaElement).value })} />
        </label>
        <p class="small">{P.FOLLOWUP_GO_TO_PAGE4}</p>
        <div class="row">
          <button class="btn" onClick={() => setPage('general')}>
            Back
          </button>
          <button class="btn primary" style={{ flex: 1 }} disabled={!done} onClick={() => setPage('result')}>
            Continue
          </button>
        </div>
      </div>
    );
  }

  // Result: page 1's all-NO text, or page 4's recommendations, then the declaration.
  const finalOutcome = outcome === 'incomplete' ? null : outcome;
  return (
    <div class="stack">
      <p class="eyebrow">Your PAR-Q+ result</p>
      <FocusHeading>
        {finalOutcome === 'seek-advice' ? 'Get further advice before becoming more active' : 'You can become more physically active'}
      </FocusHeading>
      {finalOutcome === 'cleared' ? (
        <div class="card">
          {P.ALL_NO_TEXT.map((t) => (
            <p>{t}</p>
          ))}
          <ul>
            {P.ALL_NO_POINTS.map((t) => (
              <li>{t}</li>
            ))}
          </ul>
        </div>
      ) : finalOutcome === 'cleared-after-followup' ? (
        <div class="card">
          <p>
            <strong>{P.PAGE4_ALL_NO_HEADING}</strong>
          </p>
          <ul>
            {P.PAGE4_ALL_NO_POINTS.map((t) => (
              <li>{t}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div class="card warn">
          <p>
            <strong>{P.PAGE4_ANY_YES_HEADING}</strong>
          </p>
          <p>{P.PAGE4_ANY_YES_TEXT}</p>
          <a class="btn" href={P.EPARMEDX_URL} target="_blank" rel="noopener noreferrer">
            Open ePARmed-X+
          </a>
          <p class="small">Until then, Sprout & Stride keeps every plan gentle and will remind you to check with a professional.</p>
        </div>
      )}
      <div class="card soft">
        <p>
          <strong>{P.DELAY_HEADING}</strong>
        </p>
        <ul>
          {(finalOutcome === 'cleared' ? P.DELAY_POINTS_PAGE1 : P.DELAY_POINTS_PAGE4).map((t) => (
            <li>{t}</li>
          ))}
        </ul>
        <p class="small">{P.PAGE4_TERMS}</p>
      </div>
      <div class="card">
        <h2>{P.DECLARATION_HEADING}</h2>
        <p class="small">{P.DECLARATION_INTRO}</p>
        <p class="small">{P.DECLARATION_GUARDIAN}</p>
        <p>{P.DECLARATION_TEXT}</p>
        <label class="field">
          Name (optional, kept on this phone)
          <input type="text" autocomplete="name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <label class="row">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed((e.target as HTMLInputElement).checked)} class="check" />
          <span>I have read and agree to the declaration.</span>
        </label>
        <p class="small muted">Valid for 12 months. The app will ask again then, or sooner if you tell it your health has changed.</p>
      </div>
      <div class="row">
        <button class="btn" onClick={() => setPage(P.anyGeneralYes(a) ? 'followup' : 'general')}>
          Back
        </button>
        <button
          class="btn primary"
          style={{ flex: 1 }}
          disabled={!agreed || !finalOutcome}
          onClick={() =>
            finalOutcome &&
            onDone({
              answers: a,
              outcome: finalOutcome,
              declarationName: name.trim() || undefined,
              listedConditions: Object.values(lists).filter(Boolean).join('\n') || undefined,
            })
          }
        >
          Save and continue
        </button>
      </div>
      <p class="small muted">{P.PARQ_CITATION}</p>
    </div>
  );
}
