import { defineConfig } from '@playwright/test';

/**
 * Playwright E2E config for Crucible web app.
 *
 * Auth: dev bypass via CRUCIBLE_DEV_SESSION (set in .env.local).
 * LLM: uses real Anthropic API (ANTHROPIC_API_KEY in .env.local).
 * DB: dev database, local-tenant-001 schema.
 *
 * Run: pnpm e2e                     (starts dev server automatically)
 * Run: pnpm e2e:headed              (with browser visible)
 * Run: pnpm e2e --grep @smoke       (smoke tests only)
 *
 * Dev server must be reachable at http://localhost:3000.
 * With reuseExistingServer: true, an already-running server is used.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  timeout: 300_000,      // LLM routes (synthesize + red-team) can take 60-90s each
  expect: { timeout: 10_000 },
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    extraHTTPHeaders: { 'Content-Type': 'application/json' },
  },
  webServer: {
    command: 'pnpm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 45_000,
  },
});
