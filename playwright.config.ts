import { defineConfig } from '@playwright/test';

// Runs against the production build (lighter and more stable than the dev server).
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    env: { COLD_READ_DEMO: '1' },
    timeout: 180_000,
  },
});
