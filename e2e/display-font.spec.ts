import { expect, test } from './fixtures';

test('標題字型子集涵蓋所有 .font-display 文字，且非阻塞載入', async ({
  page,
}) => {
  for (const path of ['/', '/menu', '/menu-collection', '/no-such/page']) {
    await page.goto(path);
    // CSS 載入後由內嵌腳本從 print 切換為 all（未阻塞首次繪製）
    await expect(page.locator('#display-font')).toHaveAttribute('media', 'all');

    const { href, text } = await page.evaluate(() => ({
      href: document.getElementById('display-font')?.getAttribute('href') ?? '',
      text: [...document.querySelectorAll('.font-display')]
        .map((el) => el.textContent)
        .join(''),
    }));
    const subset = new URL(href).searchParams.get('text') ?? '';
    const missing = [...new Set(text.replace(/\s/g, ''))].filter(
      (char) => !subset.includes(char)
    );
    expect(missing, `${path} 有標題文字不在字型子集內`).toEqual([]);
  }
});
