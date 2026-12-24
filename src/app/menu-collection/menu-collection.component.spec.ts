import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { vi } from 'vitest';

import { MenuCollectionComponent } from './menu-collection.component';

describe('MenuCollectionComponent', () => {
  let component: MenuCollectionComponent;
  let fixture: ComponentFixture<MenuCollectionComponent>;
  let fragment$: BehaviorSubject<string | null>;

  beforeEach(() => {
    fragment$ = new BehaviorSubject<string | null>(null);
    TestBed.configureTestingModule({
      imports: [MenuCollectionComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { fragment: fragment$ } },
      ],
    });
    fixture = TestBed.createComponent(MenuCollectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should mark only dishes not in the previous tier as new', () => {
    const [base, second] = component.tiers;
    expect(base.newCount).toBe(0);
    expect(
      second.items.filter((item) => item.isNew).map((item) => item.label)
    ).toEqual(['鵝香三拼', '佛跳牆', '牛蒡雞湯']);
  });

  it('should list dishes swapped out so the dish counts add up', () => {
    const [base, second] = component.tiers;
    expect(base.removedItems).toEqual([]);
    expect(second.removedItems).toEqual(['薑絲大腸', '酸菜肚片湯']);
    component.tiers.forEach((tier, index, all) => {
      if (index > 0) {
        expect(tier.items.length).toBe(
          all[index - 1].items.length + tier.newCount - tier.removedItems.length
        );
      }
    });

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#set-4200 .diff')?.textContent).toContain(
      '換掉 2 道（薑絲大腸、酸菜肚片湯）'
    );
  });

  it('should select the first tier by default and sync URL fragment on switch', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const location = TestBed.inject(Location);
    expect(compiled.querySelector('.card.is-selected')?.id).toBe('set-3000');

    compiled
      .querySelectorAll<HTMLButtonElement>('.tier-picker button')[2]
      .click();
    fixture.detectChanges();

    expect(compiled.querySelector('.card.is-selected')?.id).toBe('set-5000');
    expect(compiled.querySelector('.card.is-highlighted')?.id).toBe('set-5000');
    expect(location.path(true)).toBe('/menu-collection#set-5000');
  });

  it('should give each collection an anchor id for deep links', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#set-3000')).toBeTruthy();
  });

  it('should copy banquet set text with phone and deep link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const compiled = fixture.nativeElement as HTMLElement;
    compiled.querySelector<HTMLButtonElement>('.copy-button')!.click();
    await fixture.whenStable();

    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('$3,000 合菜（10 道菜）')
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('/menu-collection#set-3000')
    );
  });

  it('should initialize selected and highlighted tier from route fragment', () => {
    fragment$.next('set-5000');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.card.is-selected')?.id).toBe('set-5000');
    expect(compiled.querySelector('.card.is-highlighted')?.id).toBe('set-5000');
  });

  it('should show failure feedback when clipboard write rejects', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });

    const compiled = fixture.nativeElement as HTMLElement;
    const copyBtn = compiled.querySelector<HTMLButtonElement>('.copy-button')!;
    copyBtn.click();
    await fixture.whenStable();

    expect(copyBtn.hasAttribute('data-failed')).toBe(true);
    expect(
      compiled.querySelector('.copy-status')?.textContent?.trim()
    ).toContain('複製失敗');
  });
});
