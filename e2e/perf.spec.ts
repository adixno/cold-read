import { expect, test, type Page } from '@playwright/test';

// Speed budget (design doc §3 goal 7, §11.4): the finding reveal and a 10-event replay average ≥ 58 fps with no
// frame over 33 ms. Skipped unless PERF=1. The verdict that counts is on the Dell (Intel UHD 620), on real data:
//   npm run build && npx vite preview --port 4173      (no COLD_READ_DEMO, so ~/stl-derived is served)
//   PERF=1 PERF_MATCH=<real match id> PW_CHROME=/usr/bin/google-chrome-stable npx playwright test e2e/perf.spec.ts
// Frames are timed with requestAnimationFrame; a Chrome trace of each run is saved in test-results/ for digging.

test.skip(!process.env.PERF, 'speed test: run with PERF=1');
const MATCH = process.env.PERF_MATCH ?? 'demo-m1';

async function record(page: Page, name: string, act: () => Promise<void>) {
  const browser = page.context().browser()!;
  await browser.startTracing(page, { path: test.info().outputPath(`${name}.trace.json`), screenshots: false });
  await page.waitForTimeout(500); // starting the trace stalls the page once (~22 ms DevTools task): keep it out of the timing
  await page.evaluate(() => {
    const w = window as unknown as { frames: number[]; rec: boolean };
    w.frames = []; w.rec = true;
    const loop = (t: number) => { w.frames.push(t); if (w.rec) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await act();
  const frames = await page.evaluate(() => { const w = window as unknown as { frames: number[]; rec: boolean }; w.rec = false; return w.frames; });
  await browser.stopTracing();
  const gaps = frames.slice(1).map((t, i) => t - frames[i]);
  const fps = (1000 * gaps.length) / (frames[frames.length - 1] - frames[0]);
  const worst = Math.max(...gaps);
  console.log(`${name} on ${MATCH}: ${fps.toFixed(1)} fps average, worst frame ${worst.toFixed(1)} ms, ${gaps.length} frames`);
  return { fps, worst };
}

test('finding reveal and replay stay inside the frame budget', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`/after?match=${MATCH}`);
  const findings = page.locator('.findings .finding');
  await expect(findings.first()).toBeVisible();
  expect(await findings.count(), 'the match needs at least two findings').toBeGreaterThanOrEqual(2);
  await expect(page.locator('.findingview .who.in')).toBeVisible(); // first reveal done, images decoded

  const reveal = await record(page, 'reveal', async () => {
    await findings.nth(1).click();
    // wait for the new reveal to start before counting: right after the click the old finding's dots are still shown
    const waiting = page.locator('.findingview .rd:not(.in)');
    await expect(waiting).not.toHaveCount(0);
    await expect(waiting).toHaveCount(0);
    await page.waitForTimeout(400); // last dot's 300 ms transition
  });

  // the first round with at least 10 replay events
  let round = 0;
  for (const r of await page.locator('.rung').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-r'))))) {
    await page.locator(`.rung[data-r="${r}"]`).click();
    if ((await page.locator('.events li').count()) >= 10) { round = r; break; }
  }
  expect(round, 'no round with 10+ events in this match').toBeGreaterThan(0);
  const replay = await record(page, 'replay', async () => {
    await page.locator('.roundpanel .rp-head .btn').click();
    await expect(page.locator('.roundpanel .rp-head .btn')).toHaveText('Replay round', { timeout: 60_000 }); // stops by itself
  });

  for (const [name, r] of [['reveal', reveal], ['replay', replay]] as const) {
    expect(r.fps, `${name} average fps`).toBeGreaterThanOrEqual(58);
    expect(r.worst, `${name} worst frame (ms)`).toBeLessThanOrEqual(33);
  }
});
