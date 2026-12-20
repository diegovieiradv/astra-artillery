import { defineConfig, devices } from '@playwright/test';

const E2E_PORT = Number(process.env.ASTRA_E2E_PORT ?? 3100);
const production = process.env.ASTRA_E2E_PRODUCTION === '1';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  timeout: 60000,
  use: {
    baseURL: `http://127.0.0.1:${E2E_PORT}`,
    locale: 'pt-BR',
    launchOptions: process.env.ASTRA_CHROMIUM_PATH ? { executablePath: process.env.ASTRA_CHROMIUM_PATH } : undefined,
    trace: 'on-first-retry',
    contextOptions: {
      reducedMotion: 'reduce',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: production ? `npm run start -- --hostname 127.0.0.1 --port ${E2E_PORT}` : `npm run dev -- --hostname 127.0.0.1 --port ${E2E_PORT}`,
    url: `http://127.0.0.1:${E2E_PORT}`,
    reuseExistingServer: false,
    timeout: 180000,
    env: {
      NEXT_DISABLE_DEV_OVERLAY: '1',
      ...(production ? { ASTRA_ONLINE_LOCAL_TEST: '1' } : {}),
    },
  },
});