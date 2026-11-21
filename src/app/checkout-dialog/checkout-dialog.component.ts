import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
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
import { copyToClipboard, uniqueAnnouncement } from '../util/clipboard';

type CopyState = 'idle' | 'copied' | 'failed';

@Component({
  selector: 'app-checkout-dialog',
  templateUrl: './checkout-dialog.component.html',
  styleUrls: ['./checkout-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent],
})
export class CheckoutDialogComponent {
  cart = inject(ShoppingCartService);
  private readonly destroyRef = inject(DestroyRef);

  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  closed = output<void>();

  /** 依加入順序列出 */
  items = computed(() =>
    [...this.cart.items().entries()].map(([key, item]) => ({ key, ...item }))
  );

  /** 放大字級、隱藏編輯操作，方便直接拿給店員看 */
  presenting = signal(false);

  /** 清空前的內容，供復原 */
  cleared = signal<CartSnapshot | null>(null);

  copyState = signal<CopyState>('idle');
  copyMessage = signal('');

  private copyTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.copyTimer));

    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      dialog.showModal();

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
          pressedOutside = isOutside(event);
        };
        const onPointerUp = (event: PointerEvent) => {
          if (pressedOutside && isOutside(event)) {
            dialog.close();
          }
          pressedOutside = false;
        };
        dialog.addEventListener('pointerdown', onPointerDown);
        dialog.addEventListener('pointerup', onPointerUp);
        this.destroyRef.onDestroy(() => {
          dialog.removeEventListener('pointerdown', onPointerDown);
          dialog.removeEventListener('pointerup', onPointerUp);
        });
      }
    });
  }

  async copyList() {
    clearTimeout(this.copyTimer);
    const ok = await copyToClipboard(this.cart.formatText());
    this.copyState.set(ok ? 'copied' : 'failed');
    this.copyMessage.set(uniqueAnnouncement(ok ? '已複製清單' : '複製失敗'));
    this.copyTimer = setTimeout(() => {
      this.copyState.set('idle');
      this.copyMessage.set('');
    }, 2000);
  }

  clear() {
    this.cleared.set(this.cart.clear());
    this.presenting.set(false);
    this.copyState.set('idle');
    this.copyMessage.set('');
  }

  undoClear(snapshot: CartSnapshot) {
    this.cart.restore(snapshot);
    this.cleared.set(null);
  }

  onClose() {
    this.closed.emit();
  }
}
