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
  await expect(page.getByRole('heading', { name: 'Cold Read', level: 1 })).toBeVisible();
  await expect(page.getByText("Demo data", { exact: true }).first()).toBeVisible();
  await expect(page.locator('main').getByText('51%')).toHaveCount(0); // headline stat removed from home
  await expect(page.locator('main .logo-svg').first()).toBeVisible(); // team crests

  // Before match
  await page.getByRole('link', { name: 'Scout an opponent' }).click();
  await expect(page.getByRole('heading', { name: /Before match/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Demo Team Alpha/ }).first()).toBeVisible();
  await page.locator('.spot').first().click();
  await expect(page.getByText('When in the round').first()).toBeVisible();
  await expect(page.getByText('Why this label:')).toBeVisible();

  // evidence modal
  await page.getByRole('button', { name: /rounds behind this spot/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('row').nth(2)).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  // legend popover
  await page.getByRole('button', { name: 'Legend' }).click();
  await expect(page.getByText('How to read the map')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('How to read the map')).toBeHidden();

  // charts
  await expect(page.locator('figure.chart').first()).toBeVisible();

  // topbar selectors drive the page
  await page.getByLabel('Opponent (top bar)').selectOption('bravo');
  await expect(page).toHaveURL(/opp=bravo/);
  await expect(page.locator('main').getByText(/Demo Team Bravo on Haven/)).toBeVisible();
  await page.getByLabel('Map (top bar)').selectOption('bind');
  await expect(page).toHaveURL(/map=bind/);

  // side + category + filters
  await page.getByRole('tab', { name: 'Attack' }).click();
  await expect(page).toHaveURL(/side=attack/);
  await page.getByLabel('Utility', { exact: true }).selectOption('smoke');
  await expect(page.locator('.spot').first()).toBeVisible();
  await page.getByLabel('Player', { exact: true }).selectOption({ index: 1 });
  await expect(page.locator('.spot').first()).toBeVisible();

  // thin map: all too few
  await page.goto('/before?opp=alpha&map=ascent');
  await expect(page.locator('.spot-habit')).toHaveCount(0);
  await expect(page.getByText(/Too few rounds/).first()).toBeVisible();

  // empty filter combination shows guidance
  await page.goto('/before?opp=alpha&map=haven&side=defence&cat=sentinel&player=Tarn');
  await expect(page.getByText('No spots match these filters')).toBeVisible();

  // operator compare
  await expect(page.getByRole('heading', { name: 'Compare two players' })).toBeVisible();

  // printable brief
  await page.goto('/before?opp=alpha&map=haven');
  await page.getByRole('link', { name: 'Open printable brief' }).click();
  await expect(page.getByRole('heading', { name: /Scouting report/ })).toBeVisible();
  await expect(page.locator('.report-page')).toHaveCount(1);
  await page.getByRole('button', { name: 'All maps' }).click();
  await expect(page.locator('.report-page')).toHaveCount(3);

  // After match
  await nav(page, 'After the match').click();
  await expect(page.getByRole('heading', { name: /After match/ })).toBeVisible();
  await expect(page.locator('.tl-cell.flag')).not.toHaveCount(0);
  await page.locator('.tl-cell.flag').first().click();
  await expect(page.getByRole('heading', { name: /minimap/ })).toBeVisible();
  await expect(page.getByText(/Operator: home/)).toBeVisible();
  await page.locator('.mk-cast').first().click();
  await expect(page.getByText(/Where it landed is not recorded/)).toBeVisible();
  await expect(page.getByText(/Ash set up at/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Match charts' })).toBeVisible();

  // player modal
  await page.getByRole('button', { name: /Ash, Cypher: open player detail/ }).click();
  await expect(page.getByRole('dialog').getByText('Flagged patterns')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  // keyboard: arrow key moves the selected round
  const before = await page.getByRole('heading', { name: /minimap/ }).textContent();
  await page.locator('.tl-cell[tabindex="0"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { name: /minimap/ })).not.toHaveText(before ?? '');

  // clean match, overtime, loss
  await page.getByLabel('Match', { exact: true }).selectOption({ index: 1 });
  await expect(page.getByText(/No setup or standing spot was repeated in 3 or more rounds/)).toBeVisible();
  await page.goto('/after?match=demo-m3');
  await page.getByRole('tab', { name: 'Overtime' }).click();
  await expect(page.locator('.tl-head')).toHaveCount(2);
  await page.goto('/after?match=demo-m4');
  await expect(page.locator('.tl-cell.flag').first()).toBeVisible();
  expect(await page.locator('.tl-cell.flag').count()).toBeGreaterThan(10);

  // cost column off by default, on with the demo toggle
  await page.goto('/after');
  await expect(page.getByText(/cost test has not passed/i)).toBeVisible();
  await page.goto('/after?cost=1');
  await expect(page.getByText(/PLACEHOLDER NUMBERS/)).toBeVisible();

  // Methodology + track record
  await nav(page, "Method").click();
  await expect(page.getByText('+3.2 pts').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tested and dropped' })).toBeVisible();
  await expect(page.locator('figure.chart').first()).toBeVisible();
  await nav(page, 'Track record').click();
  await expect(page.getByText('hit rate').first()).toBeVisible();
  await expect(page.getByText('✗ Miss').first()).toBeVisible();
  await expect(page.locator('figure.chart')).toHaveCount(2);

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
        if (h.startsWith('/before')) await expect(p.locator('.spot, .state-empty').first()).toBeVisible();
        if (h.startsWith('/after')) await expect(p.locator('.tl-cell').first()).toBeVisible();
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
