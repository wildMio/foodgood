import { test as base, expect } from '@playwright/test';

/** 外部服務（Google Fonts／地圖）以空回應取代，測試不受網路影響 */
const EXTERNAL =
  /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.google\.com)\//;

/** 瀏覽器對 404 主文件本身的記錄，屬預期行為 */
const EXPECTED_ERRORS = [/status of 404/];

export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (
          message.type() === 'error' &&
          !EXPECTED_ERRORS.some((pattern) => pattern.test(message.text()))
        ) {
          errors.push(message.text());
        }
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route(EXTERNAL, (route) =>
        route.fulfill({
          status: 200,
          contentType:
            route.request().resourceType() === 'stylesheet'
              ? 'text/css'
              : 'text/html',
          body: '',
        })
      );

      await use(errors);

      // CSP 違規、hydration 不一致（NG0500 等）、執行期例外都會出現在這裡
      expect(errors, '瀏覽器 console 不應有錯誤').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
