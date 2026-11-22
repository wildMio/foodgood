import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

import { menuCategories, signatureDish } from '../data/menu';
import { IconComponent } from '../component/icon/icon.component';
import { CheckoutDialogComponent } from '../checkout-dialog/checkout-dialog.component';
import { ShoppingCartService } from '../service/shopping-cart.service';
import { dishId } from '../util/dish-id';
import { preferredScrollBehavior } from '../util/motion';
import { createScrollSpy } from '../util/scroll-spy';

interface Price {
  key: string;
  size: string;
  value: number;
}

/** 每個品項固定兩個價格欄位（小／大），只有單一價格時靠右對齊 */
const PRICE_COLUMNS = 2;

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent, CheckoutDialogComponent],
})
export class MenuComponent {
  private readonly document = inject(DOCUMENT);
  protected readonly cart = inject(ShoppingCartService);

  protected readonly signatureDish = {
    ...signatureDish,
    id: dishId(signatureDish.label),
  };

  /** 由首頁推薦菜進入時（#dish-品名），標示該道菜；捲動由路由的錨點捲動處理 */
  protected readonly highlightedId = toSignal(inject(ActivatedRoute).fragment);

  protected readonly cartOpen = signal(false);

  readonly categories = menuCategories.map((category, index) => {
    const offset = Math.max(0, PRICE_COLUMNS - category.sizes.length);
    return {
      id: `category-${index}`,
      label: category.label,
      /** 桌機雙欄時每欄的列數 */
      rows: Math.ceil(category.items.length / 2),
      items: category.items.map((item) => ({
        id: dishId(item.label),
        label: item.label,
        prices: [
          ...Array<null>(offset).fill(null),
          ...item.prices.map((value, i): Price | null => {
            if (value === null) {
              return null;
            }
            const size = category.sizes[i] ?? '';
            return {
              key: ShoppingCartService.key(item.label, size),
              size,
              value,
            };
          }),
        ],
      })),
    };
  });

  private readonly pageTitle =
    viewChild.required<ElementRef<HTMLElement>>('pageTitle');
  private readonly chipBarNav =
    viewChild.required<ElementRef<HTMLElement>>('chipBarNav');
  private readonly chipBar =
    viewChild.required<ElementRef<HTMLElement>>('chipBar');
  private readonly sections = viewChildren<ElementRef<HTMLElement>>('section');
  private readonly pageEnd =
    viewChild.required<ElementRef<HTMLElement>>('pageEnd');

  private readonly scrollSpy = createScrollSpy({
    ids: this.categories.map(({ id }) => id),
    sections: this.sections,
    stickyNav: this.chipBarNav,
    end: this.pageEnd,
    onChange: (id) => this.centerChip(id),
  });

  /** 目前所在的分類（依捲動位置） */
  readonly activeId = this.scrollSpy.active;

  /** 把目前分類的按鈕捲到分類列中央 */
  private centerChip(id: string) {
    const bar = this.chipBar().nativeElement;
    const chip = bar.querySelector<HTMLElement>(`[data-target="${id}"]`);
    if (chip) {
      bar.scrollTo({
        left: chip.offsetLeft - (bar.clientWidth - chip.clientWidth) / 2,
        behavior: preferredScrollBehavior(),
      });
    }
  }

  protected jumpTo(id: string) {
    this.scrollSpy.jumpTo(id, () =>
      this.sections()
        .find(({ nativeElement }) => nativeElement.id === id)
        ?.nativeElement.scrollIntoView({ behavior: preferredScrollBehavior() })
    );
  }

  /** 單份品項可一鍵增減；已選多份時改開啟清單調整份數，避免誤觸一次清空 */
  protected togglePrice(label: string, price: Price) {
    if (this.cart.quantityOf(price.key) > 1) {
      this.openCart();
      return;
    }
    this.cart.toggle({ label, tag: price.size, value: price.value });
  }

  protected openCart() {
    this.cartOpen.set(true);
  }

  protected onCartClosed() {
    this.cartOpen.set(false);
    // 若清單已在對話框內清空，原本觸發的摘要按鈕已移除，避免焦點掉回 document.body
    if (
      this.cart.count() === 0 &&
      this.document.activeElement === this.document.body
    ) {
      this.pageTitle().nativeElement.focus({ preventScroll: true });
    }
  }
}
