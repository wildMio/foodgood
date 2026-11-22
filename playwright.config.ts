import { defineConfig, devices } from '@playwright/test';

const port = 4300;

/** 本機可設 PW_CHROME_CHANNEL=chrome 改用已安裝的 Google Chrome（免下載 Playwright 的 Chromium） */
const chromeChannel = process.env['PW_CHROME_CHANNEL'];

/**
 * E2E 測試建置後的靜態輸出（預先渲染 + hydration + CSP + Firebase 標頭），
 * 涵蓋 jsdom 無法驗證的捲動、版面與瀏覽器行為。執行前需先 npm run build（npm run e2e 會自動建置）。
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI']
    ? [['github'], ['html', { open: 'never' }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'], channel: chromeChannel },
    },
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
    {
      name: 'desktop-chrome',
      use: { ...devices['Desktop Chrome'], channel: chromeChannel },
    },
  ],
  webServer: {
    command: `node e2e/serve.mjs`,
    env: { PORT: String(port) },
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env['CI'],
  },
});
