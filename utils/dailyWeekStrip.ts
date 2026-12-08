import { toLocalCalendarDate } from './calendarDate';

export const DAILY_WEEK_DAY_COUNT = 7;

export type WeekStripDay = {
  date: string;
  letter: string;
  isToday: boolean;
};

/** S M T W T F S for the rolling 7-day window ending today. */
export function buildWeekStripDays(): WeekStripDay[] {
  const days: WeekStripDay[] = [];
  const today = new Date();
  for (let i = DAILY_WEEK_DAY_COUNT - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push({
      date: toLocalCalendarDate(d),
      letter: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      isToday: i === 0,
    });
  }
  return days;
}
