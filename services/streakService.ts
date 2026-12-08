import type { User } from '../types';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { getMonthlyStatsDateRange, loadProgressStatsForDateRange } from './progressStatsService';
import { buildStreakSnapshotFromLogs, getDatesWithFoodFromLogs, type StreakSnapshot } from './streakMath';
import { reconcileStreak } from './streakStore';

export type { StreakSnapshot } from './streakMath';
export {
  buildStreakSnapshotFromLogs,
  computeCurrentLoggingStreak,
  computeLoggingRatePercent,
  computeWeekLoggingStats,
  formatStreakCardDate,
  getDatesWithFoodFromLogs,
  getStreakModalHeadline,
  getStreakSocialProof,
  getStreakShareSubtitle,
} from './streakMath';

export async function loadStreakSnapshot(
  userId: string | null,
  user: Pick<User, 'name' | 'dailyCalories' | 'proteinTarget'>
): Promise<StreakSnapshot> {
  const today = toLocalCalendarDate();
  const { startDate, endDate } = getMonthlyStatsDateRange();
  const { logs } = await loadProgressStatsForDateRange(userId, startDate, endDate, user);
  const firstName = user.name?.split(' ')[0]?.trim() || 'there';

  const snapshot = buildStreakSnapshotFromLogs(logs, startDate, endDate, firstName, today);

  // The log-derived streak caps at the 30-day retention window; the persistent
  // store carries it beyond that so the streak is uncapped.
  const datesWithFood = getDatesWithFoodFromLogs(logs);
  const { current, longest } = await reconcileStreak(userId, datesWithFood, today);
  return { ...snapshot, currentStreak: current, longestStreak: longest };
}
