import { nxE2EPreset } from '@nx/playwright/preset';
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['BASE_URL'] ?? 'http://localhost:4201';

// `nxE2EPreset` supplies fullyParallel, CI retries, blob reports and an Nx-cached outputDir.
export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './', openHtmlReport: 'never' }),
  // Without this the Atomizer and the runner fall back to Playwright's *.spec.ts default and find
  // no specs.
  testMatch: /.*\.e2e\.ts$/,
  // The preset sets one worker on CI, for one Nx task per spec. CI runs whole shards instead.
  workers: process.env['CI'] ? '100%' : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    viewport: { width: 1600, height: 900 },
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'pnpm exec nx run showcase:serve-e2e --port 4201',
    url: baseURL,
    // Reuses the server that CI starts first, or a local dev server.
    reuseExistingServer: true,
    timeout: 180_000
  }
});
