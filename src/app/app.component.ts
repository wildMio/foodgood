import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  NgTemplateOutlet,
  ViewportScroller,
  isPlatformBrowser,
} from '@angular/common';
import {
  IsActiveMatchOptions,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { IconComponent } from './component/icon/icon.component';
import { ShoppingCartService } from './service/shopping-cart.service';
import { store } from '../assets/data/store';

type Theme = 'system' | 'light' | 'dark';

const exactMatch: IsActiveMatchOptions = {
  paths: 'exact',
  fragment: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
};

/** 字級以百分比表示，相對於使用者在瀏覽器／系統設定的預設字級 */
const fontScales = [
  { value: 100, label: '標準' },
  { value: 125, label: '大' },
  { value: 150, label: '特大' },
];

function readFontScale(): number {
  try {
    const scale = Number(localStorage.getItem('fontScale'));
    if (fontScales.some(({ value }) => value === scale)) {
      return scale;
    }
    // 舊版以 px 儲存（16／20／24），換算為百分比
    const legacy = Number(localStorage.getItem('fontSize'));
    return (
      fontScales.find(({ value }) => value === (legacy / 16) * 100)?.value ??
      100
    );
  } catch {
    return 100;
  }
}

function readTheme(): Theme {
  try {
    const theme = localStorage.getItem('theme');
    if (theme === 'light' || theme === 'dark' || theme === 'system') {
      return theme;
    }
    // 舊版設定相容
    const lightMode = localStorage.getItem('lightMode');
    return lightMode === null
      ? 'system'
      : lightMode === 'true'
        ? 'light'
        : 'dark';
  } catch {
    return 'system';
  }
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    IconComponent,
  ],
})
export class AppComponent implements OnInit {
  router = inject(Router);
  cart = inject(ShoppingCartService);
  destroyRef = inject(DestroyRef);
  isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  header = viewChild.required<ElementRef<HTMLElement>>('header');

  storeName = store.name;

  navItems = [
    {
      label: '首頁',
      icon: 'home',
      link: '/',
      fragment: undefined,
      match: exactMatch,
    },
    {
      label: '菜單',
      icon: 'restaurant',
      link: '/menu',
      fragment: undefined,
      match: { ...exactMatch, paths: 'subset' } as IsActiveMatchOptions,
    },
    {
      label: '合菜',
      icon: 'playlist-add-check-circle',
      link: '/menu-collection',
      fragment: undefined,
      match: { ...exactMatch, paths: 'subset' } as IsActiveMatchOptions,
    },
    {
      label: '店家資訊',
      icon: 'location',
      link: '/',
      fragment: 'info',
      match: exactMatch,
    },
  ];

  themes: { value: Theme; label: string }[] = [
    { value: 'system', label: '跟隨系統' },
    { value: 'light', label: '淺色' },
    { value: 'dark', label: '深色' },
  ];

  fontScales = fontScales;

  // 預先渲染時使用預設值；實際設定由 index.html 內嵌腳本先套用，避免閃爍
  theme = signal<Theme>(this.isBrowser ? readTheme() : 'system');

  fontScale = signal<number>(this.isBrowser ? readFontScale() : 100);

  private prefersLight = signal(
    this.isBrowser && matchMedia('(prefers-color-scheme: light)').matches
  );

  constructor() {
    if (!this.isBrowser) {
      return;
    }

    // 路由錨點捲動時扣除 sticky 頂部列高度（依字級而變，故每次量測），並保留一點間距
    inject(ViewportScroller).setOffset(() => [
      0,
      this.header().nativeElement.offsetHeight + 16,
    ]);

    effect(() => {
      const theme = this.theme();
      const light =
        theme === 'light' || (theme === 'system' && this.prefersLight());
      document.body.classList.toggle('light-mode', light);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', light ? '#faf8f5' : '#110f0d');
      localStorage.setItem('theme', theme);
      localStorage.removeItem('lightMode');
    });

    effect(() => {
      const scale = this.fontScale();
      const root = document.documentElement.style;
      if (scale === 100) {
        root.removeProperty('font-size');
      } else {
        root.fontSize = `${scale}%`;
      }
      localStorage.setItem('fontScale', String(scale));
      localStorage.removeItem('fontSize');
    });
  }

  /** 點擊目前所在頁面的導覽項目時，捲回頂端或捲到對應區塊 */
  onNavClick(link: string, fragment?: string) {
    const url = this.router.serializeUrl(
      this.router.createUrlTree([link], { fragment })
    );
    if (this.router.url !== url) {
      return;
    }
    if (fragment) {
      document.getElementById(fragment)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  ngOnInit(): void {
    if (!this.isBrowser) {
      return;
    }

    const media = matchMedia('(prefers-color-scheme: light)');
    const onChange = (event: MediaQueryListEvent) =>
      this.prefersLight.set(event.matches);
    media.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() =>
      media.removeEventListener('change', onChange)
    );
  }
}
