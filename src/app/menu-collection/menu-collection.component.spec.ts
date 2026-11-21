import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { MenuCollectionComponent } from './menu-collection.component';

describe('MenuCollectionComponent', () => {
  let component: MenuCollectionComponent;
  let fixture: ComponentFixture<MenuCollectionComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MenuCollectionComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(MenuCollectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should mark only dishes not in the previous tier as new', () => {
    const [base, second] = component.classifies;
    expect(base.newCount).toBe(0);
    expect(
      second.items.filter((item) => item.isNew).map((item) => item.label)
    ).toEqual(['鵝香三拼', '佛跳牆', '牛蒡雞湯']);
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
});
