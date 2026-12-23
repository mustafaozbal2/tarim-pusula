import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Testten önce pazar uygulamasının web paketini ve panelin statik derlemesini üretir (E2E_SKIP_BUILD=1 ile atlanır). */
export default function globalSetup() {
  const app = resolve(import.meta.dirname, '../pazar');
  const panel = resolve(import.meta.dirname, '../panel');
  const api = `http://127.0.0.1:${process.env['PAZAR_API_PORT'] ?? 3121}`;
  if (!(process.env['E2E_SKIP_BUILD'] && existsSync(resolve(panel, '.next-statik/index.html'))))
    execSync('pnpm exec next build', {
      stdio: 'inherit',
      cwd: panel,
      env: {
        ...process.env,
        PANEL_STATIK: '1',
        NEXT_DIST_DIR: '.next-statik',
        NEXT_PUBLIC_API_URL: api,
      },
    });
  if (process.env['E2E_SKIP_BUILD'] && existsSync(resolve(app, 'dist-e2e/index.html'))) return;
  execSync('pnpm exec expo export --platform web --output-dir dist-e2e', {
    stdio: 'inherit',
    cwd: app,
    env: {
      ...process.env,
      EXPO_PUBLIC_API_URL: api,
    },
  });
}
