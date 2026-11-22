import { Routes } from '@angular/router';
import { pageMeta } from './seo/page-meta';
import { SeoData } from './seo/seo.service';

const seo = (data: SeoData) => ({ seo: data });

const notFound: Routes[number] = {
  loadComponent: () =>
    import('./not-found/not-found.component').then((c) => c.NotFoundComponent),
  title: pageMeta.notFound.title,
  data: seo({ noindex: true }),
};

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./home/home.component').then((c) => c.HomeComponent),
    title: pageMeta.home.title,
    pathMatch: 'full',
    data: seo({ jsonLd: 'home', description: pageMeta.home.description }),
  },
  {
    path: 'menu',
    loadComponent: () =>
      import('./menu/menu.component').then((c) => c.MenuComponent),
    title: pageMeta.menu.title,
    data: seo({ jsonLd: 'menu', description: pageMeta.menu.description }),
  },
  {
    path: 'menu-collection',
    loadComponent: () =>
      import('./menu-collection/menu-collection.component').then(
        (c) => c.MenuCollectionComponent
      ),
    title: pageMeta.collection.title,
    data: seo({
      jsonLd: 'collection',
      description: pageMeta.collection.description,
    }),
  },
  // 僅供建置時預先渲染 404.html（postbuild 會移除 /404 目錄），實際未知網址由 ** 處理
  { path: '404', ...notFound },
  { path: '**', ...notFound },
];
