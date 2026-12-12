import { defineConfig, devices } from '@playwright/test';
const exe = process.env.CHROME_PATH;
export default defineConfig({
  testDir: 'web/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'file://' + new URL('./web/dist/index.html', import.meta.url).pathname,
    launchOptions: exe ? { executablePath: exe } : {},
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec/ },
  ],
});
