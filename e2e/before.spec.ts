import { expect, test } from '@playwright/test';

// Before the match on the Tactical board (design doc §7.2), demo data.
const URL = '/before?opp=alpha&map=haven';

test('before: board', async ({ page }) => {
  await page.goto(URL);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How Demo Team Alpha plays Haven');
  const rows = page.locator('.spotlist .row');
  await expect(rows.first()).toBeVisible();
  await expect(page.locator('.board-map .sm')).toHaveCount(await rows.count());
  await expect(page.getByText('Spots are where the player stood when they used the ability.')).toBeVisible();
});

test('before: select a spot', async ({ page }) => {
  await page.goto(URL);
  const row = page.locator('.spotlist .row').first();
  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  const n = Number((await row.locator('.nums b').textContent())!.trim());
  await expect(page.locator('.spotrounds .sd')).toHaveCount(n);
  await expect(page.locator('.spotrounds .ring')).toHaveCount(1);
  await expect(page.locator('.spotrounds .sd-tag').first()).toHaveText(/G\d+ R\d+|\d+ rounds/);
});

test('before: bar colours', async ({ page }) => {
  await page.goto('/before?opp=bravo&map=haven'); // has defence sentinel habits
  const bar = (label: string) => page.locator(`.spotlist .row:has(.sm.${label}) .bar.them`).first();
  await expect(bar('habit')).toHaveCSS('background-color', 'rgb(242, 201, 76)');
  await expect(bar('standard')).not.toHaveCSS('background-color', 'rgb(242, 201, 76)');
});

