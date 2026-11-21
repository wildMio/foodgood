import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IconComponent } from './icon.component';

describe('IconComponent', () => {
  let component: IconComponent;
  let fixture: ComponentFixture<IconComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [IconComponent],
    });
    fixture = TestBed.createComponent(IconComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('svgIcon', 'goose');
    fixture.detectChanges();
  });

  it('should create and point to sprite symbol', () => {
    expect(component).toBeTruthy();
    const use = fixture.nativeElement.querySelector('use') as SVGUseElement;
    expect(use.getAttribute('href')).toBe('/assets/icon/sprite.svg#goose');
  });
});
