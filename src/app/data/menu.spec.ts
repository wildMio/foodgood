import { ShoppingCartService } from '../service/shopping-cart.service';
import { banquetSets } from './banquet-sets';
import { menuCategories } from './menu';
import { store } from './store';

describe('menu data', () => {
  it('should give every dish and size a unique cart key', () => {
    const keys = menuCategories.flatMap((category) =>
      category.items.flatMap((item) =>
        item.prices.flatMap((price, index) =>
          price === null
            ? []
            : [ShoppingCartService.key(item.label, category.sizes[index] ?? '')]
        )
      )
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('should use unique dish names (used as anchors and in cart keys)', () => {
    const labels = menuCategories.flatMap((category) =>
      category.items.map(({ label }) => label)
    );
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('should write dish names with half-width digits', () => {
    for (const category of menuCategories) {
      for (const item of category.items) {
        expect(item.label, item.label).not.toMatch(/[０-９]/);
      }
    }
  });

  it('should list one price per size column', () => {
    for (const category of menuCategories) {
      for (const item of category.items) {
        expect(item.prices.length, item.label).toBe(category.sizes.length);
      }
    }
  });

  it('should list banquet sets in ascending price order', () => {
    const prices = banquetSets.map(({ price }) => price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('should derive phone formats from the international number', () => {
    expect(store.phone).toBe('03-497-0458');
    expect(store.phoneHref).toBe('tel:+88634970458');
  });
});
