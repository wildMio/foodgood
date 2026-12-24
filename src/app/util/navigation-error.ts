import { DOCUMENT, inject } from '@angular/core';
import { NavigationError, Router } from '@angular/router';

/**
 * 站內換頁失敗時改以整頁載入目標網址。
 * 重新部署後，仍開著的舊分頁會要求已不存在的 lazy chunk；整頁載入可取得新版並完成換頁。
 * 首次導覽就失敗時不處理：整頁載入只會得到相同結果而造成無限重新載入。
 */
export function reloadOnNavigationError({ url }: NavigationError): void {
  if (inject(Router).navigated) {
    inject(DOCUMENT).location.assign(url);
  }
}
