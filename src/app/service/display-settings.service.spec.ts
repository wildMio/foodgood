import { TestBed } from '@angular/core/testing';
import { DisplaySettingsService } from './display-settings.service';

describe('DisplaySettingsService', () => {
  const root = document.documentElement;

  beforeEach(() => {
    localStorage.clear();
    root.classList.remove('light-mode');
    root.style.removeProperty('font-size');
    TestBed.configureTestingModule({});
  });

  it('should toggle theme on html element and persist to localStorage', () => {
    const settings = TestBed.inject(DisplaySettingsService);

    settings.theme.set('light');
    TestBed.tick();
    expect(root.classList.contains('light-mode')).toBe(true);
    expect(localStorage.getItem('theme')).toBe('light');

    settings.theme.set('dark');
    TestBed.tick();
    expect(root.classList.contains('light-mode')).toBe(false);
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('should apply and persist font scale as a percentage of the user default', () => {
    const settings = TestBed.inject(DisplaySettingsService);

    settings.fontScale.set(150);
    TestBed.tick();
    expect(root.style.fontSize).toBe('150%');
    expect(localStorage.getItem('fontScale')).toBe('150');

    settings.fontScale.set(100);
    TestBed.tick();
    expect(root.style.fontSize).toBe('');
  });

  it('should restore saved settings and ignore invalid values', () => {
    localStorage.setItem('theme', 'light');
    localStorage.setItem('fontScale', '125');
    let settings = TestBed.inject(DisplaySettingsService);
    expect(settings.theme()).toBe('light');
    expect(settings.fontScale()).toBe(125);

    TestBed.resetTestingModule();
    localStorage.setItem('theme', 'neon');
    localStorage.setItem('fontScale', '112.5');
    settings = TestBed.inject(DisplaySettingsService);
    expect(settings.theme()).toBe('system');
    expect(settings.fontScale()).toBe(100);
  });
});
