import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  PLATFORM_ID,
  inject,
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
import { DisplaySettingsComponent } from './component/display-settings/display-settings.component';
import { ShoppingCartService } from './service/shopping-cart.service';
import { store } from './data/store';
import { preferredScrollBehavior } from './util/motion';

const exactMatch: IsActiveMatchOptions = {
  paths: 'exact',
  fragment: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
};

const sectionMatch: IsActiveMatchOptions = { ...exactMatch, paths: 'subset' };

interface NavItem {
  label: string;
  icon: string;
  link: string;
  fragment?: string;
  match: IsActiveMatchOptions;
  /** 顯示購物清單數量徽章 */
  showCartCount?: boolean;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    IconComponent,
    DisplaySettingsComponent,
  ],
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly cart = inject(ShoppingCartService);

  protected readonly storeName = store.name;

  protected readonly navItems: readonly NavItem[] = [
    { label: '首頁', icon: 'home', link: '/', match: exactMatch },
    {
      label: '菜單',
      icon: 'restaurant',
      link: '/menu',
      match: sectionMatch,
      showCartCount: true,
    },
    {
      label: '合菜',
      icon: 'playlist-add-check-circle',
      link: '/menu-collection',
      match: sectionMatch,
    },
    {
      label: '店家資訊',
      icon: 'location',
      link: '/',
      fragment: 'info',
      match: exactMatch,
    },
  ];

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return;
    }
    // ViewportScroller 以 window.scrollTo 計算錨點位置，不會套用 CSS scroll-padding，
    // 因此直接讀取 styles.scss 的 scroll-padding-top（隨字級變動，故每次量測），偏移只定義在 CSS
    const root = this.document.documentElement;
    inject(ViewportScroller).setOffset(() => [
      0,
      parseFloat(getComputedStyle(root).scrollPaddingTop) || 0,
    ]);
  }

  /** 點擊目前所在頁面的導覽項目時，捲回頂端或捲到對應區塊 */
  protected onNavClick(link: string, fragment?: string) {
    const url = this.router.serializeUrl(
      this.router.createUrlTree([link], { fragment })
    );
    if (this.router.url !== url) {
      return;
    }
    const behavior = preferredScrollBehavior();
    if (fragment) {
      this.document.getElementById(fragment)?.scrollIntoView({ behavior });
    } else {
      this.document.defaultView?.scrollTo({ top: 0, behavior });
    }
  }

  /** 略過導覽：base href 下的 #main 會被解析成首頁網址，因此改為直接移動焦點 */
  protected skipToMain(event: Event) {
    event.preventDefault();
    this.document.getElementById('main')?.focus();
  }
}
