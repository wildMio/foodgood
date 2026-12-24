# Foodgood

鵝香鵝肉餐廳的品牌介紹與菜單網站，使用 [Angular](https://angular.dev) 22（standalone、zoneless、signals、esbuild application builder），公開頁面於建置時預先渲染（SSG）為靜態 HTML，部署於 Firebase Hosting。

## 環境需求

- Node.js 24.15+（或 22.22.3+），版本記錄於 `.nvmrc`，可執行 `nvm use`
- npm
- E2E 測試需要 Playwright 瀏覽器：`npx playwright install chromium webkit`

## 常用指令

| 指令             | 說明                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| `npm start`      | 啟動開發伺服器 `http://localhost:4200/`                                |
| `npm run build`  | 正式版建置（含 postbuild），輸出至 `dist/foodgood/browser`             |
| `npm test`       | 以 Vitest 執行單元測試                                                 |
| `npm run e2e`    | 建置後以 Playwright 測試實際輸出（行動版 Chrome／Safari、桌機 Chrome） |
| `npm run lint`   | ESLint（angular-eslint，含範本無障礙規則）                             |
| `npm run format` | 以 Prettier 格式化程式碼（`format:check` 檢查）                        |
| `npm run verify` | 一次執行 CI 的所有檢查                                                 |
| `npm run deploy` | 通過 `verify` 所有檢查後，部署該次建置至 Firebase Hosting              |

GitHub Actions（`.github/workflows/ci.yml`）會在每次 push 與 PR 執行格式、Lint、單元測試、建置與 E2E（含 axe 無障礙掃描）。Dependabot（`.github/dependabot.yml`）定期提出依賴更新 PR。部署前請先提交變更，讓線上版本可由 git 還原。

## 資料

網站內容的唯一來源，標題、描述、結構化資料、合菜價格區間等皆由此推導：

- 店家資訊（名稱、地址、電話、營業時間、每週公休日 `closedWeekdays`、品牌文案、正式網址）：`src/app/data/store.ts`；公休日會反映在首頁營業狀態、營業時間文字與結構化資料
- 單點菜單與招牌菜：`src/app/data/menu.ts`（品名需唯一，作為錨點 `#dish-品名` 與清單識別，由單元測試檢查）
- 合菜：`src/app/data/banquet-sets.ts`

## 架構

- `src/app/service/shopping-cart.service.ts`：點餐清單（signals，localStorage 保存 12 小時，hydration 後才還原；價格一律取自目前菜單，多個分頁間以 `storage` 事件同步）
- `src/app/service/display-settings.service.ts`：主題與字級；首次繪製前由 `src/index.html` 的內嵌腳本先套用並移轉舊版設定
- `src/app/util/`：可組合的 inject 函式（`createScrollSpy`、`createCopyFeedback`）與工具
- `src/app/util/navigation-error.ts`：重新部署後舊分頁的 lazy chunk 不存在時，改以整頁載入目標頁面
- 標題字型只能透過 `.font-display` class 套用（見下方「效能」）

## SEO

- 預先渲染路由：`/`、`/menu`、`/menu-collection`、`/404`（`src/app/app.routes.server.ts`），其餘為前端渲染
- 各頁標題、描述、canonical、Open Graph 由 `src/app/seo/seo.service.ts` 依路由 `data.seo` 產生，文案定義於 `src/app/seo/page-meta.ts`；標題格式為「頁面關鍵字｜鵝香鵝肉餐廳」
- 結構化資料（`src/app/seo/structured-data.ts`）：首頁輸出 WebSite + Restaurant，菜單與合菜頁輸出 Menu
- 不需索引的頁面（404）以 noindex meta 與 `X-Robots-Tag` 標頭處理，不在 robots.txt 封鎖
- 正式網址只定義在 `store.ts` 的 `siteUrl`，更換網域只需修改此處

## 建置後處理（`scripts/postbuild.mjs`）

`npm run build` 會自動執行，請勿直接以 `ng build` 的輸出部署：

1. 依各頁 canonical 產生 `sitemap.xml`、`robots.txt`
2. 將預先渲染的 `/404` 轉為 Firebase Hosting 的 `404.html`（回傳 404、免等 JS 即可顯示）
3. 依各頁 `.font-display` 的實際文字，將 Google Fonts 標題字型改為 `text=` 子集（約 11 KB，原本約 540 KB）
4. 依每頁內嵌腳本的 SHA-256 產生 hash-based Content-Security-Policy（Angular 的 `autoCsp` 不支援預先渲染）

## 安全性

- 每頁的 `<meta http-equiv="Content-Security-Policy">`：只允許同源腳本與內容相符的內嵌腳本
- `firebase.json` 標頭：`frame-ancestors 'none'`、`nosniff`、`Referrer-Policy`、`Permissions-Policy` 等
- 新增內嵌腳本或 `on*=` 事件屬性時，postbuild 會自動計算雜湊；行內事件屬性會讓建置失敗
