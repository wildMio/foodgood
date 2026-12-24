import AxeBuilder from '@axe-core/playwright';
import { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const expectNoViolations = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    // Google 地圖為第三方內容
    .exclude('iframe')
    .analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ target }) => target.join(' ')),
    }))
  ).toEqual([]);
};

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe 無 WCAG A／AA 違規（${colorScheme}）`, async ({ page }) => {
    // 減少動態效果，避免在淡入途中量測對比
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    // 視窗拉高到不需捲動：否則剛好捲到固定列後方的按鈕會被誤判為觸控範圍不足
    await page.setViewportSize({
      width: page.viewportSize()!.width,
      height: 5000,
    });
    for (const path of ['/', '/menu-collection', '/no-such/page', '/menu']) {
      await page.goto(path);
      await expectNoViolations(page);
    }

    await page.getByRole('button', { name: '薑絲大腸 小 200 元' }).click();
    const summary = page.getByRole('button', { name: /查看清單/ });
    await expect(summary).toBeVisible();
    await expectNoViolations(page);
    await summary.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoViolations(page);
  });
}

for (const scale of ['100', '125', '150']) {
  test(`字級 ${scale}% 時窄螢幕不出現橫向捲動`, async ({ page }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('fontScale', value),
      scale
    );
    for (const path of ['/', '/menu', '/menu-collection']) {
      await page.goto(path);
      for (const width of [320, 360, 412]) {
        await page.setViewportSize({ width, height: 740 });
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        );
        expect(overflow, `${path} 寬 ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });
}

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

for (const scale of ['100', '125', '150']) {
  test(`字級 ${scale}% 時菜名不在字中間斷行`, async ({ page }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('fontScale', value),
      scale
    );
    await page.goto('/menu');
    const wrapped = await page.locator('.menu-name').evaluateAll((names) =>
      names
        .filter((el) => {
          const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
          return el.getBoundingClientRect().height > lineHeight * 1.5;
        })
        .map((el) => el.textContent)
    );
    expect(wrapped).toEqual([]);
  });
}

test('標準字級時菜名與價格同一行', async ({ page }) => {
  await page.goto('/menu');
  const row = page.locator('[id="dish-蒜苗五香肉"]');
  const name = await row.locator('.menu-name').boundingBox();
  const price = await row.getByRole('button').first().boundingBox();
  expect(
    Math.abs(name!.y + name!.height / 2 - (price!.y + price!.height / 2))
  ).toBeLessThan(4);
});
