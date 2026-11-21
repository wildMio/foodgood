import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MenuComponent } from './menu.component';
import { ShoppingCartService } from '../service/shopping-cart.service';

describe('MenuComponent', () => {
  let fixture: ComponentFixture<MenuComponent>;
  let element: HTMLElement;
  let cart: ShoppingCartService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [MenuComponent],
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
      fixture.componentInstance.classifies.length
    );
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
    const key = ShoppingCartService.key('薑絲大腸', 200);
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
    const key = ShoppingCartService.key('薑絲大腸', 200);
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
