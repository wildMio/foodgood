import {
  DestroyRef,
  ElementRef,
  Signal,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';

/** 不支援 scrollend 的瀏覽器，程式觸發捲動後最長暫停偵測的時間 */
const LOCK_FALLBACK_MS = 1000;

/** 偵測區頂端與 sticky 導覽列底緣的間距 */
const TOP_GAP = 12;

/** 矮視窗或特大字級時，偵測區至少保留的高度，避免縮減為 0 而失效 */
const MIN_DETECTION_HEIGHT = 60;

/** 偵測區佔視窗高度的上限比例（只看畫面上方，捲動時標示才會即時切換） */
const DETECTION_RATIO = 0.3;

export interface ScrollSpyOptions {
  /** 依版面順序排列的區塊 id（需與區塊元素的 id 相同） */
  ids: readonly string[];
  /** 要偵測的區塊元素 */
  sections: Signal<readonly ElementRef<HTMLElement>[]>;
  /** sticky 導覽列：其底緣以上視為被遮住 */
  stickyNav: Signal<ElementRef<HTMLElement>>;
  /** 頁尾標記：可見時直接標示最後一個區塊（最後一區高度可能不足以捲到頂端） */
  end: Signal<ElementRef<HTMLElement>>;
  /** 目前區塊改變時呼叫（只在瀏覽器、值實際改變時） */
  onChange?: (id: string) => void;
}

/**
 * 捲動監聽（scroll spy）：依捲動位置回報目前所在區塊。
 * 需在注入環境（元件建構式或欄位初始化）呼叫；只在瀏覽器執行，並於元件銷毀時自動清除。
 */
export function createScrollSpy(options: ScrollSpyOptions) {
  const { ids } = options;
  const active = signal(ids[0]);
  let lockUntil = 0;

  const setActive = (id: string) => {
    if (active() !== id) {
      active.set(id);
      options.onChange?.(id);
    }
  };

  afterNextRender(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const visibleIds = new Set<string>();
    let atEnd = false;
    let topMargin = 0;
    let sectionObserver: IntersectionObserver | undefined;

    const sync = () => {
      if (Date.now() < lockUntil) {
        return;
      }
      if (atEnd) {
        setActive(ids[ids.length - 1]);
        return;
      }
      const firstVisible = ids.find((id) => visibleIds.has(id));
      if (firstVisible) {
        setActive(firstVisible);
        return;
      }
      // 沒有區塊落在偵測區：若第一區仍在偵測區下方（頁首內容尚在畫面上），代表已回到頂端。
      // 瞬間跳回頂端（例如 iOS 點狀態列）不會經過中間區塊，需在此補上
      const first = options.sections()[0]?.nativeElement;
      if (first && first.getBoundingClientRect().top >= topMargin) {
        setActive(ids[0]);
      }
    };

    const observeSections = () => {
      sectionObserver?.disconnect();
      visibleIds.clear();

      // 以 sticky 狀態的實際位置（頂部列 + 分類列）計算偏移
      const nav = options.stickyNav().nativeElement;
      const stickyTop = parseFloat(getComputedStyle(nav).top) || 0;
      topMargin = Math.ceil(stickyTop + nav.offsetHeight) + TOP_GAP;
      const bottomMargin = Math.max(
        0,
        Math.min(
          Math.round(window.innerHeight * (1 - DETECTION_RATIO)),
          window.innerHeight - topMargin - MIN_DETECTION_HEIGHT
        )
      );

      sectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              visibleIds.add(entry.target.id);
            } else {
              visibleIds.delete(entry.target.id);
            }
          }
          sync();
        },
        { rootMargin: `-${topMargin}px 0px -${bottomMargin}px 0px` }
      );
      for (const { nativeElement } of options.sections()) {
        sectionObserver.observe(nativeElement);
      }
    };

    // 視窗或分類列尺寸變動（含切換字級）時重新計算偏移；以 rAF 合併同一畫格內的多次觸發
    let frame = 0;
    const scheduleObserve = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          observeSections();
        });
      }
    };

    observeSections();

    const endObserver = new IntersectionObserver(
      ([entry]) => {
        atEnd = entry.isIntersecting;
        sync();
      },
      { threshold: 1 }
    );
    endObserver.observe(options.end().nativeElement);

    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(scheduleObserve);
    resizeObserver?.observe(options.stickyNav().nativeElement);

    // 使用者主動捲動或平滑捲動結束時，立即解除鎖定並同步目前位置
    const unlock = () => {
      if (lockUntil) {
        lockUntil = 0;
        sync();
      }
    };
    const listeners: [string, () => void][] = [
      ['resize', scheduleObserve],
      ['scrollend', unlock],
      ['wheel', unlock],
      ['touchstart', unlock],
      ['keydown', unlock],
    ];
    for (const [type, listener] of listeners) {
      window.addEventListener(type, listener, { passive: true });
    }

    cleanup = () => {
      cancelAnimationFrame(frame);
      sectionObserver?.disconnect();
      endObserver.disconnect();
      resizeObserver?.disconnect();
      for (const [type, listener] of listeners) {
        window.removeEventListener(type, listener);
      }
    };
  });

  let cleanup: (() => void) | undefined;
  inject(DestroyRef).onDestroy(() => cleanup?.());

  return {
    active: active.asReadonly(),
    /**
     * 程式觸發的捲動（例如點擊分類）：立即標示目標，並在捲動結束前暫停偵測，
     * 避免途經的區塊造成標示跳動
     */
    jumpTo(id: string, scroll: () => void) {
      setActive(id);
      lockUntil = Date.now() + LOCK_FALLBACK_MS;
      scroll();
    },
  };
}
