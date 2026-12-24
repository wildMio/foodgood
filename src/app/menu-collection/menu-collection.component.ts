import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  inject,
  linkedSignal,
} from '@angular/core';
import { DecimalPipe, Location, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { banquetSets } from '../data/banquet-sets';
import { store } from '../data/store';
import { IconComponent } from '../component/icon/icon.component';
import { collectionId } from '../util/collection-id';
import { createCopyFeedback } from '../util/clipboard';

/** 合菜價位（含與上一個價位的差異） */
export interface BanquetTier {
  id: string;
  price: number;
  previousPrice: number | null;
  items: { label: string; isNew: boolean }[];
  newCount: number;
  /** 上一個價位有、這個價位沒有的菜 */
  removedItems: string[];
}

@Component({
  selector: 'app-menu-collection',
  templateUrl: './menu-collection.component.html',
  styleUrl: './menu-collection.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent],
})
export class MenuCollectionComponent {
  private readonly location = inject(Location);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly copyHelper = createCopyFeedback<string>();

  // 各價位並非逐級加菜（高價位可能換掉部分菜色），因此同時列出相較上一個價位新增與換掉的菜
  readonly tiers: readonly BanquetTier[] = banquetSets.map(
    (set, index, all) => {
      const previous = all[index - 1];
      const previousItems = new Set(previous?.items);
      const items = set.items.map((label) => ({
        label,
        isNew: !!previous && !previousItems.has(label),
      }));
      return {
        id: collectionId(set.price),
        price: set.price,
        previousPrice: previous ? previous.price : null,
        items,
        newCount: items.filter((item) => item.isNew).length,
        removedItems:
          previous?.items.filter((label) => !set.items.includes(label)) ?? [],
      };
    }
  );

  protected readonly store = store;

  // 由首頁點選特定價位進入時，標示該合菜
  private readonly routeFragment = toSignal(inject(ActivatedRoute).fragment);

  readonly highlightedId = linkedSignal(() => this.routeFragment() ?? null);

  /** 手機版一次顯示一個價位；預設為網址指定的價位 */
  readonly selectedId = linkedSignal(
    () =>
      this.tiers.find(({ id }) => id === this.routeFragment())?.id ??
      this.tiers[0].id
  );

  readonly copyFeedback = this.copyHelper.feedback;

  /** 手機版切換價位時以 replaceState 同步網址錨點，避免觸發 router 錨點捲動蓋過價位選擇列 */
  selectTier(id: string) {
    this.selectedId.set(id);
    this.highlightedId.set(id);
    if (this.isBrowser) {
      this.location.replaceState(`/menu-collection#${id}`);
    }
  }

  formatSetText(tier: BanquetTier): string {
    const price = tier.price.toLocaleString('zh-TW');
    const items = tier.items
      .map((item, index) => `${index + 1}. ${item.label}`)
      .join('\n');
    return [
      `${store.name} $${price} 合菜（${tier.items.length} 道菜）`,
      items,
      `訂位電話：${store.phone}`,
      `${store.siteUrl}/menu-collection#${tier.id}`,
    ].join('\n');
  }

  copySet(tier: BanquetTier) {
    return this.copyHelper.copy(
      this.formatSetText(tier),
      { copied: '已複製合菜菜單' },
      tier.id
    );
  }
}
