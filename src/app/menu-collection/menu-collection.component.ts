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
import { gooseCollection } from '../../assets/data/goose';
import { store } from '../../assets/data/store';
import { IconComponent } from '../component/icon/icon.component';
import { collectionId } from '../util/collection-id';
import { createCopyFeedback } from '../util/clipboard';

@Component({
  selector: 'app-menu-collection',
  templateUrl: './menu-collection.component.html',
  styleUrls: ['./menu-collection.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent],
})
export class MenuCollectionComponent {
  private readonly location = inject(Location);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly copyHelper = createCopyFeedback<string>();

  // 各價位並非逐級加菜（高價位可能換掉部分菜色），因此只標示「相較上一個價位新增」的菜
  classifies = gooseCollection.map((classify, index, all) => {
    const previous = all[index - 1];
    const previousItems = new Set(previous?.items);
    const items = classify.items.map((label) => ({
      label,
      isNew: !!previous && !previousItems.has(label),
    }));
    return {
      id: collectionId(classify.price),
      price: classify.price,
      previousPrice: previous ? previous.price : null,
      items,
      newCount: items.filter((item) => item.isNew).length,
    };
  });

  store = store;

  // 由首頁點選特定價位進入時，標示該合菜
  private readonly routeFragment = toSignal(inject(ActivatedRoute).fragment);

  highlightedId = linkedSignal(() => this.routeFragment() ?? null);

  /** 手機版一次顯示一個價位；預設為網址指定的價位 */
  selectedId = linkedSignal(
    () =>
      this.classifies.find(({ id }) => id === this.routeFragment())?.id ??
      this.classifies[0].id
  );

  copyFeedback = this.copyHelper.feedback;

  /** 手機版切換價位時以 replaceState 同步網址錨點，避免觸發 router 錨點捲動蓋過價位選擇列 */
  selectTier(id: string) {
    this.selectedId.set(id);
    this.highlightedId.set(id);
    if (this.isBrowser) {
      this.location.replaceState(`/menu-collection#${id}`);
    }
  }

  formatSetText(classify: (typeof this.classifies)[number]): string {
    const price = classify.price.toLocaleString('zh-TW');
    const items = classify.items
      .map((item, index) => `${index + 1}. ${item.label}`)
      .join('\n');
    return [
      `${store.name} $${price} 合菜（${classify.items.length} 道菜）`,
      items,
      `訂位電話：${store.phone}`,
      `${store.siteUrl}/menu-collection#${classify.id}`,
    ].join('\n');
  }

  copySet(classify: (typeof this.classifies)[number]) {
    return this.copyHelper.copy(
      this.formatSetText(classify),
      { copied: '已複製合菜菜單' },
      classify.id
    );
  }
}
