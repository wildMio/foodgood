import { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const chip = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '菜單分類' })
    .getByRole('button', { name });

test.describe('菜單分類捲動標示', () => {
  test('點擊分類後捲到該區並標示', async ({ page }) => {
    await page.goto('/menu');
    await chip(page, '湯類').click();
    await expect(chip(page, '湯類')).toHaveAttribute('aria-current', 'true');

    // 區塊標題位於 sticky 分類列下方，未被遮住
    const heading = page.getByRole('heading', { name: '湯類', level: 2 });
    await expect(heading).toBeInViewport();
    const navBottom = await page
      .getByRole('navigation', { name: '菜單分類' })
      .evaluate((el) => el.getBoundingClientRect().bottom);
    const headingTop = await heading.evaluate(
      (el) => el.getBoundingClientRect().top
    );
    expect(headingTop).toBeGreaterThanOrEqual(navBottom - 1);
  });

  test('依捲動位置更新目前分類（含頁尾與回到頂端）', async ({ page }) => {
    await page.goto('/menu');
    await expect(chip(page, '客家菜類')).toHaveAttribute(
      'aria-current',
      'true'
    );

    await page.locator('#category-2').evaluate((el) => el.scrollIntoView());
    await expect(chip(page, '青菜類')).toHaveAttribute('aria-current', 'true');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(chip(page, '湯類')).toHaveAttribute('aria-current', 'true');

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(chip(page, '客家菜類')).toHaveAttribute(
      'aria-current',
      'true'
    );
  });
});

test.describe('點餐清單', () => {
  test('加入品項後重新整理仍保留，且導覽列顯示數量', async ({ page }) => {
    await page.goto('/menu');
    const price = page.getByRole('button', { name: '薑絲大腸 小 200 元' });
    await price.click();
    await expect(price).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /查看清單/ })).toBeVisible();

    await page.reload();
    await expect(price).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('link', { name: /菜單\s*（已選 1 項）/ }).first()
    ).toBeAttached();
  });

  test('舊版清單（key 為品名-價格）可正確還原', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem(
          'selectedItems',
          JSON.stringify([
            [
              '薑絲大腸-200',
              { label: '薑絲大腸', tag: '小', value: 200, quantity: 2 },
            ],
          ])
        );
        localStorage.setItem('cartUpdatedAt', String(Date.now()));
        sessionStorage.setItem('seeded', '1');
      }
    });
    await page.goto('/menu');
    await expect(
      page.getByRole('button', { name: /^薑絲大腸 小 200 元，已選 2 份/ })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('同時開啟兩個分頁時，清單互相同步而不覆蓋', async ({
    page,
    context,
  }) => {
    const other = await context.newPage();
    await Promise.all([page.goto('/menu'), other.goto('/menu')]);
    const ginger = { name: /^薑絲大腸 小 200 元/ };
    const ribs = { name: /^糖醋排骨 小 200 元/ };

    await page.getByRole('button', ginger).click();
    await expect(other.getByRole('button', ginger)).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await other.getByRole('button', ribs).click();
    await expect(page.getByRole('button', ribs)).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(page.getByRole('button', ginger)).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  test('清單對話框可調整份數、Esc 關閉並歸還焦點', async ({ page }) => {
    await page.goto('/menu');
    await page.getByRole('button', { name: '白飯1碗 10 元' }).click();
    // 以鍵盤開啟（Safari 點擊按鈕不會使其取得焦點，焦點歸還是針對鍵盤使用者）
    const summary = page.getByRole('button', { name: /查看清單/ });
    await summary.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: /已選品項/ });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '增加 白飯1碗 數量' }).click();
    await expect(
      dialog.getByText('$20', { exact: true }).first()
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(summary).toBeFocused();
  });
});

test.describe('首頁推薦菜連結', () => {
  test('點擊推薦菜捲到菜單中的該道菜並標示，且未被 sticky 列遮住', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '糖醋排骨' }).click();
    await expect(page).toHaveURL(/\/menu#dish-/);

    const row = page.locator('[id="dish-糖醋排骨"]');
    await expect(row).toHaveClass(/is-highlighted/);
    await expect(row).toBeInViewport();
    const navBottom = await page
      .getByRole('navigation', { name: '菜單分類' })
      .evaluate((el) => el.getBoundingClientRect().bottom);
    const rowTop = await row.evaluate((el) => el.getBoundingClientRect().top);
    expect(rowTop).toBeGreaterThanOrEqual(navBottom - 1);
  });
});

test('放大給店員看為全螢幕', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: '薑絲大腸 小 200 元' }).click();
  await page.getByRole('button', { name: /查看清單/ }).click();
  const dialog = page.getByRole('dialog', { name: /已選品項/ });
  await dialog.getByRole('button', { name: '放大給店員看' }).click();

  const viewport = page.viewportSize()!;
  await expect
    .poll(async () => (await dialog.boundingBox())?.height)
    .toBeCloseTo(viewport.height, 0);
  await expect(dialog.getByRole('group', { name: /數量/ })).toBeHidden();

  await dialog.getByRole('button', { name: '結束放大' }).click();
  await expect(dialog.getByRole('group', { name: /數量/ })).toBeVisible();
});
