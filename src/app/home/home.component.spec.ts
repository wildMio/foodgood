import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HomeComponent } from './home.component';
import { store } from '../data/store';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render address and phone link', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(store.address);
    expect(compiled.querySelector(`a[href="${store.phoneHref}"]`)).toBeTruthy();
  });

  it('should resolve every signature dish from menu data', () => {
    expect(component.signatures.length).toBe(store.signatures.length);
    expect(component.signatures[0].priceText).toMatch(/\$\d+/);
  });
});
