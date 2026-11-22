import { expect, test } from './fixtures';

const SITE = 'https://foodgood-c130c.web.app';

const pages = [
  {
    path: '/',
    canonical: `${SITE}/`,
    title: /^鵝香鵝肉餐廳｜/,
    jsonLd: ['WebSite', 'Restaurant'],
  },
  {
    path: '/menu',
    canonical: `${SITE}/menu`,
    title: /^菜單與價格・.+｜鵝香鵝肉餐廳$/,
    jsonLd: ['Menu'],
  },
  {
    path: '/menu-collection',
    canonical: `${SITE}/menu-collection`,
    title: /^合菜桌菜 .+ 元｜鵝香鵝肉餐廳$/,
    jsonLd: ['Menu'],
  },
];

for (const { path, canonical, title, jsonLd } of pages) {
  test(`${path} 為預先渲染頁面，含 SEO 資料、CSP 與安全性標頭`, async ({
    page,
  }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);

    // 原始 HTML（搜尋引擎與社群預覽讀取的內容）
    const html = await response!.text();
    expect(html).toContain(`<link rel="canonical" href="${canonical}">`);
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toMatch(/property="og:image" content="[^"]+\.jpg"/);

    const headers = response!.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['content-security-policy']).toContain(
      "frame-ancestors 'none'"
    );
    expect(headers['cache-control']).toBe('no-cache');

    await expect(page).toHaveTitle(title);
    const types = await page
      .locator('script[type="application/ld+json"]')
      .evaluate((el) =>
        JSON.parse(el.textContent ?? '{}')['@graph'].map(
          (n: { '@type': string }) => n['@type']
        )
      );
    expect(types).toEqual(jsonLd);
  });
}

test('未知網址回傳 404、noindex，並可導回菜單', async ({ page }) => {
  const response = await page.goto('/no-such/page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '找不到這個頁面'
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex'
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

  await page.getByRole('link', { name: '查看菜單' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('菜單');
});

test('sitemap 只列出可索引頁面', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap.match(/<loc>/g)).toHaveLength(3);
  expect(sitemap).not.toContain('404');
});

test.describe('停用 JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('預先渲染的內容仍可閱讀', async ({ page }) => {
    await page.goto('/menu');
    await expect(page.getByRole('heading', { name: '客家菜類' })).toBeVisible();
    await page.goto('/no-such/page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      '找不到這個頁面'
    );
  });
});
