import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { keepScreenAwake } from './wake-lock';

describe('keepScreenAwake', () => {
  let request: ReturnType<typeof vi.fn>;
  let release: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    release = vi.fn().mockResolvedValue(undefined);
    request = vi.fn().mockImplementation(async () => ({
      release,
      addEventListener: vi.fn(),
    }));
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });
  });

  afterEach(() => {
    delete (navigator as { wakeLock?: unknown }).wakeLock;
  });

  it('should hold a screen wake lock only while active', async () => {
    const active = signal(false);
    TestBed.runInInjectionContext(() => keepScreenAwake(active));
    TestBed.tick();
    expect(request).not.toHaveBeenCalled();

    active.set(true);
    TestBed.tick();
    await Promise.resolve();
    expect(request).toHaveBeenCalledWith('screen');

    active.set(false);
    TestBed.tick();
    expect(release).toHaveBeenCalled();
  });

  it('should release the lock when the owner is destroyed', async () => {
    const active = signal(true);
    TestBed.runInInjectionContext(() => keepScreenAwake(active));
    TestBed.tick();
    await Promise.resolve();
    TestBed.resetTestingModule();
    expect(release).toHaveBeenCalled();
  });

  it('should do nothing when the API is unsupported', () => {
    delete (navigator as { wakeLock?: unknown }).wakeLock;
    const active = signal(true);
    expect(() =>
      TestBed.runInInjectionContext(() => keepScreenAwake(active))
    ).not.toThrow();
  });
});
