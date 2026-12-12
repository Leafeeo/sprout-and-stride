import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { App } from '../src/App';
import { Store } from '../src/data/db';
import { GENERAL_QUESTIONS } from '../src/core/parq';
import { dayKeyOf } from '../src/core/dates';

let n = 0;
async function freshStore() {
  return Store.open(`ui-db-${++n}-${Math.random()}`);
}

beforeEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
});

const click = async (name: RegExp | string) => fireEvent.click(await screen.findByRole('button', { name }));

async function onboardAllNo() {
  await click(/let's start/i);
  await click(/i understand/i);
  await click(/18 to 44/i);
  await screen.findByText('GENERAL HEALTH QUESTIONS');
  for (const q of GENERAL_QUESTIONS) {
    const group = screen.getByRole('group', { name: `Question ${q.number}` });
    fireEvent.click(group.querySelectorAll('button')[1]!); // NO
  }
  await click(/^continue$/i);
  await screen.findByText(/you can become more physically active/i);
  fireEvent.click(screen.getByRole('checkbox'));
  await click(/save and continue/i);
  await screen.findByText(/two more questions/i);
  fireEvent.click(screen.getByRole('group', { name: 'Pregnancy' }).querySelectorAll('button')[1]!);
  fireEvent.click(screen.getByRole('group', { name: 'Recent surgery' }).querySelectorAll('button')[1]!);
  await click(/^continue$/i);
  await screen.findByText(/what would you like to work on/i);
  await click(/rarely active/i);
  await click(/move more/i);
  fireEvent.click(screen.getByRole('group', { name: 'Wheelchair use' }).querySelectorAll('button')[1]!);
  await click(/^continue$/i);
  await screen.findByText(/bring in your apple health data/i);
  await click(/finish setup/i);
}

describe('App', () => {
  it('runs onboarding with an all-NO PAR-Q+ and lands on the home screen', async () => {
    const store = await freshStore();
    render(<App store={store} />);
    await screen.findByText(/hi, i'm pip/i);
    await onboardAllNo();
    await screen.findByText(/daily sessions arrive in the next update/i);
    const p = await store.getProfile();
    expect(p.parq?.outcome).toBe('cleared');
    expect(p.onboardedAt).toBeTruthy();
    expect(screen.queryByText(/taking it gently/i)).toBeNull();
  });

  it('stops under-18s', async () => {
    const store = await freshStore();
    render(<App store={store} />);
    await screen.findByText(/hi, i'm pip/i);
    await click(/let's start/i);
    await click(/i understand/i);
    await click(/under 18/i);
    await screen.findByText(/this app is for adults/i);
    expect(screen.queryByText('GENERAL HEALTH QUESTIONS')).toBeNull();
  });

  it('shows follow-up pages after a YES and advises further information on a sub-question YES', async () => {
    const store = await freshStore();
    render(<App store={store} />);
    await screen.findByText(/hi, i'm pip/i);
    await click(/let's start/i);
    await click(/i understand/i);
    await click(/45 to 64/i);
    await screen.findByText('GENERAL HEALTH QUESTIONS');
    for (const [i, q] of GENERAL_QUESTIONS.entries()) {
      const group = screen.getByRole('group', { name: `Question ${q.number}` });
      fireEvent.click(group.querySelectorAll('button')[i === 0 ? 0 : 1]!);
    }
    await click(/^continue$/i);
    await screen.findByText(/FOLLOW-UP QUESTIONS/);
    for (let s = 1; s <= 10; s++) {
      const g = screen.getByRole('group', { name: `Follow-up question ${s}` });
      fireEvent.click(g.querySelectorAll('button')[s === 4 ? 0 : 1]!);
    }
    fireEvent.click(screen.getByRole('group', { name: 'Question 4a.' }).querySelectorAll('button')[1]!);
    fireEvent.click(screen.getByRole('group', { name: 'Question 4b.' }).querySelectorAll('button')[0]!);
    await click(/^continue$/i);
    await screen.findByText(/get further advice before becoming more active/i);
    expect(screen.getByRole('link', { name: /ePARmed-X\+/ })).toBeTruthy();
  });

  it('imports Shortcut data from the address and shows it with its source', async () => {
    const store = await freshStore();
    await store.saveProfile({ onboardedAt: new Date().toISOString(), ageBand: '18-44', parq: { answers: {}, outcome: 'cleared', completedAt: new Date().toISOString(), version: 'x' } });
    const today = dayKeyOf(new Date());
    history.replaceState(null, '', '/#hs=' + encodeURIComponent(JSON.stringify({ v: 1, day: today, steps: '8,123', restingHr: 58 })));
    render(<App store={store} />);
    await screen.findByText('8,123');
    expect(screen.getAllByText(/Apple Health via Shortcut/).length).toBeGreaterThan(0);
    await screen.findByRole('status');
    expect(location.hash).toBe('');
  });

  it('shows the stop-and-seek-care screen for a red-flag note, and logs water in one tap', async () => {
    const store = await freshStore();
    await store.saveProfile({ onboardedAt: new Date().toISOString(), ageBand: '18-44', parq: { answers: {}, outcome: 'cleared', completedAt: new Date().toISOString(), version: 'x' } });
    render(<App store={store} />);
    await screen.findByText(/daily sessions arrive/i);
    await click(/\+ water \(0\)/i);
    await screen.findByRole('button', { name: /\+ water \(1\)/i });
    await click(/^note$/i);
    const box = await screen.findByRole('textbox', { name: /note/i });
    fireEvent.input(box, { target: { value: 'Felt chest pain on the stairs' } });
    await click(/save note/i);
    await screen.findByRole('alertdialog');
    expect(screen.getByText(/stop and get medical help/i)).toBeTruthy();
    expect(screen.getByText(/emergency number/i)).toBeTruthy();
  });
});
