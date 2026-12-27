import { defineConfig } from '@playwright/test'
const testUrl = process.env.TEST_DATABASE_URL
if (testUrl && !new URL(testUrl).pathname.endsWith('_test')) throw Error('Use an isolated _test database.')
const baseURL = 'http://127.0.0.1:3215'
export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  timeout: 40000,
  expect: { timeout: 5000 },
  use: {
    baseURL,
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1366, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    env: testUrl ? { DATABASE_URL: testUrl } : {},
    command: 'pnpm start -H 127.0.0.1 -p 3215',
    url: baseURL,
    timeout: 45000,
    reuseExistingServer: false,
  },
})
