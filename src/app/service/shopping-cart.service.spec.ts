import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { CART_TTL, ShoppingCartService } from './shopping-cart.service';

describe('ShoppingCartService', () => {
  let service: ShoppingCartService;
  const item = { label: '薑絲大腸', tag: '小', value: 200 };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(ShoppingCartService);
  });

  it('should toggle items and compute count and total', () => {
    service.toggle(item);
    service.toggle({ label: '糖醋排骨', tag: '大', value: 300 });
    expect(service.count()).toBe(2);
    expect(service.total()).toBe(500);

    service.toggle(item);
    expect(service.count()).toBe(1);
    expect(service.total()).toBe(300);
  });

  it('should increment and decrement item quantities and remove at zero', () => {
    const key = ShoppingCartService.key('白飯1碗', '');
    service.toggle({ label: '白飯1碗', tag: '', value: 10 });
    service.increment(key);
    service.increment(key);

    expect(service.quantityOf(key)).toBe(3);
    expect(service.count()).toBe(3);
    expect(service.total()).toBe(30);

    service.decrement(key);
    expect(service.quantityOf(key)).toBe(2);
    expect(service.total()).toBe(20);

    service.decrement(key);
    service.decrement(key);
    expect(service.quantityOf(key)).toBe(0);
    expect(service.count()).toBe(0);
  });

  it('should count main product without adding to total', () => {
    service.toggleMainProduct({ label: '招牌鵝肉' });
    expect(service.count()).toBe(1);
    expect(service.total()).toBe(0);
  });

  it('should persist selection to localStorage after restore', () => {
    TestBed.tick();
    service.toggle(item);
    service.toggleMainProduct({ label: '招牌鵝肉' });
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem('selectedItems')!)).toEqual([
      ['薑絲大腸|小', { ...item, quantity: 1 }],
    ]);
    expect(localStorage.getItem('mainProduct')).toContain('招牌鵝肉');
    expect(Number(localStorage.getItem('cartUpdatedAt'))).toBeGreaterThan(0);
  });

  it('should migrate legacy stored items without quantity and merge changes', () => {
    const legacy = { label: '糖醋排骨', tag: '大', value: '300' };
    localStorage.setItem(
      'selectedItems',
      JSON.stringify([['糖醋排骨-300', legacy]])
    );
    localStorage.setItem('cartUpdatedAt', String(Date.now()));
    service.toggle(item);
    TestBed.tick();
    expect(service.count()).toBe(2);
    expect(service.total()).toBe(500);
    // 舊版 key（品名-價格）會依品名與份量重新產生
    expect(service.quantityOf('糖醋排骨|大')).toBe(1);
  });

  it('should normalize legacy full-width digits in stored dish names', () => {
    localStorage.setItem(
      'selectedItems',
      JSON.stringify([
        ['白飯１碗-10', { label: '白飯１碗', tag: '', value: 10, quantity: 2 }],
      ])
    );
    localStorage.setItem('cartUpdatedAt', String(Date.now()));
    TestBed.tick();
    expect(service.quantityOf(ShoppingCartService.key('白飯1碗', ''))).toBe(2);
  });

  it('should keep different sizes of the same dish separate even at the same price', () => {
    service.toggle({ label: '測試菜', tag: '小', value: 100 });
    service.toggle({ label: '測試菜', tag: '大', value: 100 });
    expect(service.count()).toBe(2);
    expect(service.quantityOf(ShoppingCartService.key('測試菜', '小'))).toBe(1);
    expect(service.quantityOf(ShoppingCartService.key('測試菜', '大'))).toBe(1);
  });

  it('should discard expired or untimestamped stored lists', () => {
    localStorage.setItem(
      'selectedItems',
      JSON.stringify([['薑絲大腸-200', { ...item, quantity: 1 }]])
    );
    localStorage.setItem('mainProduct', JSON.stringify({ label: '招牌鵝肉' }));
    localStorage.setItem('cartUpdatedAt', String(Date.now() - CART_TTL - 1));
    TestBed.tick();
    expect(service.count()).toBe(0);
    expect(localStorage.getItem('selectedItems')).toBe('[]');
    expect(localStorage.getItem('mainProduct')).toBeNull();
    expect(localStorage.getItem('cartUpdatedAt')).toBeNull();
  });

  it('should restore current menu prices and drop dishes no longer offered', () => {
    localStorage.setItem(
      'selectedItems',
      JSON.stringify([
        ['薑絲大腸|小', { ...item, value: 150, quantity: 2 }],
        ['已下架|小', { ...item, label: '已下架', quantity: 1 }],
        ['鐵板豆腐|小', { ...item, label: '鐵板豆腐', quantity: 1 }],
      ])
    );
    localStorage.setItem('mainProduct', JSON.stringify({ label: '舊招牌' }));
    localStorage.setItem('cartUpdatedAt', String(Date.now()));
    TestBed.tick();
    expect(service.count()).toBe(2);
    expect(service.total()).toBe(400);
    expect(service.mainProduct()).toBeNull();
  });

  describe('changes from another tab', () => {
    const writeFromOtherTab = (entries: Record<string, string | null>) => {
      for (const [key, value] of Object.entries(entries)) {
        if (value === null) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, value);
        }
      }
      for (const key of Object.keys(entries)) {
        window.dispatchEvent(new StorageEvent('storage', { key }));
      }
    };

    it('should be applied so later changes do not overwrite them', () => {
      TestBed.tick();
      service.toggle(item);
      writeFromOtherTab({
        selectedItems: JSON.stringify([
          ['薑絲大腸|小', { ...item, quantity: 1 }],
          [
            '糖醋排骨|大',
            { label: '糖醋排骨', tag: '大', value: 300, quantity: 1 },
          ],
        ]),
        cartUpdatedAt: String(Date.now()),
      });
      expect(service.count()).toBe(2);

      service.toggleMainProduct({ label: '招牌鵝肉' });
      expect(JSON.parse(localStorage.getItem('selectedItems')!)).toHaveLength(
        2
      );
    });

    it('should not be written back, so different site versions cannot loop', () => {
      TestBed.tick();
      const otherVersion = JSON.stringify([
        ['薑絲大腸|小', { ...item, value: 150, quantity: 1 }],
      ]);
      writeFromOtherTab({
        selectedItems: otherVersion,
        cartUpdatedAt: String(Date.now()),
      });
      TestBed.tick();
      expect(service.total()).toBe(200);
      expect(localStorage.getItem('selectedItems')).toBe(otherVersion);
    });

    it('should clear the list when it was cleared elsewhere', () => {
      TestBed.tick();
      service.toggle(item);
      writeFromOtherTab({ selectedItems: '[]', cartUpdatedAt: null });
      expect(service.count()).toBe(0);
    });
  });

  it('should clear everything and restore from snapshot', () => {
    service.toggle(item);
    service.toggleMainProduct({ label: '招牌鵝肉' });
    const snapshot = service.clear();
    expect(service.count()).toBe(0);

    service.restore(snapshot);
    expect(service.count()).toBe(2);
    expect(service.total()).toBe(200);
  });

  it('should format selected items as readable plain text', () => {
    service.toggleMainProduct({ label: '招牌鵝肉' });
    service.toggle(item);
    service.toggle({ label: '白飯1碗', tag: '', value: 10 });
    service.increment(ShoppingCartService.key('白飯1碗', ''));

    expect(service.formatText()).toBe(
      [
        '鵝香鵝肉餐廳 點餐清單',
        '- 招牌鵝肉（時價）',
        '- 薑絲大腸（小） $200',
        '- 白飯1碗 ×2 $20',
        '合計：$220＋時價',
      ].join('\n')
    );
  });

  it('should ignore malformed mainProduct and invalid items when restoring', () => {
    localStorage.setItem('selectedItems', JSON.stringify([['bad', null]]));
    localStorage.setItem('mainProduct', JSON.stringify({ wrong: 123 }));
    localStorage.setItem('cartUpdatedAt', String(Date.now()));
    TestBed.tick();

    expect(service.count()).toBe(0);
    expect(service.mainProduct()).toBeNull();
  });

  it('should clear cartUpdatedAt when emptied and ignore no-op mutations', () => {
    TestBed.tick();
    service.increment('missing-key');
    service.decrement('missing-key');
    TestBed.tick();
    expect(localStorage.getItem('cartUpdatedAt')).toBeNull();

    service.toggle(item);
    TestBed.tick();
    expect(Number(localStorage.getItem('cartUpdatedAt'))).toBeGreaterThan(0);

    service.clear();
    TestBed.tick();
    expect(localStorage.getItem('cartUpdatedAt')).toBeNull();
  });

  it('should not throw when localStorage writes fail', () => {
    TestBed.tick();
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });

    expect(() => {
      service.toggle(item);
      TestBed.tick();
    }).not.toThrow();

    setItemSpy.mockRestore();
  });
});
