import { expect, test } from './fixtures';

test('略過導覽連結移動焦點到主要內容且不換頁', async ({
  page,
  browserName,
}) => {
  // WebKit 預設不以 Tab 聚焦連結（需開啟系統設定），改直接聚焦
  await page.goto('/menu');
  const skip = page.getByRole('link', { name: '跳到主要內容' });
  if (browserName === 'webkit') {
    await skip.focus();
  } else {
    await page.keyboard.press('Tab');
  }
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();

  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(/\/menu$/);
});

test('減少動態效果時，點擊分類立即捲動', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/menu');
  await page
    .getByRole('navigation', { name: '菜單分類' })
    .getByRole('button', { name: '湯類' })
    .click();
  // 不等待動畫：點擊後同一個 task 內就已捲到目標
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(500);
});

test('特大字級時分類按鈕完整顯示在分類列內', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fontScale', '150'));
  await page.goto('/menu');
  const nav = page.getByRole('navigation', { name: '菜單分類' });
  const bar = await nav.boundingBox();
  const chip = await nav
    .getByRole('button', { name: '客家菜類' })
    .boundingBox();
  expect(chip!.y).toBeGreaterThanOrEqual(bar!.y);
  expect(chip!.y + chip!.height).toBeLessThanOrEqual(bar!.y + bar!.height);
});
