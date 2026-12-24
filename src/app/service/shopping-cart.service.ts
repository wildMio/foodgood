import {
  DOCUMENT,
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { findPrice, signatureDish } from '../data/menu';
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

interface StoredCart extends CartSnapshot {
  /** 最後一次修改清單的時間，0 表示空清單 */
  updatedAt: number;
}

/** 清單最後修改超過此時間即視為過期（例如上次來店時選的品項），不再還原 */
export const CART_TTL = 12 * 60 * 60 * 1000;

const ITEMS_KEY = 'selectedItems';
const MAIN_PRODUCT_KEY = 'mainProduct';
const UPDATED_AT_KEY = 'cartUpdatedAt';
const STORAGE_KEYS = [ITEMS_KEY, MAIN_PRODUCT_KEY, UPDATED_AT_KEY];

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

/** 只還原目前菜單上的招牌菜 */
function normalizeMainProduct(raw: unknown): MainProduct | null {
  return raw &&
    typeof raw === 'object' &&
    'label' in raw &&
    raw.label === signatureDish.label
    ? { label: signatureDish.label }
    : null;
}

/** 舊版品名使用全形數字（例如「白飯１碗」），統一為半形以對應目前菜單 */
const toHalfWidthDigits = (text: string) =>
  text.replace(/[０-９]/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) - 0xfee0)
  );

/**
 * 相容舊版（value 為字串、無 quantity、key 為「品名-價格」、全形數字品名）並過濾異常資料；
 * 只信任品名、份量與份數：key 重新產生，價格取自目前菜單，已下架的品項不還原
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
    const quantity = Math.max(1, Math.floor(Number(raw.quantity ?? 1)));
    const label = toHalfWidthDigits(raw.label);
    const tag = typeof raw.tag === 'string' ? raw.tag : '';
    const value = findPrice(label, tag);
    if (value === null || !Number.isFinite(quantity)) {
      continue;
    }
    normalized.push([
      ShoppingCartService.key(label, tag),
      { label, tag, value, quantity },
    ]);
  }
  return normalized;
}

/** 讀取已保存的清單；過期或沒有時間戳記時視為空清單 */
function readStoredCart(): StoredCart {
  const updatedAt = read<number>(UPDATED_AT_KEY, 0);
  if (!Number.isFinite(updatedAt) || Date.now() - updatedAt >= CART_TTL) {
    return { items: new Map(), mainProduct: null, updatedAt: 0 };
  }
  return {
    items: new Map(normalizeStoredItems(read<unknown>(ITEMS_KEY, []))),
    mainProduct: normalizeMainProduct(read<unknown>(MAIN_PRODUCT_KEY, null)),
    updatedAt,
  };
}

@Injectable({
  providedIn: 'root',
})
export class ShoppingCartService {
  readonly items = signal(new Map<string, CartItem>());

  readonly mainProduct = signal<MainProduct | null>(null);

  /** 已從 localStorage 載入；載入前不寫回，避免覆蓋既有資料 */
  private restored = false;

  /** 最後一次修改清單的時間，0 表示空清單 */
  private updatedAt = 0;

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
      const stored = readStoredCart();
      this.items.update((current) => new Map([...stored.items, ...current]));
      this.mainProduct.update((current) => current ?? stored.mainProduct);
      this.updatedAt ||= stored.updatedAt;
      this.restored = true;
      // 過期時會寫回目前（空的）清單，順便清除舊資料
      this.persist();
    });

    this.syncAcrossTabs();
  }

  /**
   * 其他分頁修改清單時同步到本分頁，避免之後的操作以舊內容覆蓋。
   * 只套用、不寫回：否則新舊版網站同時開著時，兩邊會不斷互相改寫價格。
   */
  private syncAcrossTabs() {
    const window = inject(DOCUMENT).defaultView;
    const onStorage = ({ key }: StorageEvent) => {
      // key 為 null 表示儲存空間被整個清空
      if (this.restored && (key === null || STORAGE_KEYS.includes(key))) {
        const stored = readStoredCart();
        this.items.set(stored.items);
        this.mainProduct.set(stored.mainProduct);
        this.updatedAt = stored.updatedAt;
      }
    };
    window?.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() =>
      window?.removeEventListener('storage', onStorage)
    );
  }

  private persist() {
    if (!this.restored) {
      return;
    }
    setStorageItem(ITEMS_KEY, JSON.stringify([...this.items()]));
    const product = this.mainProduct();
    if (product) {
      setStorageItem(MAIN_PRODUCT_KEY, JSON.stringify(product));
    } else {
      removeStorageItem(MAIN_PRODUCT_KEY);
    }
    if (this.updatedAt) {
      setStorageItem(UPDATED_AT_KEY, String(this.updatedAt));
    } else {
      removeStorageItem(UPDATED_AT_KEY);
    }
  }

  /** 使用者修改清單後呼叫：更新時間戳記並保存 */
  private commit() {
    this.updatedAt =
      this.items().size > 0 || this.mainProduct() ? Date.now() : 0;
    this.persist();
  }

  /** 品項識別：品名＋份量（同品項大小份即使同價也不會互相覆蓋；價格調整也不影響已選項目） */
  static key(label: string, size: string) {
    return `${label}|${size}`;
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
    this.commit();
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
      this.commit();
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
      this.commit();
    }
  }

  toggleMainProduct(product: MainProduct) {
    this.mainProduct.update((current) =>
      current ? null : { label: product.label }
    );
    this.commit();
  }

  removeMainProduct() {
    if (!this.mainProduct()) {
      return;
    }
    this.mainProduct.set(null);
    this.commit();
  }

  /** 清空清單，回傳清空前的內容供復原 */
  clear(): CartSnapshot {
    const snapshot = {
      items: new Map(this.items()),
      mainProduct: this.mainProduct(),
    };
    this.items.set(new Map());
    this.mainProduct.set(null);
    this.commit();
    return snapshot;
  }

  restore(snapshot: CartSnapshot) {
    this.items.set(new Map(snapshot.items));
    this.mainProduct.set(snapshot.mainProduct);
    this.commit();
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
