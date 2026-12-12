import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { onboard } from './helpers';
// Timing for a large synthetic export. Run: node scripts/make-big-export.mjs /tmp/big-export.zip && BIG_EXPORT=/tmp/big-export.zip npx playwright test e2e/perf.spec.ts
const file = process.env.BIG_EXPORT;
test.skip(!file || !existsSync(file), 'set BIG_EXPORT to a zip made by scripts/make-big-export.mjs');
test.setTimeout(300_000);

test('large Health export imports and reports time', async ({ page }) => {
  await page.goto('./');
  await onboard(page);
  await page.getByRole('button', { name: 'Data' }).click();
  const t0 = Date.now();
  await page.locator('input[type=file]').setInputFiles(file!);
  await expect(page.getByText(/imported \d[\d,]* daily values/i)).toBeVisible({ timeout: 290_000 });
  const ms = Date.now() - t0;
  console.log(`IMPORT_MS ${test.info().project.name} ${ms}`);
  test.info().annotations.push({ type: 'import (ms)', description: String(ms) });
});
