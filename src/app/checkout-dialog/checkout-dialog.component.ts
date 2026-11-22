import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';

import {
  CartSnapshot,
  ShoppingCartService,
} from '../service/shopping-cart.service';
import { IconComponent } from '../component/icon/icon.component';
import { createCopyFeedback } from '../util/clipboard';
import { keepScreenAwake } from '../util/wake-lock';

@Component({
  selector: 'app-checkout-dialog',
  templateUrl: './checkout-dialog.component.html',
  styleUrl: './checkout-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent],
})
export class CheckoutDialogComponent {
  cart = inject(ShoppingCartService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly copyHelper = createCopyFeedback();

  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly undoBtn = viewChild<ElementRef<HTMLButtonElement>>('undoBtn');
  readonly continueBtn =
    viewChild<ElementRef<HTMLButtonElement>>('continueBtn');

  readonly closed = output<void>();

  /** 依加入順序列出 */
  readonly items = computed(() =>
    [...this.cart.items().entries()].map(([key, item]) => ({ key, ...item }))
  );

  /** 全螢幕放大、隱藏編輯操作，方便直接拿給店員看（期間保持螢幕常亮） */
  readonly presenting = signal(false);

  /** 清空前的內容，供復原 */
  readonly cleared = signal<CartSnapshot | null>(null);

  readonly copyFeedback = this.copyHelper.feedback;

  constructor() {
    keepScreenAwake(this.presenting);

    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      dialog.showModal();
      // 將初始焦點放在對話框容器本身，避免預設停在「放大給店員看」按鈕
      dialog.focus({ preventScroll: true });

      // 不支援原生 closedby="any" 的瀏覽器（如 Safari）退回以指標座標判斷點擊背景關閉
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        const isOutside = (event: PointerEvent) => {
          const rect = dialog.getBoundingClientRect();
          return (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          );
        };
        let pressedOutside = false;
        const onPointerDown = (event: PointerEvent) => {
          if (!event.isPrimary) {
            return;
          }
          pressedOutside = isOutside(event);
        };
        const onPointerUp = (event: PointerEvent) => {
          if (!event.isPrimary) {
            return;
          }
          if (pressedOutside && isOutside(event)) {
            dialog.close();
          }
          pressedOutside = false;
        };
        const onPointerCancel = () => {
          pressedOutside = false;
        };
        dialog.addEventListener('pointerdown', onPointerDown);
        dialog.addEventListener('pointerup', onPointerUp);
        dialog.addEventListener('pointercancel', onPointerCancel);
        this.destroyRef.onDestroy(() => {
          dialog.removeEventListener('pointerdown', onPointerDown);
          dialog.removeEventListener('pointerup', onPointerUp);
          dialog.removeEventListener('pointercancel', onPointerCancel);
        });
      }
    });
  }

  copyList() {
    return this.copyHelper.copy(
      this.cart.formatText(),
      { copied: '已複製清單' },
      undefined
    );
  }

  decrementItem(key: string) {
    const willRemove = this.cart.quantityOf(key) <= 1;
    this.cart.decrement(key);
    if (willRemove) {
      this.recoverFocusAfterRemoval();
    }
  }

  removeMainProduct() {
    this.cart.removeMainProduct();
    this.recoverFocusAfterRemoval();
  }

  clear() {
    this.cleared.set(this.cart.clear());
    this.presenting.set(false);
    this.copyHelper.reset();
    afterNextRender(
      () => this.undoBtn()?.nativeElement.focus({ preventScroll: true }),
      { injector: this.injector }
    );
  }

  undoClear(snapshot: CartSnapshot) {
    this.cart.restore(snapshot);
    this.cleared.set(null);
    afterNextRender(
      () => this.dialog().nativeElement.focus({ preventScroll: true }),
      { injector: this.injector }
    );
  }

  onClose() {
    this.closed.emit();
  }

  /** 移除項目後避免焦點掉回 document.body：清單已空則移至「繼續瀏覽菜單」，否則移回對話框 */
  private recoverFocusAfterRemoval() {
    afterNextRender(
      () => {
        if (this.cart.count() === 0) {
          this.continueBtn()?.nativeElement.focus({ preventScroll: true });
        } else {
          this.dialog().nativeElement.focus({ preventScroll: true });
        }
      },
      { injector: this.injector }
    );
  }
}
