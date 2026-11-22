import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';

import { banquetSets } from '../data/banquet-sets';
import { menuCategories, signatureDish } from '../data/menu';
import { store } from '../data/store';
import { IconComponent } from '../component/icon/icon.component';
import {
  OpenStatus,
  formatSchedule,
  getOpenStatus,
} from '../util/business-hours';
import { collectionId } from '../util/collection-id';
import { dishId } from '../util/dish-id';

/** 營業狀態重新計算的間隔（頁面長時間開著時，跨過營業時段也能更新） */
const STATUS_REFRESH_MS = 60_000;

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
})
export class HomeComponent {
  protected readonly store = store;
  protected readonly signatureDish = signatureDish;

  protected readonly year = new Date().getFullYear();

  // 網址為固定常數，可安全略過 resource URL 檢查
  protected readonly mapEmbedUrl = inject(
    DomSanitizer
  ).bypassSecurityTrustResourceUrl(store.mapEmbedUrl);

  // 營業狀態取決於當下時間，只在瀏覽器計算（預先渲染時不輸出）
  readonly status = signal<OpenStatus | null>(null);

  protected readonly scheduleText = formatSchedule(
    store.hours,
    store.closedWeekdays
  );

  protected readonly dishId = dishId;

  readonly signatures = store.signatures.flatMap(({ label, text }) => {
    for (const category of menuCategories) {
      const item = category.items.find((item) => item.label === label);
      if (item) {
        const priceText = item.prices
          .flatMap((value, index) =>
            value === null ? [] : [{ size: category.sizes[index] ?? '', value }]
          )
          .map(({ size, value }) => `${size ? `${size} ` : ''}$${value}`)
          .join('／');
        return [{ label, text, priceText }];
      }
    }
    return [];
  });

  protected readonly collections = banquetSets.map((set) => ({
    fragment: collectionId(set.price),
    price: set.price.toLocaleString('zh-TW'),
    count: set.items.length,
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);
    // 僅在瀏覽器執行（錨點捲動由路由處理，地圖以原生 lazy loading 延後載入）
    afterNextRender(() => {
      const update = () =>
        this.status.set(getOpenStatus(store.hours, store.closedWeekdays));
      update();
      const timer = setInterval(update, STATUS_REFRESH_MS);
      destroyRef.onDestroy(() => clearInterval(timer));
    });
  }
}
