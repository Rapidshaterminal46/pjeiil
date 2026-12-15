// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { expect, test } from '@playwright/test';
import { installApiMocks, trackRuntimeFailures } from './support';

test.beforeEach(async ({ page }) => {
  await installApiMocks(page);
});

test('public landing presents SPECIES and reaches the app and demo', async ({ page }) => {
  const runtime = trackRuntimeFailures(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /Strategies evolve/i })).toBeVisible();
  await expect(page.getByAltText(/Charles Darwin/i)).toBeVisible();
  await expect(page.getByText(/VARIATION · SELECTION · INHERITANCE/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Enter SPECIES' }).first()).toBeVisible();
  await expect(page.getByText('Launch Demo')).toHaveCount(0);
  await expect(page.locator('a[href="/ai"]')).toHaveCount(0);

  await page.getByRole('link', { name: 'Enter SPECIES' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();

  await page.goto('/');
  await page.getByRole('link', { name: 'Explore the interactive demo' }).first().click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole('heading', { name: 'Which strategy should survive?' })).toBeVisible();
  runtime.assertClean();
});

test('application shell navigates through the major product sections', async ({ page }) => {
  const runtime = trackRuntimeFailures(page);
  await page.goto('/app');

  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();

  const sections = [
    { name: 'Experiments', path: '/experiments', heading: 'Experiments' },
    { name: 'Evolution', path: '/evolution', heading: 'Select an experiment' },
    { name: 'Lineage', path: '/lineage', heading: 'Trace strategy ancestry' },
    { name: 'Paper', path: '/paper', heading: 'Alpaca Paper' },
  ] as const;

  for (const section of sections) {
    await page.getByRole('link', { name: section.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${section.path.replace('/', '\\/')}$`));
    await expect(page.getByRole('heading', { name: section.heading })).toBeVisible();
  }
  runtime.assertClean();
});

test('Copilot opens and closes in place on app routes', async ({ page }) => {
  const runtime = trackRuntimeFailures(page);
  await page.goto('/app');

  await page.getByRole('button', { name: 'Open SPECIES AI' }).click();
  await expect(page.getByText('Quant Research Copilot')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Message SPECIES AI' })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle recent conversations' }).click();
  await expect(page.getByText('Submission research review')).toBeVisible();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole('button', { name: 'Close SPECIES AI' }).click();
  await expect(page.getByText('Quant Research Copilot')).toBeHidden();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto('/evolution');
  await page.getByRole('button', { name: 'Open SPECIES AI' }).click();
  await expect(page.getByText('Quant Research Copilot')).toBeVisible();
  await expect(page).toHaveURL(/\/evolution$/);
  await page.getByRole('button', { name: 'Close SPECIES AI' }).click();
  await expect(page).toHaveURL(/\/evolution$/);
  runtime.assertClean();
});

test('interactive demo advances through the real chapter flow', async ({ page }) => {
  const runtime = trackRuntimeFailures(page);
  await page.goto('/demo');

  await expect(page.getByRole('heading', { name: 'Which strategy should survive?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: '24 candidate strategies' })).toBeVisible();
  await expect(page.getByText(/Momentum · Mean Reversion · Breakout · Volatility/)).toBeVisible();
  runtime.assertClean();
});

test('experiment detail opens its persisted evolution run and switches generation', async ({
  page,
}) => {
  const runtime = trackRuntimeFailures(page);
  await page.goto('/experiments');

  await page.getByRole('link', { name: 'Open experiment' }).click();
  await expect(page).toHaveURL(/\/experiments\/exp-041$/);
  await expect(
    page.getByRole('heading', { name: 'Volatility-adaptive index spreads' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Open Evolution Lab' }).click();
  await expect(page).toHaveURL(/\/evolution\?experiment=exp-041&run=run-041/);
  await expect(page.getByRole('heading', { name: 'Best fitness by generation' })).toBeVisible();
  await page.getByRole('button', { name: 'G2' }).click();
  await expect(page).toHaveURL(/generation=2/);
  await expect(page.getByRole('heading', { name: 'Generation 2' })).toBeVisible();
  runtime.assertClean();
});

test('critical deep links resolve in the browser and removed AI route redirects home', async ({
  page,
}) => {
  const runtime = trackRuntimeFailures(page);
  const deepLinks = ['/', '/app', '/demo', '/experiments', '/evolution', '/lineage', '/paper'];

  for (const path of deepLinks) {
    await page.goto(path);
    await expect(page.locator('body')).toContainText('SPECIES');
    await expect(page.getByText(/Application error|Router error/i)).toHaveCount(0);
  }

  await page.goto('/ai');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /Strategies evolve/i })).toBeVisible();
  runtime.assertClean();
});
