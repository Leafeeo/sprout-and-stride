import { describe, expect, it } from 'vitest';
import {
  FOLLOWUP_SECTIONS,
  GENERAL_QUESTIONS,
  evaluateParq,
  parqExpired,
  requiredQuestionIds,
  type ParqAnswers,
} from '../src/core/parq';

const allNoGeneral = (): ParqAnswers => Object.fromEntries(GENERAL_QUESTIONS.map((q) => [q.id, 'no']));
const allFollowupNo = (a: ParqAnswers) => {
  for (const s of FOLLOWUP_SECTIONS) a[s.id] = 'no';
  return a;
};

describe('PAR-Q+ content', () => {
  it('has the 7 general questions and 10 follow-up sections of the official form', () => {
    expect(GENERAL_QUESTIONS).toHaveLength(7);
    expect(FOLLOWUP_SECTIONS).toHaveLength(10);
    const subCounts = FOLLOWUP_SECTIONS.map((s) => s.subs.length);
    expect(subCounts).toEqual([3, 2, 4, 2, 5, 2, 4, 3, 3, 3]);
  });
  it('keeps official wording, including its spelling', () => {
    expect(GENERAL_QUESTIONS[0]!.text).toBe('Has your doctor ever said that you have a heart condition OR high blood pressure?');
    expect(FOLLOWUP_SECTIONS[1]!.subs[1]!.text).toContain('chemotheraphy');
  });
});

describe('evaluateParq', () => {
  it('is incomplete with no answers', () => {
    expect(evaluateParq({})).toBe('incomplete');
  });
  it('clears when all 7 general answers are NO', () => {
    expect(evaluateParq(allNoGeneral())).toBe('cleared');
  });
  it('requires follow-ups after any general YES', () => {
    for (const q of GENERAL_QUESTIONS) {
      const a = allNoGeneral();
      a[q.id] = 'yes';
      expect(evaluateParq(a)).toBe('incomplete');
      expect(requiredQuestionIds(a)).toContain('f1');
    }
  });
  it('clears after follow-up when every section is NO', () => {
    const a = allFollowupNo({ ...allNoGeneral(), g2: 'yes' });
    expect(evaluateParq(a)).toBe('cleared-after-followup');
  });
  it('clears after follow-up when a condition is present but every sub-question is NO', () => {
    const a = allFollowupNo({ ...allNoGeneral(), g1: 'yes' });
    a.f3 = 'yes';
    expect(evaluateParq(a)).toBe('incomplete');
    for (const s of FOLLOWUP_SECTIONS[2]!.subs) a[s.id] = 'no';
    expect(evaluateParq(a)).toBe('cleared-after-followup');
  });
  it('advises further information for every single sub-question YES', () => {
    for (const section of FOLLOWUP_SECTIONS) {
      for (const sub of section.subs) {
        const a = allFollowupNo({ ...allNoGeneral(), g4: 'yes' });
        a[section.id] = 'yes';
        for (const s of section.subs) a[s.id] = 'no';
        a[sub.id] = 'yes';
        expect(evaluateParq(a), sub.id).toBe('seek-advice');
      }
    }
  });
  it('ignores sub-answers of a section answered NO', () => {
    const a = allFollowupNo({ ...allNoGeneral(), g4: 'yes' });
    a.f1a = 'yes';
    expect(evaluateParq(a)).toBe('cleared-after-followup');
  });
});

describe('parqExpired', () => {
  it('expires 12 months after completion', () => {
    const done = new Date('2026-01-15T10:00:00Z');
    expect(parqExpired(done, new Date('2027-01-14T10:00:00Z'))).toBe(false);
    expect(parqExpired(done, new Date('2027-01-15T10:00:00Z'))).toBe(true);
  });
});
