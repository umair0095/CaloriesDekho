import { subtractCalendarDays, toLocalCalendarDate } from '../utils/calendarDate';

/**
 * Number of calendar days of daily logs kept on device and in Supabase (inclusive of today).
 * Aligns with the monthly stats window on the Progress tab.
 */
export const DAILY_LOG_RETENTION_DAYS = 30;

/** @deprecated Prefer {@link DAILY_LOG_RETENTION_DAYS}. */
export const DAILY_LOG_RETENTION_BACK_DAYS = DAILY_LOG_RETENTION_DAYS;

/** Oldest calendar date (YYYY-MM-DD) still within the retention window. */
export function getOldestRetainedDailyLogDate(): string {
  const today = toLocalCalendarDate();
  return subtractCalendarDays(today, DAILY_LOG_RETENTION_DAYS - 1);
}
