import { expect, test } from './fixtures';

test('內嵌腳本在 App 啟動前套用設定並移轉舊版格式', async ({ page }) => {
  // 讓 Angular 不啟動，確認效果完全來自 index.html 的內嵌腳本（首次繪製前）
  await page.route(/\/main-[\w-]+\.js$/, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' })
  );
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('lightMode', 'true');
      localStorage.setItem('fontSize', '24');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/');

  const state = await page.evaluate(() => ({
    light: document.documentElement.classList.contains('light-mode'),
    fontSize: document.documentElement.style.fontSize,
    themeColor: document
      .querySelector('meta[name="theme-color"]')
      ?.getAttribute('content'),
    storage: { ...localStorage },
  }));
  expect(state).toEqual({
    light: true,
    fontSize: '150%',
    themeColor: '#faf8f5',
    storage: { theme: 'light', fontScale: '150' },
  });
});

test('顯示設定可切換主題與字級並於重新整理後保留', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/light-mode/);

  const settings = page.getByRole('button', { name: '字級與外觀設定' });
  await expect(settings).toContainText('字級');
  await settings.click();
  await page.getByRole('button', { name: '淺色' }).click();
  await page.getByRole('button', { name: '特大' }).click();
  await expect(html).toHaveClass(/light-mode/);
  await expect(html).toHaveAttribute('style', /font-size: 150%/);
  // theme-color 由 CSS token 推導，與頁面背景一致
  const themeColor = await page
    .locator('meta[name="theme-color"]')
    .getAttribute('content');
  const background = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor
  );
  const resolved = await page.evaluate((color) => {
    const probe = document.createElement('div');
    probe.style.color = color ?? '';
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, themeColor);
  expect(resolved).toBe(background);

  await page.reload();
  await expect(html).toHaveClass(/light-mode/);
  await expect(html).toHaveAttribute('style', /font-size: 150%/);
});
