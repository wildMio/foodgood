import {
  DOCUMENT,
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { getStorageItem, setStorageItem } from '../util/storage';

export type Theme = 'system' | 'light' | 'dark';

export const THEME_OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: 'system', label: '跟隨系統' },
  { value: 'light', label: '淺色' },
  { value: 'dark', label: '深色' },
];

/** 字級以百分比表示，相對於使用者在瀏覽器／系統設定的預設字級 */
export const FONT_SCALE_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 100, label: '標準' },
  { value: 125, label: '大' },
  { value: 150, label: '特大' },
];

const THEME_KEY = 'theme';
const FONT_SCALE_KEY = 'fontScale';

function readTheme(): Theme {
  const stored = getStorageItem(THEME_KEY);
  return THEME_OPTIONS.find(({ value }) => value === stored)?.value ?? 'system';
}

function readFontScale(): number {
  const stored = Number(getStorageItem(FONT_SCALE_KEY));
  return FONT_SCALE_OPTIONS.find(({ value }) => value === stored)?.value ?? 100;
}

/**
 * 外觀（主題）與字級設定。
 * 首次繪製前由 index.html 內嵌腳本先套用（並移轉舊版設定），此處負責後續變更與保存。
 * 預先渲染時固定使用預設值，避免輸出因人而異的 HTML。
 */
@Injectable({ providedIn: 'root' })
export class DisplaySettingsService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly themes = THEME_OPTIONS;
  readonly fontScales = FONT_SCALE_OPTIONS;

  readonly theme = signal<Theme>(this.isBrowser ? readTheme() : 'system');
  readonly fontScale = signal(this.isBrowser ? readFontScale() : 100);

  private readonly prefersLight = signal(false);

  readonly isLight = computed(
    () =>
      this.theme() === 'light' ||
      (this.theme() === 'system' && this.prefersLight())
  );

  constructor() {
    if (!this.isBrowser) {
      return;
    }
    const root = this.document.documentElement;

    const media = matchMedia('(prefers-color-scheme: light)');
    this.prefersLight.set(media.matches);
    const onChange = (event: MediaQueryListEvent) =>
      this.prefersLight.set(event.matches);
    media.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', onChange)
    );

    effect(() => {
      root.classList.toggle('light-mode', this.isLight());
      // 瀏覽器 UI 色與頁面背景一致：直接讀 CSS token，顏色只定義在 _var.scss
      const background = getComputedStyle(root)
        .getPropertyValue('--main-bg')
        .trim();
      if (background) {
        this.document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute('content', background);
      }
    });

    effect(() => setStorageItem(THEME_KEY, this.theme()));

    effect(() => {
      const scale = this.fontScale();
      if (scale === 100) {
        root.style.removeProperty('font-size');
      } else {
        root.style.fontSize = `${scale}%`;
      }
      setStorageItem(FONT_SCALE_KEY, String(scale));
    });
  }
}
