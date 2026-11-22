import { RenderMode, ServerRoute } from '@angular/ssr';

// 公開頁面於建置時預先渲染成靜態 HTML，供搜尋引擎與社群預覽讀取；
// 404 也預先渲染（postbuild 轉為 Firebase Hosting 的 404.html），未知網址免等 JS 即可顯示。
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'menu', renderMode: RenderMode.Prerender },
  { path: 'menu-collection', renderMode: RenderMode.Prerender },
  { path: '404', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
