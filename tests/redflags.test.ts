import { describe, expect, it } from 'vitest';
import { detectRedFlags } from '../src/core/redflags';

const kinds = (t: string) => detectRedFlags(t).map((m) => m.kind);

describe('detectRedFlags triggers', () => {
  const cases: [string, string][] = [
    ['chest pain during my run', 'chest-pain'],
    ['Chest pian after stairs', 'chest-pain'],
    ['felt pressure in my chest', 'chest-pain'],
    ['tightness across the chest', 'chest-pain'],
    ['my chest feels tight', 'chest-pain'],
    ['I fainted after the workout', 'fainting'],
    ['nearly passed out', 'fainting'],
    ['blacked out for a second', 'fainting'],
    ['feinted at the gym', 'fainting'],
    ['severe shortness of breath', 'breathing'],
    ['shortness of breth on stairs', 'breathing'],
    ["couldn't breathe properly", 'breathing'],
    ['struggling to catch my breath', 'breathing'],
    ['face drooping on one side', 'stroke-signs'],
    ['sudden numbness in my arm', 'stroke-signs'],
    ['slurred speech this morning', 'stroke-signs'],
    ['very dizzy after standing', 'severe-dizziness'],
    ['the room is spinning', 'severe-dizziness'],
    ['heart racing and dizzy', 'heart-rhythm'],
    ['coughing up blood', 'coughing-blood'],
    ['worst headache of my life', 'sudden-severe-headache'],
    ['no pain but chest tightness', 'chest-pain'],
    ['Slept badly. Chest pain now.', 'chest-pain'],
  ];
  for (const [text, kind] of cases) {
    it(`"${text}" → ${kind}`, () => expect(kinds(text)).toContain(kind));
  }
});

describe('detectRedFlags does not trigger on clear negations or harmless text', () => {
  const cases = [
    'no chest pain today',
    "I don't have chest pain",
    'without dizziness this time',
    'great run, legs tired',
    'chest day at the gym, 3 sets bench',
    'breathing exercise felt calming',
    'a bit dizzy-free week',
    '',
  ];
  for (const text of cases) {
    it(`"${text}" → none`, () => expect(kinds(text)).toEqual([]));
  }
});
