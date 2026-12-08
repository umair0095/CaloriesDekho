import {
  DAILY_LOG_RETENTION_DAYS,
  getOldestRetainedDailyLogDate,
} from '../dailyLogRetention';
import { subtractCalendarDays, toLocalCalendarDate } from '../../utils/calendarDate';

describe('dailyLogRetention', () => {
  it('keeps 30 calendar days inclusive of today', () => {
    const today = toLocalCalendarDate();
    const oldest = getOldestRetainedDailyLogDate();
    expect(oldest).toBe(subtractCalendarDays(today, DAILY_LOG_RETENTION_DAYS - 1));
    expect(DAILY_LOG_RETENTION_DAYS).toBe(30);
  });
});
