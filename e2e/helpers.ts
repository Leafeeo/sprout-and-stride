import { expect, type Page } from '@playwright/test';

export async function onboard(page: Page) {
  await page.getByRole('button', { name: /let's start/i }).click();
  await page.getByRole('button', { name: /i understand/i }).click();
  await page.getByRole('button', { name: /18 to 44/i }).click();
  for (let i = 1; i <= 7; i++) await page.getByRole('group', { name: `Question ${i}` }).getByRole('button', { name: 'NO' }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /save and continue/i }).click();
  await page.getByRole('group', { name: 'Pregnancy' }).getByRole('button', { name: 'NO' }).click();
  await page.getByRole('group', { name: 'Recent surgery' }).getByRole('button', { name: 'NO' }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /rarely active/i }).click();
  await page.getByRole('button', { name: /sleep better/i }).click();
  await page.getByRole('group', { name: 'Wheelchair use' }).getByRole('button', { name: 'NO' }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /finish setup/i }).click();
  await expect(page.getByText(/daily sessions arrive in the next update/i)).toBeVisible();
}
