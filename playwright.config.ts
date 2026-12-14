import { defineConfig } from '@playwright/test';

// Runs against the production build (lighter and more stable than the dev server).
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // PW_CHROME=/path/to/chrome uses an installed Chrome instead of Playwright's download (handy on the Dell)
  use: { baseURL: 'http://localhost:4173', ...(process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {}) },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    env: { COLD_READ_DEMO: '1' },
    timeout: 180_000,
  },
});
