import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { CheckoutDialogComponent } from './checkout-dialog.component';
import { ShoppingCartService } from '../service/shopping-cart.service';

describe('CheckoutDialogComponent', () => {
  let fixture: ComponentFixture<CheckoutDialogComponent>;
  let cart: ShoppingCartService;
  let element: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [CheckoutDialogComponent],
    });
    cart = TestBed.inject(ShoppingCartService);
    fixture = TestBed.createComponent(CheckoutDialogComponent);
    element = fixture.nativeElement;
  });

  it('should show empty state without items', async () => {
    await fixture.whenStable();
    expect(element.textContent).toContain('尚未選擇任何品項');
  });

  it('should list items with total and allow incrementing and removing via stepper', async () => {
    cart.toggle({ label: '薑絲大腸', tag: '小', value: 200 });
    cart.toggle({ label: '糖醋排骨', tag: '大', value: 300 });
    await fixture.whenStable();

    expect(element.querySelectorAll('.sheet-row').length).toBe(2);
    expect(element.querySelector('.total')?.textContent).toContain('$500');

    const firstRowButtons = element.querySelectorAll<HTMLButtonElement>(
      '.sheet-row:first-child .stepper-btn'
    );
    // 增加份數
    firstRowButtons[1].click();
    await fixture.whenStable();
    expect(element.querySelector('.total')?.textContent).toContain('$700');

    // 減回 1 再減至移除
    firstRowButtons[0].click();
    await fixture.whenStable();
    firstRowButtons[0].click();
    await fixture.whenStable();
    expect(element.querySelectorAll('.sheet-row').length).toBe(1);
  });

  it('should keep items in the order they were added', () => {
    cart.toggle({ label: '糖醋排骨', tag: '大', value: 300 });
    cart.toggle({ label: '薑絲大腸', tag: '小', value: 200 });
    expect(fixture.componentInstance.items().map((item) => item.label)).toEqual(
      ['糖醋排骨', '薑絲大腸']
    );
  });

  it('should undo clearing the list and move focus to undo button', async () => {
    cart.toggle({ label: '薑絲大腸', tag: '小', value: 200 });
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(element.textContent).toContain('已清空清單');

    const undo = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === '復原'
    )!;
    expect(document.activeElement).toBe(undo);

    undo.click();
    await fixture.whenStable();
    expect(element.querySelectorAll('.sheet-row').length).toBe(1);
  });

  it('should remove main product and recover focus to continue button when list becomes empty', async () => {
    cart.toggleMainProduct({ label: '招牌鵝肉' });
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('.remove')!.click();
    await fixture.whenStable();

    expect(cart.mainProduct()).toBeNull();
    expect(document.activeElement?.textContent?.trim()).toBe('繼續瀏覽菜單');
  });

  it('should toggle presenting mode for showing to staff', async () => {
    cart.toggle({ label: '薑絲大腸', tag: '小', value: 200 });
    await fixture.whenStable();

    const toggle = element.querySelector<HTMLButtonElement>(
      '.sheet-header .chip'
    )!;
    toggle.click();
    await fixture.whenStable();
    expect(element.querySelector('dialog')?.classList).toContain(
      'is-presenting'
    );
    expect(toggle.textContent?.trim()).toBe('結束放大');

    toggle.click();
    await fixture.whenStable();
    expect(element.querySelector('dialog')?.classList).not.toContain(
      'is-presenting'
    );
    expect(toggle.textContent?.trim()).toBe('放大給店員看');
  });

  it('should copy formatted list and announce status', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    cart.toggle({ label: '白飯1碗', tag: '', value: 10 });
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('.copy-button')!.click();
    await fixture.whenStable();

    expect(writeText).toHaveBeenCalledWith(cart.formatText());
    expect(
      element.querySelector('.copy-status')?.textContent?.trim()
    ).toContain('已複製清單');
  });

  it('should announce failure when clipboard write rejects', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });

    cart.toggle({ label: '白飯1碗', tag: '', value: 10 });
    await fixture.whenStable();

    const copyBtn = element.querySelector<HTMLButtonElement>('.copy-button')!;
    copyBtn.click();
    await fixture.whenStable();

    expect(copyBtn.hasAttribute('data-failed')).toBe(true);
    expect(
      element.querySelector('.copy-status')?.textContent?.trim()
    ).toContain('複製失敗');
  });

  it('should emit closed when dialog closes', async () => {
    const spy = vi.fn();
    fixture.componentInstance.closed.subscribe(spy);
    await fixture.whenStable();

    element.querySelector('dialog')!.close();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should close on outside primary pointer click fallback but ignore inside-to-outside drag', async () => {
    const spy = vi.fn();
    fixture.componentInstance.closed.subscribe(spy);
    await fixture.whenStable();

    const dialog = element.querySelector('dialog')!;
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      right: 400,
      top: 100,
      bottom: 400,
      width: 300,
      height: 300,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    });

    const pointerEvent = (type: string, clientX: number, clientY: number) => {
      const event = new Event(type) as PointerEvent;
      Object.defineProperties(event, {
        clientX: { value: clientX },
        clientY: { value: clientY },
        isPrimary: { value: true },
      });
      return event;
    };

    // 從內部拖曳到外部不應關閉
    dialog.dispatchEvent(pointerEvent('pointerdown', 200, 200));
    dialog.dispatchEvent(pointerEvent('pointerup', 10, 10));
    expect(spy).not.toHaveBeenCalled();

    // 在外部按下並放開則關閉
    dialog.dispatchEvent(pointerEvent('pointerdown', 10, 10));
    dialog.dispatchEvent(pointerEvent('pointerup', 10, 10));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
