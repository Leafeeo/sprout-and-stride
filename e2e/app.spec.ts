import { onboard } from './helpers';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { exportXml, exportZip, rec } from '../tests/fixtures/makeExport';

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}


test('full flow: onboarding, Shortcut import, logging, no outside requests, encrypted storage', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL!)) outside.push(r.url());
  });
  const started = Date.now();
  await page.goto('./');
  await expect(page.getByText(/hi, i'm pip/i)).toBeVisible();
  const firstPaintMs = Date.now() - started;
  test.info().annotations.push({ type: 'first screen (ms)', description: String(firstPaintMs) });
  await onboard(page);

  // Shortcut hand-off through the # part of the address.
  const payload = encodeURIComponent(JSON.stringify({ v: 1, day: today(), steps: '8,123', sleepMin: 421, restingHr: 57 }));
  await page.goto(`./#hs=${payload}`);
  await expect(page.getByText('8,123')).toBeVisible();
  await expect(page.getByText('7 h 1 min')).toBeVisible();
  await expect(page.getByRole('status')).toContainText(/updated from apple health/i);
  expect(new URL(page.url()).hash).toBe('');

  // One-tap water log.
  await page.getByRole('button', { name: /\+ water \(0\)/i }).click();
  await expect(page.getByRole('button', { name: /\+ water \(1\)/i })).toBeVisible();

  // Red flag from a symptom chip.
  await page.getByRole('button', { name: /^symptom$/i }).click();
  await page.getByRole('button', { name: /chest pain or pressure/i }).click();
  await expect(page.getByRole('alertdialog')).toContainText(/stop and get medical help/i);
  await page.getByRole('button', { name: /i've read this/i }).click();

  // Raw IndexedDB holds no readable values, and the key survived a reload (CryptoKey stored in IndexedDB).
  const raw = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((res, rej) => {
      const r = indexedDB.open('sprout-and-stride');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const all = (store: string) =>
      new Promise<unknown[]>((res) => {
        const q = db.transaction(store).objectStore(store).getAll();
        q.onsuccess = () => res(q.result);
      });
    const dump = JSON.stringify([await all('metrics'), await all('logs'), await all('profile')], (_k, v) =>
      v instanceof ArrayBuffer ? Array.from(new Uint8Array(v)) : v instanceof Uint8Array ? Array.from(v) : v,
    );
    db.close();
    return dump;
  });
  expect(raw).not.toContain('8123');
  expect(raw).not.toContain('Chest pain');
  expect(raw).not.toContain('cleared');
  await page.reload();
  await expect(page.getByText('8,123')).toBeVisible();

  expect(outside).toEqual([]);
});

test('Health export zip imports in a worker', async ({ page }) => {
  await page.goto('./');
  await onboard(page);
  await page.getByRole('button', { name: 'Data' }).click();
  const xml = exportXml(
    rec('HKQuantityTypeIdentifierStepCount', 'Apple Watch', 'count', '4321', `${today()} 09:00:00 +0000`) +
      rec('HKQuantityTypeIdentifierRestingHeartRate', 'Apple Watch', 'count/min', '55', `${today()} 07:00:00 +0000`),
  );
  await page.locator('input[type=file]').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from(exportZip(xml)) });
  await expect(page.getByText(/imported 2 daily values/i)).toBeVisible();
  await expect(page.getByRole('cell', { name: /4,321 steps/ })).toBeVisible();
});

test('works offline after the first visit', async ({ page, context, browserName }) => {
  await page.goto('./');
  await expect(page.getByText(/hi, i'm pip/i)).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // let the worker control the page and cache assets
  await expect(page.getByText(/hi, i'm pip/i)).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/hi, i'm pip/i)).toBeVisible();
  test.info().annotations.push({ type: 'offline', description: browserName });
});

test('no automatically detectable accessibility violations on key screens', async ({ page }) => {
  await page.goto('./');
  const check = async (label: string) => {
    await page.waitForTimeout(400); // let entrance animations finish
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(r.violations.map((v) => `${label}: ${v.id} (${v.nodes.length})`)).toEqual([]);
  };
  await check('welcome');
  await page.getByRole('button', { name: /let's start/i }).click();
  await page.getByRole('button', { name: /i understand/i }).click();
  await page.getByRole('button', { name: /18 to 44/i }).click();
  await check('par-q');
  await page.goto('./');
  await onboard(page);
  await check('home');
  await page.getByRole('button', { name: 'Data' }).click();
  await check('data');
  await page.getByRole('button', { name: 'Settings' }).click();
  await check('settings');
  await page.getByRole('button', { name: 'Today' }).click();
  await page.getByRole('button', { name: /^workout$/i }).click();
  await check('log sheet');
});

test('text stays usable at 200% size', async ({ page }) => {
  await page.goto('./');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await onboard(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
