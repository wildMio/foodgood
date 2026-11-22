/**
 * 依「減少動態效果」設定決定 JS 捲動行為。
 * CSS 的 prefers-reduced-motion 規則無法覆寫 scrollTo／scrollIntoView 傳入的 behavior，需在此判斷。
 */
export function preferredScrollBehavior(): ScrollBehavior {
  return typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';
}
