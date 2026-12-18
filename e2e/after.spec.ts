import { expect, test, type Page } from '@playwright/test';
import type { MatchFile } from '../src/types';

// After the match on demo data (plan Task 7 and Task 6's moved board tests).

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  return errors;
};

/** Serves a modified copy of a demo match, so edge cases the demo data lacks can be tested. */
async function patchMatch(page: Page, id: string, edit: (m: MatchFile) => void) {
  await page.route(`**/data/matches/${id}.json`, async (route) => {
    const res = await route.fetch();
    const m = (await res.json()) as MatchFile;
    edit(m);
    await route.fulfill({ response: res, json: m });
  });
}

const finding = (page: Page) => page.locator('.findings .finding');

test('after: finding reveal', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/after?match=demo-m1');
  await expect(page.getByRole('heading', { level: 1, name: 'Where we got readable' })).toBeVisible();
  await expect(page.locator('.rule')).toContainText('Same setup or standing spot in 3 or more rounds of one half');
  await expect(finding(page).first()).toHaveAttribute('aria-pressed', 'true');
  const n = Number(await finding(page).first().locator('.count').evaluate((el) => el.firstChild?.textContent));
  expect(n).toBeGreaterThanOrEqual(3);
  await expect(page.locator('.findingview .rd.hit')).toHaveCount(n);
  await expect(page.locator('.findingview .cn')).toHaveText(String(n)); // count rolled up once every dot landed
  await expect(page.locator('.ladder .mk.on')).toHaveCount(n);
  expect(errors).toEqual([]);
});

test('after: round view and replay', async ({ page }) => {
  await page.goto('/after?match=demo-m1');
  await page.locator('.rung[data-r="5"]').click();
  await expect(page.locator('.rung[data-r="5"]')).toHaveAttribute('aria-selected', 'true');
  const players = page.locator('.roundview .pl');
  await expect(players.first()).toBeVisible();
  expect(await players.count()).toBeLessThanOrEqual(10);
  for (const s of await players.evaluateAll((els) => els.map((e) => (e as HTMLElement).style.transform))) expect(s).not.toBe('translate(50cqw, 50cqh)');

  await page.locator('.rung[data-r="5"]').focus();
  await page.keyboard.press('r');
  const replay = page.locator('.roundpanel .rp-head .btn');
  await expect(replay).toHaveText('Stop replay');
  await expect(page.locator('.events li.now')).toHaveCount(1);
  const first = await page.locator('.events li.now').textContent();
  await expect(page.locator('.events li.now')).not.toHaveText(first ?? '');
  await page.keyboard.press('r');
  await expect(replay).toHaveText('Replay round');
});

test('after: copy link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/after?match=demo-m1');
  await page.getByRole('button', { name: 'Copy link to this finding' }).click();
  await expect(page.locator('.roundpanel .copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('finding=');
});

