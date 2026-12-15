import { expect, test } from '@playwright/test';

// Plan 3 pages (design doc §7.3-7.7), on demo data.

test('home: finding still', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cold Read shows where a team gets readable, round by round, with the rounds behind every claim.');
  const still = page.locator('.home-still');
  await expect(still.locator('.rd').first()).toBeVisible();
  const n = Number((await still.locator('.home-claim').textContent())!.match(/in (\d+) of/)![1]);
  await expect(still.locator('.rd.hit')).toHaveCount(n);
  await expect(still.locator('.strip .on')).toHaveCount(n);
  await expect(still.locator('.ring')).toHaveCount(1);
});

test('home: buttons', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Review our last match' }).click();
  await expect(page).toHaveURL(/\/after\?match=demo-m5$/);
  await page.goto('/');
  await page.getByRole('link', { name: 'Scout an opponent' }).click();
  await expect(page).toHaveURL(/\/before$/);
});

test('home: clean last match and other states', async ({ page }) => {
  await page.goto('/?state=empty');
  await expect(page.getByText('No spot was used in 3 or more rounds of a half in our last match.')).toBeVisible();
  await expect(page.locator('.ring')).toHaveCount(0);
  await page.goto('/?state=loading');
  await expect(page.getByRole('status')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Review our last match' })).toBeVisible();
  await page.goto('/?state=error');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Scout an opponent' })).toBeVisible();
});
