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

// The map glides into the board. Chrome cancels a transition silently (e.g. when the target map is swapped out mid-glide),
// so check that it ran its whole length and ended on the loaded board.
test('home: map glides into the board', async ({ page }) => {
  for (const [label, url] of [['Review our last match', /\/after\?match=demo-m5$/], ['Scout an opponent', /\/before$/]] as const) {
    await page.goto('/');
    await expect(page.locator('.home-map .mapcanvas')).toBeVisible();
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (cb) => {
        const vt = start(cb);
        (window as unknown as { glide: Promise<number> }).glide = vt.ready.then(() => { const t = performance.now(); return vt.finished.then(() => performance.now() - t); });
        return vt;
      };
    });
    await page.getByRole('link', { name: label }).click();
    expect(await page.evaluate(() => (window as unknown as { glide: Promise<number> }).glide)).toBeGreaterThan(380);
    await expect(page).toHaveURL(url);
    await expect(page.locator('.board:not(.skeleton) .board-map .mapcanvas')).toBeVisible();
  }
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

test('report: print layout', async ({ page }) => {
  await page.setViewportSize({ width: 703, height: 1032 }); // the A4 content box (186 x 273 mm) at 96 dpi
  await page.goto('/report?opp=alpha&map=all');
  await expect(page.locator('.report-page')).toHaveCount(3); // Demo Team Alpha has games on Haven, Bind and Ascent
  await expect(page.locator('.report-page .rm').first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.topbar')).toBeHidden();
  await expect(page.locator('.statusbar')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Print this brief' })).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)');
  const sheets = page.locator('.report-page');
  for (let i = 0; i < 3; i++) {
    const s = sheets.nth(i);
    await expect(s.locator('.mapcanvas')).toHaveCount(2);
    expect(await s.evaluate((el) => getComputedStyle(el).breakAfter)).toBe(i < 2 ? 'page' : 'auto');
    expect((await s.boundingBox())!.height).toBeLessThanOrEqual(1032); // one A4 page per map
    // every spot shows its round count, and it matches the spot's label
    const marks = await s.locator('.rm').evaluateAll((els) => els.map((e) => [e.getAttribute('aria-label'), e.textContent]));
    expect(marks.length).toBeGreaterThan(0);
    for (const [label, n] of marks) expect(label).toMatch(new RegExp(`, ${n} rounds$`));
  }
  // habit marks print as a black outline with a hatched fill
  const habit = page.locator('.rm.habit').first();
  const st = await habit.evaluate((e) => { const cs = getComputedStyle(e, '::before'); return [cs.borderTopColor, cs.backgroundImage]; });
  expect(st[0]).toBe('rgb(0, 0, 0)');
  expect(st[1]).toContain('repeating-linear-gradient');
});

test('no sideways scroll at 390 px on Home, Track record, Method, Report and Demo guide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/track-record', '/methodology', '/report?opp=alpha&map=haven', '/demo']) {
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
