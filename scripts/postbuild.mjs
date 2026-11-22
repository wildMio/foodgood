// 建置後處理（npm run build 會自動執行；請勿直接以 ng build 的輸出部署）：
// 1. 以預先渲染頁面的 canonical 產生 sitemap.xml 與 robots.txt（網址唯一來源為 src/app/data/store.ts 的 siteUrl）
// 2. 將預先渲染的 /404 轉為 Firebase Hosting 的 404.html（回傳 404 狀態碼、含 noindex）
// 3. 依各頁 .font-display 的實際文字，將 Google Fonts 標題字型改為 text= 子集（只下載用到的字）
// 4. 依各頁內嵌腳本的 SHA-256 產生 hash-based CSP（Angular 的 autoCsp 不支援預先渲染，故在此處理）
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { JSDOM } from "jsdom";

const dir = "dist/foodgood/browser";
const FONT_URL_PATTERN =
  /https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Serif\+TC[^"']*/g;

const findHtml = (folder) =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return findHtml(path);
    return entry.name.endsWith(".html") ? [path] : [];
  });

/** Angular 產生的頁面（排除 public/ 內的驗證檔等靜態 HTML） */
const findAppPages = () =>
  findHtml(dir).filter((file) =>
    readFileSync(file, "utf8").includes("<app-root")
  );

const parse = (file) => new JSDOM(readFileSync(file, "utf8")).window.document;

// --- 404.html ---------------------------------------------------------------
const prerendered404 = join(dir, "404", "index.html");
if (!existsSync(prerendered404)) {
  throw new Error(
    "找不到預先渲染的 404/index.html（檢查 app.routes.server.ts）"
  );
}
renameSync(prerendered404, join(dir, "404.html"));
rmSync(join(dir, "404"), { recursive: true });
if (
  !parse(join(dir, "404.html")).querySelector(
    'meta[name="robots"][content*="noindex"]'
  )
) {
  throw new Error("404.html 缺少 noindex");
}

// --- sitemap.xml / robots.txt -----------------------------------------------
const pages = findAppPages().filter((file) => file.endsWith("index.html"));
const urls = pages
  .map((file) => {
    const doc = parse(file);
    const noindex = doc
      .querySelector('meta[name="robots"]')
      ?.getAttribute("content")
      ?.includes("noindex");
    const canonical = doc
      .querySelector('link[rel="canonical"]')
      ?.getAttribute("href");
    if (!canonical && !noindex) {
      throw new Error(`${relative(dir, file)} 缺少 canonical`);
    }
    return noindex ? null : canonical;
  })
  .filter(Boolean)
  .sort();

if (urls.length === 0) {
  throw new Error("沒有任何可索引的預先渲染頁面");
}
const origin = new URL(urls[0]).origin;

// 不加 lastmod：Google 只採用持續準確的 lastmod，以建置時間填入反而會被忽略
writeFileSync(
  join(dir, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url>\n    <loc>${url}</loc>\n  </url>`).join("\n")}
</urlset>
`
);

// 不需索引的頁面以 noindex（HTML 與 X-Robots-Tag）處理，不在此封鎖，
// 否則搜尋引擎無法讀到 noindex
writeFileSync(
  join(dir, "robots.txt"),
  `User-agent: *
Disallow:

Sitemap: ${origin}/sitemap.xml
`
);

// --- 標題字型子集 -------------------------------------------------------------
const htmlFiles = findAppPages();
const displayText = htmlFiles
  .flatMap((file) =>
    [...parse(file).querySelectorAll(".font-display")].map(
      (el) => el.textContent ?? ""
    )
  )
  .join("");
const chars = [...new Set(displayText.replace(/\s/g, ""))].sort().join("");
if (!chars) {
  throw new Error("找不到 .font-display 文字，無法產生字型子集");
}

let fontUrl;
for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  const updated = html.replace(FONT_URL_PATTERN, (match) => {
    const separator = match.includes("&amp;") ? "&amp;" : "&";
    fontUrl = `${match.replaceAll("&amp;", "&")}&text=${encodeURIComponent(chars)}`;
    return `${match}${separator}text=${encodeURIComponent(chars)}`;
  });
  if (updated !== html) writeFileSync(file, updated);
}
if (!fontUrl) {
  throw new Error("index.html 中找不到 Google Fonts 標題字型連結");
}

// --- Content-Security-Policy -----------------------------------------------
// 只允許同源腳本與「內容完全相同」的內嵌腳本（主題初始化、事件重播、Beasties），
// 任何被注入的腳本都無法執行。frame-ancestors 等無法以 meta 設定的指令放在 firebase.json 標頭。
const EXECUTABLE_TYPES = new Set([
  "",
  "text/javascript",
  "module",
  "application/javascript",
]);
const SCRIPT_PATTERN = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
for (const file of findAppPages()) {
  const html = readFileSync(file, "utf8");
  if (html.includes('http-equiv="Content-Security-Policy"')) {
    throw new Error(`${relative(dir, file)} 已有 CSP`);
  }
  const hashes = [];
  for (const [, attrs, body] of html.matchAll(SCRIPT_PATTERN)) {
    const type = attrs.match(/\btype="([^"]*)"/)?.[1] ?? "";
    if (/\bsrc=/.test(attrs) || !EXECUTABLE_TYPES.has(type) || !body) continue;
    hashes.push(
      `'sha256-${createHash("sha256").update(body, "utf8").digest("base64")}'`
    );
  }
  if (/\son[a-z]+="/i.test(html.replace(SCRIPT_PATTERN, ""))) {
    throw new Error(
      `${relative(dir, file)} 含有行內事件屬性（on*=），會被 CSP 阻擋`
    );
  }
  const policy = [
    `script-src 'self' ${[...new Set(hashes)].join(" ")}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
  const charset = /<meta charset="utf-8"\s*\/?>/i;
  if (!charset.test(html)) {
    throw new Error(
      `${relative(dir, file)} 找不到 <meta charset>，無法插入 CSP`
    );
  }
  writeFileSync(
    file,
    html.replace(
      charset,
      (match) =>
        `${match}\n<meta http-equiv="Content-Security-Policy" content="${policy}">`
    )
  );
}

console.log(
  `Created sitemap.xml (${urls.length} URLs), robots.txt, 404.html; display font subset: ${chars.length} glyphs; CSP for ${findAppPages().length} pages`
);
