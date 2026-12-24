import { expect, test, type Page } from '@playwright/test';

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });

// Follows the coach walkthrough from the checklist, plus the new modal/popover/chart/topbar pieces.
test('demo walkthrough', async ({ page }) => {
  const errors = watchErrors(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /^See where your team was predictable last match/, level: 1 })).toBeVisible();
  await expect(page.getByText("Demo data", { exact: true }).first()).toBeVisible();
  await expect(page.locator('main').getByText('51%')).toHaveCount(0); // headline stat removed from home

  // Before match (Tactical board, design doc §7.2)
  await page.getByRole('link', { name: 'Scout an opponent' }).click();
  await expect(page.getByRole('heading', { name: /^How Demo Team Bravo plays/, level: 1 })).toBeVisible();
  await expect(page.locator('.board-map .sm.habit').first()).toBeVisible(); // the first view must show what the product is for
  await page.locator('.spotlist .row').first().click();
  await expect(page.locator('.spotlist .row').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Why this label:')).toBeVisible();

  // evidence modal
  await page.getByRole('button', { name: /behind this spot/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('row').nth(2)).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  // topbar selectors drive the page
  await page.getByLabel('Opponent (top bar)').selectOption('alpha');
  await expect(page.getByRole('heading', { name: 'How Demo Team Alpha plays Haven', level: 1 })).toBeVisible();
  await page.getByLabel('Opponent (top bar)').selectOption('bravo');
  await expect(page).toHaveURL(/opp=bravo/);
  await expect(page.getByRole('heading', { name: 'How Demo Team Bravo plays Haven', level: 1 })).toBeVisible();
  await page.getByLabel('Map (top bar)').selectOption('bind');
  await expect(page).toHaveURL(/map=bind/);

  // side + utility + player filters
  await page.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: 'Attack' }).click();
  await expect(page).toHaveURL(/side=attack/);
  await page.getByRole('radiogroup', { name: 'Utility' }).getByRole('radio', { name: /^Smokes/ }).click();
  await expect(page.locator('.board-map .sm').first()).toBeVisible();
  await page.getByLabel('Player or agent').selectOption({ index: 1 });
  await expect(page.locator('.board-map .sm').first()).toBeVisible();

  // thin map: all too few
  await page.goto('/before?opp=alpha&map=ascent');
  await expect(page.locator('.board-map .sm.habit')).toHaveCount(0);
  await expect(page.locator('.board-map .sm.too_few').first()).toBeVisible();

  // empty filter combination shows guidance
  await page.goto('/before?opp=alpha&map=haven&side=defence&cat=sentinel&player=Tarn');
  await expect(page.getByText('No spots match these filters')).toBeVisible();

  // operator compare: folded by default, opens on click
  await page.getByText('Compare two players across maps and sides').click();
  await expect(page.getByText('Share of rounds on the Operator')).toBeVisible();

  // printable brief
  await page.goto('/before?opp=alpha&map=haven');
  await page.getByRole('link', { name: 'Open printable brief' }).click();
  await expect(page.getByRole('heading', { name: /Scouting report/ })).toBeVisible();
  await expect(page.locator('.report-page')).toHaveCount(1);
  await page.getByLabel('Map (top bar)').selectOption('all');
  await expect(page.locator('.report-page')).toHaveCount(3);

  // After the match (Tactical board)
  await nav(page, 'After the match').click();
  await expect(page.getByRole('heading', { name: 'Where we got readable' })).toBeVisible();
  await expect(page.getByText('Same setup or standing spot in 3 or more rounds of one half')).toBeVisible();
  const first = page.locator('.board .finding').first();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  const count = Number(await first.locator('.count').evaluate((el) => el.firstChild?.textContent ?? '0'));
  await expect(page.locator('.rd.hit')).toHaveCount(count);
  await expect(page.locator('.cn')).toHaveText(String(count));

  // a round from the ladder, then the arrow keys (one tab stop)
  await page.locator('.rung[data-r="9"]').click();
  await expect(page.getByText('Round 9: last known positions by about 20 s')).toBeVisible();
  await page.locator('.rung[aria-selected="true"]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText('Round 10: last known positions by about 20 s')).toBeVisible();
  await expect(page.locator('.rung[tabindex="0"]')).toHaveCount(1);

  // replay starts and stops with R
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: 'Stop replay' })).toBeVisible();
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: 'Replay round' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy link to this finding' })).toBeVisible();

  // clean match, overtime
  await page.goto('/after?match=demo-m2');
  await expect(page.getByText('No setup or standing spot was repeated in 3 or more rounds of a half in this match.')).toBeVisible();
  await page.goto('/after?match=demo-m3');
  await expect(page.locator('.ladder-break', { hasText: 'Overtime' })).toBeVisible();
  await expect(page.locator('.rung[data-r="25"]')).toBeVisible();

  // Methodology + track record
  await nav(page, "Method").click();
  await expect(page.getByText('+3.2 pts').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tested and dropped' })).toBeVisible();
  await expect(page.locator('svg.ivbar').first()).toBeVisible();
  await page.getByRole('navigation', { name: 'On this page' }).getByRole('link', { name: 'Checked against past matches' }).click();
  await expect(page.getByText(/Within 10 points of what happened/)).toBeVisible();
  await expect(page.locator('figure.chart')).toHaveCount(1);

  // help modal
  await page.getByRole('button', { name: 'Help' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  expect(errors).toEqual([]);
});

// Visits every link on the Demo Guide (fresh tab per link, so dev-mode module loading cannot exhaust the browser).
test('every demo guide link renders', async ({ page, context }) => {
  test.setTimeout(480_000);
  await page.goto('/demo');
  await page.locator('main a').first().waitFor();
  const hrefs = await page.locator('main a').evaluateAll((as) => [...new Set(as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(60);
  const failures: string[] = [];
  for (const h of hrefs) {
    const p = await context.newPage();
    const errors = watchErrors(p);
    try {
      await p.goto(h);
      await expect(p.locator('main h1').first()).toBeVisible();
      const state = new URL(h, 'http://x').searchParams.get('state');
      if (!state) {
        await expect(p.locator('.state-error')).toHaveCount(0);
        if (h.startsWith('/before')) await expect(p.locator('.board-map .sm, .board-map .disc, .empty-spots').first()).toBeVisible(); // league view: discs only
        if (h.startsWith('/after')) await expect(p.locator('.rung').first()).toBeVisible();
        if (h.startsWith('/report')) await expect(p.locator('.report-page').first()).toBeVisible();
      }
      if (state === 'error') await expect(p.getByRole('alert')).toBeVisible();
      if (state === 'loading') await expect(p.getByRole('status').first()).toBeVisible();
      if (errors.length) failures.push(h + ': ' + errors.join('; '));
    } catch (err) {
      failures.push(h + ': ' + String(err).slice(0, 200));
    } finally {
      await p.close();
    }
  }
  expect(failures).toEqual([]);
});
