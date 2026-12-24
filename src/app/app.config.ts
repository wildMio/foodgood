import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import {
  TitleStrategy,
  provideRouter,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';

import { routes } from './app.routes';
import { CustomTitleStrategyService } from './service/custom-title-strategy.service';
import { reloadOnNavigationError } from './util/navigation-error';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    // 換頁回到頂端、返回時還原捲動位置、帶 #錨點 時捲到對應區塊
    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
      withNavigationErrorHandler(reloadOnNavigationError)
    ),
    { provide: TitleStrategy, useClass: CustomTitleStrategyService },
    provideClientHydration(withEventReplay()),
  ],
};
