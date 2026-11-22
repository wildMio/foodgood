import {
  Injectable,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { store } from '../data/store';
import {
  getStorageItem,
  removeStorageItem,
  setStorageItem,
} from '../util/storage';

export interface CartItem {
  label: string;
  tag: string;
  value: number;
  quantity: number;
}

export type CartItemInput = Omit<CartItem, 'quantity'>;

export interface MainProduct {
  label: string;
}

export interface CartSnapshot {
  items: Map<string, CartItem>;
  mainProduct: MainProduct | null;
}

/** 清單最後修改超過此時間即視為過期（例如上次來店時選的品項），不再還原 */
export const CART_TTL = 12 * 60 * 60 * 1000;

function read<T>(key: string, fallback: T): T {
  const raw = getStorageItem(key);
  if (raw === null) {
    return fallback;
  }
  try {
    return (JSON.parse(raw) as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function normalizeMainProduct(raw: unknown): MainProduct | null {
  if (
    raw &&
    typeof raw === 'object' &&
    'label' in raw &&
    typeof raw.label === 'string' &&
    raw.label.length > 0
  ) {
    return { label: raw.label };
  }
  return null;
}

/** 舊版品名使用全形數字（例如「白飯１碗」），統一為半形以對應目前菜單 */
const toHalfWidthDigits = (text: string) =>
  text.replace(/[０-９]/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) - 0xfee0)
  );

/**
 * 相容舊版（value 為字串、無 quantity、key 為「品名-價格」、全形數字品名）並過濾異常資料；
 * key 一律由品名與份量重新產生，不信任儲存的 key
 */
function normalizeStoredItems(entries: unknown): [string, CartItem][] {
  if (!Array.isArray(entries)) {
    return [];
  }
  const normalized: [string, CartItem][] = [];
  for (const entry of entries) {
    if (!Array.isArray(entry) || entry.length < 2) {
      continue;
    }
    const raw = entry[1] as Partial<CartItem> | null;
    if (!raw || typeof raw.label !== 'string') {
      continue;
    }
    const value = Number(raw.value);
    const quantity = Math.max(1, Math.floor(Number(raw.quantity ?? 1)));
    if (!Number.isFinite(value) || !Number.isFinite(quantity)) {
      continue;
    }
    const label = toHalfWidthDigits(raw.label);
    const tag = typeof raw.tag === 'string' ? raw.tag : '';
    normalized.push([
      ShoppingCartService.key(label, tag),
      { label, tag, value, quantity },
    ]);
  }
  return normalized;
}

@Injectable({
  providedIn: 'root',
})
export class ShoppingCartService {
  readonly items = signal(new Map<string, CartItem>());

  readonly mainProduct = signal<MainProduct | null>(null);

  /** 已從 localStorage 載入；載入前不寫回，避免覆蓋既有資料 */
  private readonly restored = signal(false);

  /** 最後一次修改清單的時間，0 表示從未修改 */
  private readonly updatedAt = signal(0);

  readonly count = computed(
    () =>
      [...this.items().values()].reduce((sum, item) => sum + item.quantity, 0) +
      (this.mainProduct() ? 1 : 0)
  );

  readonly total = computed(() =>
    [...this.items().values()].reduce(
      (sum, item) => sum + item.value * item.quantity,
      0
    )
  );

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return;
    }

    // 於 hydration 完成後才還原，確保與預先渲染的 HTML 一致；
    // 與還原前已發生的操作合併（例如 hydration 期間重播的點擊），不覆蓋
    afterNextRender(() => {
      const updatedAt = read<number>('cartUpdatedAt', 0);
      if (Number.isFinite(updatedAt) && Date.now() - updatedAt < CART_TTL) {
        const stored = normalizeStoredItems(read('selectedItems', []));
        this.items.update((current) => new Map([...stored, ...current]));
        this.mainProduct.update(
          (current) =>
            current ?? normalizeMainProduct(read<unknown>('mainProduct', null))
        );
        this.updatedAt.update((current) => current || updatedAt);
      }
      this.restored.set(true);
    });

    // 過期時會寫回目前（空的）清單，順便清除舊資料
    effect(() => {
      if (!this.restored()) {
        return;
      }
      const product = this.mainProduct();
      const updatedAt = this.updatedAt();
      setStorageItem(
        'selectedItems',
        JSON.stringify([...this.items().entries()])
      );
      if (product) {
        setStorageItem('mainProduct', JSON.stringify(product));
      } else {
        removeStorageItem('mainProduct');
      }
      if (updatedAt) {
        setStorageItem('cartUpdatedAt', String(updatedAt));
      } else {
        removeStorageItem('cartUpdatedAt');
      }
    });
  }

  private syncTimestamp() {
    this.updatedAt.set(
      this.items().size > 0 || this.mainProduct() ? Date.now() : 0
    );
  }

  /** 品項識別：品名＋份量（同品項大小份即使同價也不會互相覆蓋；價格調整也不影響已選項目） */
  static key(label: string, size: string) {
    return `${label}|${size}`;
  }

  has(key: string) {
    return this.items().has(key);
  }

  quantityOf(key: string) {
    return this.items().get(key)?.quantity ?? 0;
  }

  toggle(item: CartItemInput) {
    const key = ShoppingCartService.key(item.label, item.tag);
    this.items.update((items) => {
      const next = new Map(items);
      if (!next.delete(key)) {
        next.set(key, { ...item, quantity: 1 });
      }
      return next;
    });
    this.syncTimestamp();
  }

  increment(key: string) {
    let changed = false;
    this.items.update((items) => {
      const item = items.get(key);
      if (!item) {
        return items;
      }
      changed = true;
      const next = new Map(items);
      next.set(key, { ...item, quantity: item.quantity + 1 });
      return next;
    });
    if (changed) {
      this.syncTimestamp();
    }
  }

  decrement(key: string) {
    let changed = false;
    this.items.update((items) => {
      const item = items.get(key);
      if (!item) {
        return items;
      }
      changed = true;
      const next = new Map(items);
      if (item.quantity <= 1) {
        next.delete(key);
      } else {
        next.set(key, { ...item, quantity: item.quantity - 1 });
      }
      return next;
    });
    if (changed) {
      this.syncTimestamp();
    }
  }

  remove(key: string) {
    let changed = false;
    this.items.update((items) => {
      if (!items.has(key)) {
        return items;
      }
      changed = true;
      const next = new Map(items);
      next.delete(key);
      return next;
    });
    if (changed) {
      this.syncTimestamp();
    }
  }

  toggleMainProduct(product: MainProduct) {
    this.mainProduct.update((current) =>
      current ? null : { label: product.label }
    );
    this.syncTimestamp();
  }

  removeMainProduct() {
    if (!this.mainProduct()) {
      return;
    }
    this.mainProduct.set(null);
    this.syncTimestamp();
  }

  /** 清空清單，回傳清空前的內容供復原 */
  clear(): CartSnapshot {
    const snapshot = {
      items: new Map(this.items()),
      mainProduct: this.mainProduct(),
    };
    this.items.set(new Map());
    this.mainProduct.set(null);
    this.syncTimestamp();
    return snapshot;
  }

  restore(snapshot: CartSnapshot) {
    this.items.set(new Map(snapshot.items));
    this.mainProduct.set(snapshot.mainProduct);
    this.syncTimestamp();
  }

  /** 產出適合貼到 LINE 群組討論的純文字點餐清單 */
  formatText(): string {
    const lines: string[] = [`${store.name} 點餐清單`];
    const main = this.mainProduct();
    if (main) {
      lines.push(`- ${main.label}（時價）`);
    }
    for (const item of this.items().values()) {
      const size = item.tag ? `（${item.tag}）` : '';
      const qty = item.quantity > 1 ? ` ×${item.quantity}` : '';
      lines.push(`- ${item.label}${size}${qty} $${item.value * item.quantity}`);
    }
    const suffix = main ? '＋時價' : '';
    lines.push(`合計：$${this.total().toLocaleString('zh-TW')}${suffix}`);
    return lines.join('\n');
  }
}
