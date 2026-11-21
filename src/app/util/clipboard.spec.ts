import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, vi } from 'vitest';

import { copyToClipboard, createCopyFeedback } from './clipboard';

@Component({
  selector: 'app-copy-host',
  template: '',
})
class CopyHostComponent {
  readonly helper = createCopyFeedback<string>(2000);
}

describe('clipboard utilities', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should return false when text is empty or clipboard API is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    expect(await copyToClipboard('hello')).toBe(false);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    expect(await copyToClipboard('')).toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('should return false when clipboard write rejects', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    expect(await copyToClipboard('test')).toBe(false);
  });

  it('should alternate announcements on consecutive copies, auto-reset, and support manual reset', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    TestBed.configureTestingModule({ imports: [CopyHostComponent] });
    const fixture = TestBed.createComponent(CopyHostComponent);
    const { helper } = fixture.componentInstance;

    await helper.copy('A', { copied: '已複製' }, 'card-1');
    expect(helper.feedback()).toEqual({
      state: 'copied',
      message: '已複製',
      target: 'card-1',
    });

    // 連續重複複製時補上不換行空白，確保 VoiceOver 會再次唸出
    await helper.copy('A', { copied: '已複製' }, 'card-1');
    expect(helper.feedback()?.message).toBe('已複製\u00A0');

    // 超過 duration 自動清除
    vi.advanceTimersByTime(2000);
    expect(helper.feedback()).toBeNull();

    // 失敗時回報 failed，手動 reset 立即清除並取消計時器
    writeText.mockRejectedValueOnce(new Error('denied'));
    await helper.copy('B', { copied: '已複製' }, 'card-2');
    expect(helper.feedback()?.state).toBe('failed');
    expect(helper.feedback()?.message).toBe('複製失敗');

    helper.reset();
    expect(helper.feedback()).toBeNull();
  });
});
