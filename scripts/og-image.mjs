// Renders public/og.png, the link-preview image (design doc §6 "Meta tags and preview image"): the finding reveal on
// FABRICATED demo data, because link previews are public. Usage: `npm run build && node scripts/og-image.mjs`
// (PW_CHROME=/path/to/chrome to use an installed Chrome). Refuses to save unless the page says "Demo data".
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 4174;
const server = spawn(`npx vite preview --port ${PORT} --strictPort --bypass-lock`, { // own port, so it can run beside another preview
  shell: true, detached: process.platform !== 'win32', stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, COLD_READ_DEMO: '1' }, // COLD_READ_DEMO=1: never serve ~/stl-derived
});
const stop = () => { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/t', '/f']); else process.kill(-server.pid); }; // whole process group: the shell, npx and vite

try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* not up yet */ }
    if (i > 100) throw new Error('preview server did not start (run `npm run build` first)');
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  // the 1440 px desktop board below the top bar (1320 × 693 css px), scaled to 1200 × 630
  const clip = { x: 36, y: 70, width: 1320, height: 693 };
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1200 / clip.width });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // the finished reveal, no half-drawn frame
  await page.goto(`http://localhost:${PORT}/after?match=demo-m1`);
  await page.locator('.findingview .who.in').waitFor();
  const source = await page.locator('.topbar .source').textContent();
  if (source !== 'Demo data') throw new Error(`refusing to save: the page shows "${source}", not demo data`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'public/og.png', clip });
  await browser.close();
  console.log('wrote public/og.png');
} finally {
  stop();
}
