/**
 * Local calendar YYYY-MM-DD for food logs and UI.
 * Using UTC (`toISOString().split('T')[0]`) shifts "today" vs the user's timezone and mismatches DailyTab.
 */
export function toLocalCalendarDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalCalendarDate(ymd: string): Date {
  const [y, mo, da] = ymd.split('-').map((n) => parseInt(n, 10));
  return new Date(y, mo - 1, da);
}

/** Local calendar date N days before the given date (default: today). */
export function subtractCalendarDays(ymd: string, days: number): string {
  const d = parseLocalCalendarDate(ymd);
  d.setDate(d.getDate() - days);
  return toLocalCalendarDate(d);
}

/** Calendar week (Monday–Sunday, local time) containing `refDate`. */
export function getCalendarWeekDateRange(refDate: string = toLocalCalendarDate()): {
  startDate: string;
  endDate: string;
} {
  const d = parseLocalCalendarDate(refDate);
  const daysFromMonday = (d.getDay() + 6) % 7;
  const start = new Date(d);
  start.setDate(d.getDate() - daysFromMonday);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { startDate: toLocalCalendarDate(start), endDate: toLocalCalendarDate(end) };
}

export function listCalendarDaysInRange(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    days.push(cursor);
    cursor = subtractCalendarDays(cursor, -1);
  }
  return days;
}

export function formatCalendarDateRangeLabel(startYmd: string, endYmd: string): string {
  const start = parseLocalCalendarDate(startYmd);
  const end = parseLocalCalendarDate(endYmd);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const startStr = start.toLocaleDateString('en-US', opts);
  const endStr = end.toLocaleDateString('en-US', {
    ...opts,
    year: start.getFullYear() !== end.getFullYear() ? 'numeric' : undefined,
  });
  if (startYmd === endYmd) return startStr;
  return `${startStr} – ${endStr}`;
}
