import { expect, test } from '@playwright/test';

// Widths the 22 Dec viewport audit fixed: nothing may stick out of the window there again.
const fixed = [
  { route: '/', widths: [999, 1000, 1366, 1920, 2560], selectors: ['.homepage', '.home-map'] },
  { route: '/before', widths: [320, 366, 367, 390, 699], selectors: ['.topbar .tabs', '.before-below .card .tscroll'] },
];

for (const { route, widths, selectors } of fixed) {
  for (const width of widths) {
    test(`${route} fits at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const { sideways, outside } = await page.evaluate((list) => {
        const edge = document.documentElement.clientWidth;
        const past = (el: Element) => {
          const r = el.getBoundingClientRect();
          return r.left < -0.5 || r.right > edge + 0.5;
        };
        return {
          sideways: document.documentElement.scrollWidth - edge,
          outside: list.filter((s) => [...document.querySelectorAll(s)].some(past)),
        };
      }, selectors);
      expect(sideways).toBeLessThanOrEqual(0); // the reserved scrollbar gutter (scrollbar-gutter: stable) makes it negative
      expect(outside).toEqual([]);
    });
  }
}

// The four tabs fit on one phone row from 367 px; below that the row scrolls with a faded edge.
test('/before: the tabs fit one row at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/before', { waitUntil: 'networkidle' });
  const [client, scroll] = await page.locator('.topbar .tabs').evaluate((t) => [t.clientWidth, t.scrollWidth]);
  expect(scroll).toBeLessThanOrEqual(client);
});

// The Operator table fits a 390 px phone instead of cutting off its last column.
test('/before: the Operator table fits at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/before', { waitUntil: 'networkidle' });
  const [client, scroll] = await page.locator('.before-below .card .tscroll').first().evaluate((t) => [t.clientWidth, t.scrollWidth]);
  expect(scroll).toBeLessThanOrEqual(client);
});

// Filter buttons sit in a grid on phones: no label or count may run out of its button.
for (const width of [320, 390, 699]) {
  test(`/before: filter labels fit their buttons at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/before', { waitUntil: 'networkidle' });
    await page.locator('.fmore-btn').click();
    expect(await page.locator('.fopt').evaluateAll((b) => b.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent))).toEqual([]);
  });
}

// Home and the boards share their left and right edges.
for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]]) {
  test(`Home lines up with Before at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/', { waitUntil: 'networkidle' });
    const home = [(await page.locator('.homepage h1').boundingBox())!, (await page.locator('.home-map').boundingBox())!];
    await page.goto('/before', { waitUntil: 'networkidle' });
    const board = [(await page.locator('.board-map').boundingBox())!, (await page.locator('.board-side').boundingBox())!];
    expect(Math.abs(home[0].x - board[0].x)).toBeLessThanOrEqual(1);
    expect(Math.abs(home[1].x + home[1].width - board[1].x - board[1].width)).toBeLessThanOrEqual(1);
  });
}
