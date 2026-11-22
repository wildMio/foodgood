import type { BusinessPeriod, Weekday } from '../data/store';

const TIME_ZONE = 'Asia/Taipei';
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

/** schema.org dayOfWeek（索引同 Weekday） */
export const SCHEMA_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export interface OpenStatus {
  open: boolean;
  label: string;
  hint: string;
}

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

/** 台灣時間的星期與當日分鐘數（不受使用者裝置時區影響） */
function taipeiClock(now: Date): { weekday: Weekday; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return {
    weekday: WEEKDAY_NAMES.indexOf(part('weekday')) as Weekday,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

/** 依台灣時間判斷目前是否營業，並回傳下一個時間點的提示（含公休日） */
export function getOpenStatus(
  hours: readonly BusinessPeriod[],
  closedWeekdays: readonly Weekday[] = [],
  now = new Date()
): OpenStatus {
  const { weekday, minutes } = taipeiClock(now);
  const closedToday = closedWeekdays.includes(weekday);

  if (!closedToday) {
    const period = hours.find(
      ({ open, close }) =>
        minutes >= toMinutes(open) && minutes < toMinutes(close)
    );
    if (period) {
      return { open: true, label: '營業中', hint: `${period.close} 休息` };
    }
    const next = hours.find(({ open }) => minutes < toMinutes(open));
    if (next) {
      return { open: false, label: '休息中', hint: `${next.open} 開始營業` };
    }
  }

  // 今天已打烊或公休：找下一個營業日
  for (let offset = 1; offset <= 7; offset++) {
    const day = ((weekday + offset) % 7) as Weekday;
    if (!closedWeekdays.includes(day)) {
      const when = offset === 1 ? '明日' : `週${WEEKDAY_LABELS[day]}`;
      return {
        open: false,
        label: closedToday ? '本日公休' : '休息中',
        hint: `${when} ${hours[0].open} 開始營業`,
      };
    }
  }
  return { open: false, label: '暫停營業', hint: '請來電洽詢' };
}

/** 營業時間文字，例如「每日 11:00–14:00、16:30–20:00」或「11:00–14:00（每週二公休）」 */
export function formatSchedule(
  hours: readonly BusinessPeriod[],
  closedWeekdays: readonly Weekday[] = []
): string {
  const periods = hours.map(({ open, close }) => `${open}–${close}`).join('、');
  if (closedWeekdays.length === 0) {
    return `每日 ${periods}`;
  }
  const closed = [...closedWeekdays]
    .sort((a, b) => a - b)
    .map((day) => WEEKDAY_LABELS[day])
    .join('、');
  return `${periods}（每週${closed}公休）`;
}

/** 營業日（排除公休日），供結構化資料使用 */
export function openWeekdays(closedWeekdays: readonly Weekday[] = []) {
  return SCHEMA_WEEKDAYS.filter(
    (_, day) => !closedWeekdays.includes(day as Weekday)
  );
}
