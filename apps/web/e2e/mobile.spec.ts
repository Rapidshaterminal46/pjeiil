// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { expect, test } from '@playwright/test';
import { installApiMocks, trackRuntimeFailures } from './support';

test.beforeEach(async ({ page }) => {
  await installApiMocks(page);
});

test('mobile landing and Copilot remain usable without horizontal overflow', async ({ page }) => {
  const runtime = trackRuntimeFailures(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /Strategies evolve/i })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Enter SPECIES' }).first()).toBeVisible();
  const landingHasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(landingHasOverflow).toBe(false);

  await page.getByRole('link', { name: 'Enter SPECIES' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();

  await page.getByRole('button', { name: 'Open SPECIES AI' }).click();
  await expect(page.getByRole('textbox', { name: 'Message SPECIES AI' })).toBeVisible();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole('button', { name: 'Close SPECIES AI' }).click();
  await expect(page.getByText('Quant Research Copilot')).toBeHidden();
  await expect(page).toHaveURL(/\/app$/);
  runtime.assertClean();
});
