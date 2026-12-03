import { defineConfig, devices } from '@playwright/test';

const port = process.env.E2E_PORT ?? '3117';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './src/e2e',
  testMatch: '**/*.e2e.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 6_000 },
  outputDir: 'test-results/e2e-artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'test-results/playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/playwright-results.json' }],
  ],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node dist/http/server.js',
    cwd: process.cwd(),
    url: `${baseURL}/health`,
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: port,
      HOST: '127.0.0.1',
      DATABASE_DRIVER: 'sqlite',
      DATABASE_URL: 'postgres://unused:unused@127.0.0.1:5432/unused',
      SQLITE_PATH: process.env.E2E_SQLITE_PATH ?? 'test-results/e2e.sqlite',
      SESSION_COOKIE_NAME: 'amz_e2e_session',
      SESSION_TTL_DAYS: '1',
      BOOTSTRAP_USERNAME: process.env.E2E_USERNAME ?? 'e2e-admin',
      BOOTSTRAP_PASSWORD: process.env.E2E_PASSWORD ?? 'E2E-only-secure-123!',
    },
  },
});
