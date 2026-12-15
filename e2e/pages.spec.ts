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

test('track: scatter inside its frame', async ({ page }) => {
  await page.goto('/track-record');
  const frame = await page.locator('.sc-frame').boundingBox();
  const pts = page.locator('.sc-pt');
  expect(await pts.count()).toBeGreaterThan(10);
  expect(Math.abs(frame!.width - frame!.height)).toBeLessThan(1); // square
  for (const b of await pts.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }))) {
    expect(b.x).toBeGreaterThanOrEqual(frame!.x - 6);
    expect(b.y).toBeGreaterThanOrEqual(frame!.y - 6);
    expect(b.x + b.w).toBeLessThanOrEqual(frame!.x + frame!.width + 6);
    expect(b.y + b.h).toBeLessThanOrEqual(frame!.y + frame!.height + 6);
  }
});

test('track: expand a match', async ({ page }) => {
  await page.goto('/track-record');
  const first = page.locator('.expander').first();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.detail-row').first()).toBeHidden();
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  const row = page.locator('.detail-row').first();
  await expect(row).toBeVisible();
  const n = Number(await page.locator('.tr-table tbody tr:not(.detail-row)').first().locator('td.num').first().textContent());
  await expect(row.locator('.res')).toHaveCount(n);
  await expect(row.locator('.res').first()).toHaveText(/^(hit|miss)$/);
});

test('method: one column with interval bars', async ({ page }) => {
  await page.goto('/methodology');
  await expect(page.getByRole('heading', { name: 'Tested and dropped' })).toBeVisible();
  const w = await page.locator('.doc.method').evaluate((el) => {
    const cs = getComputedStyle(el);
    return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  });
  const ch = await page.locator('.doc.method').evaluate((el) => { const s = document.createElement('span'); s.style.width = '68ch'; s.style.display = 'block'; el.appendChild(s); const v = s.getBoundingClientRect().width; s.remove(); return v; });
  expect(w).toBeLessThanOrEqual(ch + 1);
  // every finding or dropped idea with numbers has exactly one interval bar: 2 tested gains + 1 dropped in the demo data
  await expect(page.locator('svg.ivbar')).toHaveCount(3);
  await expect(page.locator('svg.ivbar').first()).toHaveAttribute('aria-label', /^3\.2 points, 95% range 2\.7 to 3\.7/);
});