test('after: empty state', async ({ page }) => {
  await page.goto('/after?match=demo-m2');
  await expect(page.getByText('No setup or standing spot was repeated in 3 or more rounds of a half in this match.')).toBeVisible();
  await expect(page.locator('.rung').first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.roundview .pl').first()).toBeVisible();
});

test('after: unknown position', async ({ page }) => {
  let hidden = '';
  await patchMatch(page, 'demo-m1', (m) => {
    const p = m.rounds[0].positions[0];
    hidden = m.players.find((x) => x.id === p.player)!.name;
    p.x = null;
    p.y = null;
  });
  await page.goto('/after?match=demo-m1&view=round&round=1');
  await expect(page.locator('.roundpanel .unknown')).toContainText(`${hidden}: position unknown`);
  await expect(page.locator('.roundview .pl').first()).toBeVisible();
  await expect(page.locator('.roundview .portrait[title^="' + hidden + ' ("]')).toHaveCount(0);
});

test('after: show all', async ({ page }) => {
  // demo-m4 has 6 findings; two cloned home players add their findings again
  await patchMatch(page, 'demo-m4', (m) => {
    const withFindings = m.players.filter((p) => p.team === 'home' && (m.timeline[p.id] ?? []).some((c) => c.spot));
    for (const src of withFindings.slice(0, 2)) {
      const id = `${src.id}-copy`;
      m.players.push({ ...src, id, name: `${src.name} Two` });
      m.timeline[id] = m.timeline[src.id];
      for (const r of m.rounds) {
        r.positions.push(...r.positions.filter((x) => x.player === src.id).map((x) => ({ ...x, player: id })));
        r.casts.push(...r.casts.filter((x) => x.player === src.id).map((x) => ({ ...x, player: id })));
      }
    }
  });
  await page.goto('/after?match=demo-m4');
  await expect(finding(page)).toHaveCount(6);
  const more = page.locator('.showall');
  await expect(more).toHaveText(/^Show all \((\d+)\)$/);
  const total = Number((await more.textContent())!.match(/\d+/)![0]);
  expect(total).toBeGreaterThan(6);
  await more.click();
  await expect(finding(page)).toHaveCount(total);
});

test('after: shortcuts off', async ({ page }) => {
  await page.goto('/after?match=demo-m1');
  await page.locator('.rung').first().focus();
  await page.keyboard.press('2');
  await expect(finding(page).nth(1)).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Help' }).click();
  const sw = page.getByRole('switch', { name: /Keyboard shortcuts/ });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');

  await page.locator('.rung').first().focus();
  await page.keyboard.press('1');
  await expect(finding(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(finding(page).first()).toHaveAttribute('aria-pressed', 'false');
});

test('after: reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/after?match=demo-m1');
  await expect(page.locator('.findingview .ring circle')).toBeAttached(); // waits for load; the 1 s checks below are about motion only
  await expect(page.locator('.findingview .ring circle')).toHaveCSS('stroke-dashoffset', '0px', { timeout: 1000 });
  await expect(page.locator('.findingview .rd.in').first()).toBeVisible({ timeout: 1000 });
  expect(await page.locator('.findingview .rd:not(.in)').count()).toBe(0);
});

test('after: ring in round view when the round counts', async ({ page }) => {
  await page.goto('/after?match=demo-m1');
  const counted = Number(await page.locator('.findingview .rd.hit').first().getAttribute('data-r'));
  await page.locator(`.rung[data-r="${counted}"]`).click();
  await expect(page.locator('.roundview .ring')).toHaveCount(1);
  const other = await page.locator('.rung:not(:has(.mk.on))').first().getAttribute('data-r');
  await page.locator(`.rung[data-r="${other}"]`).click();
  await expect(page.locator('.roundview .ring')).toHaveCount(0);
});

// --- board tests moved here from Task 6 (they need the After page) ---

test('ladder: overtime', async ({ page }) => {
  await page.goto('/after?match=demo-m3');
  await expect(page.locator('.ladder-break', { hasText: 'Overtime' })).toHaveCount(1);
  const ot = page.locator('.rung:has(.ot-side)');
  await expect(ot).toHaveCount(2);
  for (const t of await ot.locator('.ot-side').allTextContents()) expect(['A', 'D']).toContain(t);
});

test('ladder: keyboard', async ({ page }) => {
  await page.goto('/after?match=demo-m2'); // no findings, so round 1 is selected
  await expect(page.locator('.rung[tabindex="0"]')).toHaveCount(1);
  await page.locator('.rung[aria-selected="true"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.rung[data-r="3"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.rung[data-r="3"]')).toBeFocused();
  await expect(page.locator('.rung[tabindex="0"]')).toHaveCount(1);
});

test('portrait: falls back to initials', async ({ page }) => {
  await page.route('**/agents/*.png', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/after?match=demo-m1');
  await expect(finding(page).first().locator('.portrait .initials')).toBeVisible();
  await expect(finding(page).first().locator('.portrait img')).toHaveCount(0);
});

test('no sideways scroll at 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/after?match=demo-m1');
  await expect(page.locator('.rung').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
