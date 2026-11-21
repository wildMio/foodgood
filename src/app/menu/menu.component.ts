import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { goose } from '../../assets/data/goose';
import { IconComponent } from '../component/icon/icon.component';
import { CheckoutDialogComponent } from '../checkout-dialog/checkout-dialog.component';
import { ShoppingCartService } from '../service/shopping-cart.service';

interface Price {
  key: string;
  size: string;
  value: number;
}

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent, CheckoutDialogComponent],
})
export class MenuComponent {
  cart = inject(ShoppingCartService);

  mainProduct = { label: '招牌鵝肉' };

  cartOpen = signal(false);

  // 每個品項固定兩個價格欄位（小／大），只有單一價格時靠右對齊
  classifies = goose.classifies.map((classify, index) => {
    const offset = Math.max(0, 2 - classify.sizes.length);
    return {
      id: `category-${index}`,
      label: classify.label,
      sizes: [...Array(offset).fill(''), ...classify.sizes],
      items: classify.items.map((item) => ({
        label: item.label,
        prices: [
          ...Array(offset).fill(null),
          ...item.prices.map((value, i): Price | null =>
            value !== null
              ? {
                  key: ShoppingCartService.key(item.label, value),
                  size: classify.sizes[i] ?? '',
                  value,
                }
              : null
          ),
        ] as (Price | null)[],
      })),
    };
  });

  activeId = signal(this.classifies[0].id);

  pageTitle = viewChild.required<ElementRef<HTMLElement>>('pageTitle');
  chipBarNav = viewChild.required<ElementRef<HTMLElement>>('chipBarNav');
  chipBar = viewChild.required<ElementRef<HTMLElement>>('chipBar');
  sections = viewChildren<ElementRef<HTMLElement>>('section');
  pageEnd = viewChild.required<ElementRef<HTMLElement>>('pageEnd');

  constructor() {
    const destroyRef = inject(DestroyRef);

    // 依捲動位置標示目前分類
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        return;
      }

      const visibleIds = new Set<string>();
      let atEnd = false;
      let sectionObserver: IntersectionObserver | undefined;

      const syncActiveFromVisible = () => {
        if (this.isLocked()) {
          return;
        }
        if (atEnd) {
          this.setActive(this.classifies[this.classifies.length - 1].id);
          return;
        }
        const firstVisible = this.classifies.find(({ id }) =>
          visibleIds.has(id)
        );
        if (firstVisible) {
          this.setActive(firstVisible.id);
        }
      };

      const observeSections = () => {
        sectionObserver?.disconnect();
        visibleIds.clear();

        // 以 sticky 狀態的實際高度（頂部列 + 分類列）計算偏移，避免把上方的 .page-header 算進去
        const nav = this.chipBarNav().nativeElement;
        const stickyTop = parseFloat(getComputedStyle(nav).top) || 0;
        const stickyBottom = Math.ceil(stickyTop + nav.offsetHeight) || 112;
        const topMargin = stickyBottom + 12;
        // 確保在矮視窗或特大字級時偵測區至少保留 60px，不致縮減為 0 而失效
        const bottomMargin = Math.max(
          0,
          Math.min(
            Math.round(window.innerHeight * 0.7),
            window.innerHeight - topMargin - 60
          )
        );

        sectionObserver = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                visibleIds.add(entry.target.id);
              } else {
                visibleIds.delete(entry.target.id);
              }
            }
            syncActiveFromVisible();
          },
          { rootMargin: `-${topMargin}px 0px -${bottomMargin}px 0px` }
        );
        this.sections().forEach(({ nativeElement }) =>
          sectionObserver!.observe(nativeElement)
        );
      };

      observeSections();

      // 最後一個分類高度不足以捲到頂端，捲到底時直接標示
      const endObserver = new IntersectionObserver(
        ([entry]) => {
          atEnd = entry.isIntersecting;
          syncActiveFromVisible();
        },
        { threshold: 1 }
      );
      endObserver.observe(this.pageEnd().nativeElement);

      const onResize = () => observeSections();
      window.addEventListener('resize', onResize, { passive: true });

      let resizeObserver: ResizeObserver | undefined;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => observeSections());
        resizeObserver.observe(this.chipBarNav().nativeElement);
      }

      // 使用者主動捲動或平滑捲動結束時，立即解除鎖定
      const unlock = () => {
        if (this.lockUntil) {
          this.lockUntil = 0;
        }
      };
      window.addEventListener('scrollend', unlock, { passive: true });
      window.addEventListener('wheel', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });

      destroyRef.onDestroy(() => {
        sectionObserver?.disconnect();
        endObserver.disconnect();
        resizeObserver?.disconnect();
        window.removeEventListener('resize', onResize);
        window.removeEventListener('scrollend', unlock);
        window.removeEventListener('wheel', unlock);
        window.removeEventListener('touchstart', unlock);
      });
    });
  }

  /** 點擊分類後的平滑捲動期間，暫停捲動偵測以免標示跳動 */
  private lockUntil = 0;

  private isLocked() {
    return Date.now() < this.lockUntil;
  }

  setActive(id: string) {
    this.activeId.set(id);
    const bar = this.chipBar().nativeElement;
    const chip = bar.querySelector<HTMLElement>(`[data-target="${id}"]`);
    if (chip) {
      bar.scrollTo({
        left: chip.offsetLeft - (bar.clientWidth - chip.clientWidth) / 2,
        behavior: 'smooth',
      });
    }
  }

  scrollTo(id: string) {
    this.setActive(id);
    this.lockUntil = Date.now() + 1000;
    this.sections()
      .find(({ nativeElement }) => nativeElement.id === id)
      ?.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }

  /** 單份品項可一鍵增減；已選多份時改開啟清單調整份數，避免誤觸一次清空 */
  togglePrice(label: string, price: Price) {
    if (this.cart.quantityOf(price.key) > 1) {
      this.openCart();
      return;
    }
    this.cart.toggle({ label, tag: price.size, value: price.value });
  }

  openCart() {
    this.cartOpen.set(true);
  }

  onCartClosed() {
    this.cartOpen.set(false);
    // 若清單已在對話框內清空，原本觸發的摘要按鈕已移除，避免焦點掉回 document.body
    if (this.cart.count() === 0 && document.activeElement === document.body) {
      this.pageTitle().nativeElement.focus({ preventScroll: true });
    }
  }
}
