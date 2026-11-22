import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { ShoppingCartService } from './service/shopping-cart.service';
import { store } from './data/store';

describe('AppComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('light-mode');
    document.documentElement.style.removeProperty('font-size');
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    });
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render store name in header', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(
      compiled.querySelector('.app-header .brand-name')?.textContent
    ).toContain(store.name);
  });

  it('should render primary navigation with 4 destinations', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('.bottom-nav .nav-link').length).toBe(4);
  });

  it('should expose the cart count to screen readers on the menu link', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const cart = TestBed.inject(ShoppingCartService);
    cart.toggle({ label: '白飯１碗', tag: '', value: 10 });
    await fixture.whenStable();

    const menuLink = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll(
        '.bottom-nav .nav-link'
      ),
    ].find((link) => link.textContent?.includes('菜單'))!;
    expect(
      menuLink.querySelector('.nav-badge')?.getAttribute('aria-hidden')
    ).toBe('true');
    expect(menuLink.querySelector('.visually-hidden')?.textContent).toContain(
      '已選 1 項'
    );
  });

  it('should move focus to main content from the skip link', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    document.body.appendChild(compiled);

    compiled.querySelector<HTMLAnchorElement>('.skip-link')!.click();
    expect(document.activeElement?.id).toBe('main');
    compiled.remove();
  });
});
