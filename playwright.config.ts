import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:3250'
export default defineConfig({
  testDir: 'tests',
  testMatch: /.*\.spec\.ts/,
  timeout: 45_000,
  expect: { timeout: 12_000 },
  workers: 2,
  reporter: 'list',
  use: { baseURL, channel: process.env.PW_CHANNEL || undefined, reducedMotion: 'reduce', viewport: { width: 1440, height: 900 }, screenshot: 'only-on-failure' },
  webServer: { command: 'npm start -- -p 3250 -H 127.0.0.1', url: baseURL, timeout: 45_000, reuseExistingServer: false },
})
