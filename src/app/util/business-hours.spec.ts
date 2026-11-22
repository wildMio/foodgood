import { formatSchedule, getOpenStatus, openWeekdays } from './business-hours';

describe('business hours', () => {
  const hours = [
    { open: '11:00', close: '14:00' },
    { open: '16:30', close: '20:00' },
  ];
  // 2026-10-09 為週五；台灣時間 = UTC+8
  const friday = (time: string) => new Date(`2026-10-09T${time}:00+08:00`);

  describe('getOpenStatus', () => {
    it('should be open during business hours', () => {
      expect(getOpenStatus(hours, [], friday('12:00'))).toEqual({
        open: true,
        label: '營業中',
        hint: '14:00 休息',
      });
    });

    it('should show next opening time during break', () => {
      expect(getOpenStatus(hours, [], friday('15:00')).hint).toBe(
        '16:30 開始營業'
      );
    });

    it('should show tomorrow opening time after closing', () => {
      const status = getOpenStatus(hours, [], friday('21:00'));
      expect(status.open).toBe(false);
      expect(status.hint).toBe('明日 11:00 開始營業');
    });

    it('should use Taipei time regardless of the device time zone', () => {
      // UTC 04:00 = 台灣 12:00
      expect(
        getOpenStatus(hours, [], new Date('2026-10-09T04:00:00Z')).open
      ).toBe(true);
    });

    it('should report a weekly closed day even during usual hours', () => {
      expect(getOpenStatus(hours, [5], friday('12:00'))).toEqual({
        open: false,
        label: '本日公休',
        hint: '明日 11:00 開始營業',
      });
    });

    it('should skip closed days when pointing to the next opening', () => {
      // 週五打烊後，週六、週日公休 → 下週一
      expect(getOpenStatus(hours, [6, 0], friday('21:00')).hint).toBe(
        '週一 11:00 開始營業'
      );
    });
  });

  describe('formatSchedule', () => {
    it('should describe daily hours', () => {
      expect(formatSchedule(hours)).toBe('每日 11:00–14:00、16:30–20:00');
    });

    it('should mention weekly closed days in order', () => {
      expect(formatSchedule(hours, [3, 1])).toBe(
        '11:00–14:00、16:30–20:00（每週一、三公休）'
      );
    });
  });

  it('should exclude closed days from schema.org opening days', () => {
    expect(openWeekdays([2])).toEqual([
      'Sunday',
      'Monday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
  });
});
