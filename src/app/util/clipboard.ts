let lastAnnouncement = '';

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
 * 避免 VoiceOver 略過與前一次相同的 live region 訊息：
 * 連續回報相同內容時補上不換行空白（不會被唸出）。
 */
export function uniqueAnnouncement(message: string): string {
  const next = message === lastAnnouncement ? `${message}\u00A0` : message;
  lastAnnouncement = next;
  return next;
}
