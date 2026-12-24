import { DOCUMENT, Injector, runInInjectionContext } from '@angular/core';
import { NavigationError, Router } from '@angular/router';
import { vi } from 'vitest';

import { reloadOnNavigationError } from './navigation-error';

describe('reloadOnNavigationError', () => {
  const handle = (navigated: boolean) => {
    const assign = vi.fn();
    const injector = Injector.create({
      providers: [
        { provide: Router, useValue: { navigated } },
        { provide: DOCUMENT, useValue: { location: { assign } } },
      ],
    });
    runInInjectionContext(injector, () =>
      reloadOnNavigationError(
        new NavigationError(1, '/menu#dish-湯圓', new Error('chunk 404'))
      )
    );
    return assign;
  };

  it('should load the target page when an in-app navigation fails', () => {
    expect(handle(true)).toHaveBeenCalledExactlyOnceWith('/menu#dish-湯圓');
  });

  it('should not reload when the first navigation fails (avoids a loop)', () => {
    expect(handle(false)).not.toHaveBeenCalled();
  });
});
