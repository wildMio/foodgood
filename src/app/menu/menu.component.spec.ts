import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { MenuComponent } from './menu.component';
import { ShoppingCartService } from '../service/shopping-cart.service';

describe('MenuComponent', () => {
  let fixture: ComponentFixture<MenuComponent>;
  let element: HTMLElement;
  let cart: ShoppingCartService;
  let fragment: BehaviorSubject<string | null>;

  beforeEach(async () => {
    localStorage.clear();
    fragment = new BehaviorSubject<string | null>(null);
    TestBed.configureTestingModule({
      imports: [MenuComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { fragment } },
      ],
    });
    cart = TestBed.inject(ShoppingCartService);
    fixture = TestBed.createComponent(MenuComponent);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('should render readable item names and category chips', () => {
    expect(element.querySelector('.menu-name')?.textContent?.trim()).toBe(
      '薑絲大腸'
    );
    expect(element.querySelectorAll('.chip').length).toBe(
      fixture.componentInstance.categories.length
    );
  });

  it('should label each price with its size so columns are not needed', () => {
    const [small, large] = element
      .querySelectorAll('.menu-row')[0]
      .querySelectorAll('.price-toggle');
    expect(small.querySelector('.price-size')?.textContent).toBe('小');
    expect(large.querySelector('.price-size')?.textContent).toBe('大');
    // 單一份量（主食）不標示
    const rice = [...element.querySelectorAll('.menu-row')].find((row) =>
      row.textContent?.includes('白飯1碗')
    )!;
    expect(rice.querySelector('.price-size')).toBeNull();
  });

  it('should highlight the dish linked from the home page', async () => {
    fragment.next('dish-糖醋排骨');
    await fixture.whenStable();
    const highlighted = element.querySelectorAll('.is-highlighted');
    expect(highlighted.length).toBe(1);
    expect(highlighted[0].id).toBe('dish-糖醋排骨');
  });

  it('should add item when price is clicked and show summary bar', async () => {
    expect(element.querySelector('.summary')).toBeNull();

    const price = element.querySelector<HTMLButtonElement>(
      '.menu-row .price-toggle'
    )!;
    price.click();
    await fixture.whenStable();

    expect(price.getAttribute('aria-pressed')).toBe('true');
    expect(cart.count()).toBe(1);
    expect(element.querySelector('.summary')?.textContent).toContain('$200');
  });

  it('should display quantity badge when an item has multiple servings and open dialog declaratively', async () => {
    const key = ShoppingCartService.key('薑絲大腸', '小');
    cart.toggle({ label: '薑絲大腸', tag: '小', value: 200 });
    cart.increment(key);
    await fixture.whenStable();

    expect(element.querySelector('.qty-badge')?.textContent?.trim()).toBe('×2');

    element.querySelector<HTMLButtonElement>('.summary')!.click();
    await fixture.whenStable();

    const dialog = element.querySelector('app-checkout-dialog dialog');
    expect(dialog).toBeTruthy();

    (dialog as HTMLDialogElement).close();
    await fixture.whenStable();
    expect(element.querySelector('app-checkout-dialog')).toBeNull();
  });

  it('should open dialog instead of removing when clicking an item with multiple servings', async () => {
    const key = ShoppingCartService.key('薑絲大腸', '小');
    cart.toggle({ label: '薑絲大腸', tag: '小', value: 200 });
    cart.increment(key);
    await fixture.whenStable();

    const price = element.querySelector<HTMLButtonElement>(
      '.menu-row .price-toggle'
    )!;
    price.click();
    await fixture.whenStable();

    expect(cart.quantityOf(key)).toBe(2);
    expect(element.querySelector('app-checkout-dialog dialog')).toBeTruthy();
  });

  it('should toggle main product from the feature section', async () => {
    const featureBtn = element.querySelector<HTMLButtonElement>(
      '.feature .price-toggle'
    )!;
    featureBtn.click();
    await fixture.whenStable();

    expect(cart.mainProduct()?.label).toBe('招牌鵝肉');
    expect(featureBtn.getAttribute('aria-pressed')).toBe('true');
  });
});
