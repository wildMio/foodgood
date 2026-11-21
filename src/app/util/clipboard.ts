import { DestroyRef, inject, signal } from '@angular/core';

export interface CopyFeedback<T = void> {
  readonly state: 'copied' | 'failed';
  readonly message: string;
  readonly target: T;
}

/** 複製文字到剪貼簿，失敗時回傳 false 而不拋出錯誤 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * 建立元件專屬的複製回饋狀態（自動於銷毀時清除計時器），
 * 並在連續回報相同訊息時補上不換行空白，避免 VoiceOver 略過 live region 更新。
 */
export function createCopyFeedback<T = void>(duration = 2000) {
  const destroyRef = inject(DestroyRef);
  const feedback = signal<CopyFeedback<T> | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastAnnouncement = '';

  const reset = () => {
    clearTimeout(timer);
    timer = undefined;
    feedback.set(null);
  };

  destroyRef.onDestroy(() => clearTimeout(timer));

  const copy = async (
    text: string,
    messages: { copied: string; failed?: string },
    target: T
  ): Promise<boolean> => {
    clearTimeout(timer);
    const ok = await copyToClipboard(text);
    const raw = ok ? messages.copied : (messages.failed ?? '複製失敗');
    const message = raw === lastAnnouncement ? `${raw}\u00A0` : raw;
    lastAnnouncement = message;
    feedback.set({ state: ok ? 'copied' : 'failed', message, target });
    timer = setTimeout(() => {
      feedback.set(null);
      timer = undefined;
    }, duration);
    return ok;
  };

  return {
    feedback: feedback.asReadonly(),
    copy,
    reset,
  };
}
