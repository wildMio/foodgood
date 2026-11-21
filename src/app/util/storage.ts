/** 安全讀取 localStorage，在私密模式或停用儲存空間時回傳 null 而不拋出錯誤 */
export function getStorageItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 安全寫入 localStorage，失敗時靜默忽略而不中斷流程 */
export function setStorageItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 忽略儲存空間受限或配額不足
  }
}

/** 安全移除 localStorage 項目，失敗時靜默忽略 */
export function removeStorageItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // 忽略儲存空間受限
  }
}
