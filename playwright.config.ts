import { defineConfig, devices } from '@playwright/test'

const ci = !!process.env.CI
export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  retries: ci ? 1 : 0,
  outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4173/', locale: 'pl-PL', timezoneId: 'Europe/Warsaw', acceptDownloads: true, trace: 'retain-on-failure' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: !ci },
  projects: ci
    ? [{ name: 'iphone-webkit', use: { ...devices['iPhone 14'] } }, { name: 'iphone-chromium', use: { ...devices['iPhone 14'], browserName: 'chromium' } }]
    : [{ name: 'iphone-chromium', use: { ...devices['iPhone 14'], browserName: 'chromium' } }],
})