test('before: filters', async ({ page }) => {
  await page.goto(URL);
  const utility = page.getByRole('radiogroup', { name: 'Utility' });
  const first = utility.getByRole('radio', { name: /^Sentinel/ }); // default; "All utility" sits above it
  await expect(first).toHaveAttribute('aria-checked', 'true');
  await expect(utility.locator('[tabindex="0"]')).toHaveCount(1);
  await first.focus();
  await page.keyboard.press('ArrowUp');
  await expect(utility.getByRole('radio', { name: /^All utility/ })).toHaveAttribute('aria-checked', 'true');
  await expect(utility.getByRole('radio', { name: /^All utility/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const use = page.getByRole('radiogroup', { name: 'Sentinel use' });
  await use.getByRole('radio', { name: /^Setup\s*\d/ }).click();
  await expect(page).toHaveURL(/use=setup/);
  for (const r of await use.getByRole('radio').all()) {
    if ((await r.locator('.n').count()) === 0) continue; // "Setup and used" has no count of its own
    const n = Number(await r.locator('.n').textContent());
    if (n === 0) await expect(r).toBeDisabled();
  }
});

test('before: league toggle', async ({ page }) => {
  await page.goto(URL);
  const toggle = page.getByRole('group', { name: 'Map layer' });
  await toggle.getByRole('button', { name: 'League' }).click();
  await expect(page.locator('.board-map .sm')).toHaveCount(0);
  await expect(page.locator('.board-map .disc').first()).toBeAttached();
  await toggle.getByRole('button', { name: 'Both' }).click();
  await expect(page.locator('.board-map .sm').first()).toBeVisible();
  await expect(page.locator('.board-map .disc').first()).toBeAttached();
});

test('before: map with no games', async ({ page }) => {
  await page.goto('/before?opp=alpha&map=abyss');
  await expect(page.getByText('No earlier games for Demo Team Alpha on Abyss, so this shows Haven.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How Demo Team Alpha plays Haven');
  await expect(page.locator('select[aria-label="Map (top bar)"] option[value="abyss"]')).toBeDisabled();
});

test('before: filters leave nothing', async ({ page }) => {
  await page.goto(`${URL}&player=Nobody`);
  await expect(page.getByText('No spots match these filters.')).toBeVisible();
  await expect(page.locator('.board-map .sm')).toHaveCount(0);
  await page.locator('.board-side').getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.locator('.spotlist .row').first()).toBeVisible();
});

test('before: no sideways scroll at 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  await page.locator('.spotlist .row').first().click();
  await expect(page.locator('.spotrounds .sd').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('before: the section below spans the board on wide screens (no empty column under the map)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL);
  await expect(page.locator('.spotlist .row').first()).toBeVisible();
  const map = (await page.locator('.board-map').boundingBox())!;
  const below = (await page.locator('.board-below').boundingBox())!;
  expect(Math.abs(below.x - map.x)).toBeLessThanOrEqual(1);
  expect(below.y).toBeGreaterThanOrEqual(map.y + map.height - 1);
});

test('before: the Operator panel lists only maps the opponent played', async ({ page }) => {
  await page.goto(URL);
  const op = page.locator('.board-below').getByText('Compare two players').locator('xpath=ancestor::*[contains(@class,"card")][1]');
  await expect(op).toBeVisible();
  await expect(op.getByText('Abyss')).toHaveCount(0);
  await expect(op.getByText('Haven').first()).toBeAttached();
});

test('before: callout labels never sit under spot marks', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/before?opp=bravo&map=haven');
  await page.locator('.spotlist .row').first().click();
  await expect(page.locator('.spotrounds .sd').first()).toBeVisible();
  await page.waitForTimeout(300);
  const hits = await page.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect();
    const ov = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const marks = [...document.querySelectorAll('.board-map .sm, .spotrounds .sd, .spotrounds .sd-tag')].map(box);
    return [...document.querySelectorAll<HTMLElement>('.board-map .tape:not(.site)')]
      .filter((t) => getComputedStyle(t).visibility !== 'hidden')
      .filter((t) => { const r = box(t); return marks.some((m) => ov(r, m) >= 0.2 * r.width * r.height); })
      .map((t) => t.textContent);
  });
  expect(hits).toEqual([]);
});

test('before: the last spot row is clear of the list-edge fade once scrolled to the end', async ({ page }) => {
  await page.goto('/before?opp=bravo&map=haven');
  const list = page.locator('.spotlist');
  await expect(list.locator('.row').first()).toBeVisible();
  await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  const box = (await list.boundingBox())!;
  const last = (await list.locator('.row').last().boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(box.y + box.height - 24);
});

test('before: on a phone the filters come first, then the map, then the list, on screen and in the DOM', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  await expect(page.locator('.spotlist .row').first()).toBeVisible();
  const order = await page.evaluate(() => {
    const e = ['.board-col', '.board-map', '.board-side'].map((s) => document.querySelector(s)!);
    const ok = (a: Element, b: Element) => a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return ok(e[0], e[1]) && ok(e[1], e[2]);
  });
  expect(order).toBe(true);
  const more = page.getByRole('button', { name: /^Setup, player and time/ });
  await expect(page.locator('#who')).toBeHidden();
  await more.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('radiogroup', { name: 'Sentinel use' }).getByRole('radio', { name: /^Setup\s*\d/ }).click();
  await more.click();
  await expect(page.locator('#who')).toBeHidden();
  await expect(more).toContainText('Setup, Everyone, all times'); // folded filters still say what is on
});

test('before: the Operator map shows a dot per round, and its counts follow the time window', async ({ page }) => {
  await page.goto(URL);
  const card = page.locator('.opmap');
  await expect(card.getByRole('heading', { name: 'Where they hold the Operator on defence' })).toBeVisible();
  const seen = async (col: number) => Number(await card.locator('tbody tr').last().locator('td').nth(col).textContent());
  await expect(card.locator('.opdot')).toHaveCount(await seen(0));
  await expect(card.locator('.lead')).toContainText(`of ${await seen(0)} rounds on defence in the first 20 seconds.`);
  await card.getByRole('button', { name: '20–40 s' }).click();
  await expect(card.locator('.opdot')).toHaveCount(await seen(1));
  await page.getByRole('radio', { name: 'Attack' }).click();
  await expect(card.getByRole('heading', { name: 'Where they hold the Operator on attack' })).toBeVisible();
});
