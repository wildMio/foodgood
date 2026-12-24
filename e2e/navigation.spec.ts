import { expect, test } from './fixtures';

test('重新部署後舊分頁換頁：lazy chunk 已不存在時改以整頁載入', async ({
  page,
  consoleErrors,
}) => {
  await page.goto('/');
  await expect(page.locator('.hero-content .status')).toBeAttached();

  // 舊分頁要求的 chunk 皆為 404，直到重新載入取得新版 HTML
  let stale = true;
  await page.route(/\/chunk-[\w-]+\.js$/, (route) =>
    stale ? route.fulfill({ status: 404, body: '' }) : route.continue()
  );
  await page.route('**/menu', (route) => {
    stale = false;
    return route.continue();
  });

  await page
    .getByRole('navigation', { name: '主要導覽' })
    .getByRole('link', { name: '菜單' })
    .click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('菜單');

  // 整頁載入後可正常操作
  await page.getByRole('button', { name: '薑絲大腸 小 200 元' }).click();
  await expect(page.getByRole('button', { name: /查看清單/ })).toBeVisible();

  // chunk 載入失敗的記錄屬本測試預期
  consoleErrors.length = 0;
});
