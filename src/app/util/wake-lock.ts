import { DOCUMENT, DestroyRef, Signal, effect, inject } from '@angular/core';

/**
 * 依 active 保持螢幕常亮（Screen Wake Lock API），例如拿手機給店員看清單時。
 * 不支援的瀏覽器無作用；頁面切到背景時系統會自動釋放，回到前景時重新取得。
 * 需在注入環境呼叫，元件銷毀時自動釋放。
 */
export function keepScreenAwake(active: Signal<boolean>) {
  const document = inject(DOCUMENT);
  const destroyRef = inject(DestroyRef);
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
    return;
  }

  let wanted = false;
  let pending = false;
  let sentinel: WakeLockSentinel | null = null;

  const release = () => {
    const current = sentinel;
    sentinel = null;
    current?.release().catch(() => undefined);
  };

  const acquire = async () => {
    if (
      !wanted ||
      sentinel ||
      pending ||
      document.visibilityState !== 'visible'
    ) {
      return;
    }
    pending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => {
        if (sentinel === lock) {
          sentinel = null;
        }
      });
      sentinel = lock;
      // 取得期間已關閉展示模式
      if (!wanted) {
        release();
      }
    } catch {
      // 省電模式或權限政策拒絕時略過，不影響使用
    } finally {
      pending = false;
    }
  };

  const onVisibilityChange = () => void acquire();
  document.addEventListener('visibilitychange', onVisibilityChange);

  effect(() => {
    wanted = active();
    if (wanted) {
      void acquire();
    } else {
      release();
    }
  });

  destroyRef.onDestroy(() => {
    wanted = false;
    release();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });
}
