import { defineConfig } from '@playwright/test';

/** Pusula Pazar (apps/pazar) uçtan uca testi; sunucusu ayrıdır (pazar-server.ts). */
const PORT = Number(process.env['PAZAR_WEB_PORT'] ?? 8121);
const channel = process.env['E2E_CHANNEL'] ?? (process.env['CI'] ? undefined : 'msedge');

export default defineConfig({
  testDir: './pazar-tests',
  globalSetup: './pazar-setup.ts',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel,
    viewport: { width: 390, height: 844 },
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'pnpm exec tsx pazar-server.ts',
    url: `http://127.0.0.1:${PORT}/__e2e/health`,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
    stdout: 'pipe',
  },
});
