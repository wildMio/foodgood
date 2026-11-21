import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { store } from '../assets/data/store';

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

  it('should toggle theme on html element and persist to localStorage', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    await fixture.whenStable();

    app.theme.set('light');
    TestBed.tick();
    expect(document.documentElement.classList.contains('light-mode')).toBe(
      true
    );
    expect(localStorage.getItem('theme')).toBe('light');

    app.theme.set('dark');
    TestBed.tick();
    expect(document.documentElement.classList.contains('light-mode')).toBe(
      false
    );
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('should migrate legacy lightMode and fontSize settings', async () => {
    localStorage.setItem('lightMode', 'true');
    localStorage.setItem('fontSize', '24');

    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    await fixture.whenStable();

    expect(app.theme()).toBe('light');
    expect(app.fontScale()).toBe(150);
    expect(document.documentElement.classList.contains('light-mode')).toBe(
      true
    );
    expect(document.documentElement.style.fontSize).toBe('150%');
    expect(localStorage.getItem('theme')).toBe('light');
    expect(localStorage.getItem('fontScale')).toBe('150');
    expect(localStorage.getItem('lightMode')).toBeNull();
    expect(localStorage.getItem('fontSize')).toBeNull();
  });
});
