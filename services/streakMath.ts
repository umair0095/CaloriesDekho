import type { DailyLog } from '../types';
import { NutritionService } from './nutritionService';
import { DAILY_LOG_RETENTION_DAYS } from './dailyLogRetention';
import {
  getCalendarWeekDateRange,
  listCalendarDaysInRange,
  parseLocalCalendarDate,
  subtractCalendarDays,
  toLocalCalendarDate,
} from '../utils/calendarDate';

export type StreakSnapshot = {
  /** Consecutive calendar days with food/manual macros ending yesterday (today never counts). */
  currentStreak: number;
  /** Longest consecutive run in the last {@link DAILY_LOG_RETENTION_DAYS} days of history loaded. */
  longestStreak: number;
  loggedToday: boolean;
  /** Days with food/manual macros in the retention window. */
  totalLoggedDays: number;
  /** 0–100: share of elapsed days this week (Mon–Sun) with at least one meal logged. */
  loggingRatePercent: number;
  weekLoggedDays: number;
  weekElapsedDays: number;
  firstName: string;
  today: string;
};

export type WeekLoggingStats = {
  loggedDays: number;
  elapsedDays: number;
  ratePercent: number;
};

/** Dates (YYYY-MM-DD) where the user logged food or manual macros. */
export function getDatesWithFoodFromLogs(logs: DailyLog[]): Set<string> {
  const dates = new Set<string>();
  for (const log of logs) {
    if (NutritionService.isDayWithFoodOrManualMacros(log)) {
      dates.add(log.date);
    }
  }
  return dates;
}

function countLoggedDaysInRange(
  datesWithFood: Set<string>,
  startDate: string,
  endDate: string
): number {
  let count = 0;
  for (const d of datesWithFood) {
    if (d >= startDate && d <= endDate) count += 1;
  }
  return count;
}

/**
 * Logged days ÷ elapsed days in [startDate, endDate], capped at today (future week days excluded).
 */
export function computeWeekLoggingStats(
  datesWithFood: Set<string>,
  startDate: string,
  endDate: string,
  today: string = toLocalCalendarDate()
): WeekLoggingStats {
  const effectiveEnd = endDate < today ? endDate : today;
  if (startDate > effectiveEnd) {
    return { loggedDays: 0, elapsedDays: 0, ratePercent: 0 };
  }

  let elapsedDays = 0;
  let loggedDays = 0;
  let cursor = startDate;
  while (cursor <= effectiveEnd) {
    elapsedDays += 1;
    if (datesWithFood.has(cursor)) loggedDays += 1;
    cursor = subtractCalendarDays(cursor, -1);
  }

  const ratePercent =
    elapsedDays === 0
      ? 0
      : loggedDays === elapsedDays
        ? 100
        : Math.round((loggedDays / elapsedDays) * 100);

  return { loggedDays, elapsedDays, ratePercent };
}

export function computeLoggingRatePercent(
  datesWithFood: Set<string>,
  startDate: string,
  endDate: string,
  today: string = toLocalCalendarDate()
): number {
  return computeWeekLoggingStats(datesWithFood, startDate, endDate, today).ratePercent;
}

/**
 * Count consecutive logged days. Today counts as soon as it's logged; if today
 * isn't logged yet the streak still stands on the run ending yesterday (so it
 * doesn't reset until a full day is actually missed).
 */
export function computeCurrentLoggingStreak(
  datesWithFood: Set<string>,
  today: string
): number {
  let cursor = datesWithFood.has(today) ? today : subtractCalendarDays(today, 1);
  let streak = 0;
  while (datesWithFood.has(cursor)) {
    streak += 1;
    cursor = subtractCalendarDays(cursor, 1);
  }
  return streak;
}

export function computeLongestLoggingStreak(
  datesWithFood: Set<string>,
  allDays: string[]
): number {
  let best = 0;
  let current = 0;
  for (const d of allDays) {
    if (datesWithFood.has(d)) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

/**
 * Build all streak card fields from the same merged daily logs and food-day rules.
 */
export function buildStreakSnapshotFromLogs(
  logs: DailyLog[],
  retentionStartDate: string,
  retentionEndDate: string,
  firstName: string,
  today: string = toLocalCalendarDate()
): StreakSnapshot {
  const datesWithFood = getDatesWithFoodFromLogs(logs);
  const retentionDays = listCalendarDaysInRange(retentionStartDate, retentionEndDate);
  const week = getCalendarWeekDateRange(today);
  const weekStats = computeWeekLoggingStats(
    datesWithFood,
    week.startDate,
    week.endDate,
    today
  );

  return {
    currentStreak: computeCurrentLoggingStreak(datesWithFood, today),
    longestStreak: computeLongestLoggingStreak(datesWithFood, retentionDays),
    loggedToday: datesWithFood.has(today),
    totalLoggedDays: countLoggedDaysInRange(
      datesWithFood,
      retentionStartDate,
      retentionEndDate
    ),
    loggingRatePercent: weekStats.ratePercent,
    weekLoggedDays: weekStats.loggedDays,
    weekElapsedDays: weekStats.elapsedDays,
    firstName,
    today,
  };
}

export function getStreakShareSubtitle(snapshot: StreakSnapshot): string {
  const { currentStreak } = snapshot;
  if (currentStreak >= 100) return '100 days — legendary consistency';
  if (currentStreak >= 30) return '30-day milestone unlocked';
  if (currentStreak >= 7) return 'One week strong — keep it going!';
  if (currentStreak >= 1) return 'Keep it going!';
  if (snapshot.loggedToday) return 'Great start today';
  return 'Start your streak today';
}

/**
 * Center quote on the streak share card — compares the user's streak to others.
 * Uses approximate tiers from streak length (not live cohort data).
 */
export function getStreakSocialProof(snapshot: StreakSnapshot): string {
  const n = snapshot.currentStreak;
  if (n >= 100) return "You're in the top 1% of users for daily logging.";
  if (n >= 60) return "You're in the top 2% of users for daily logging.";
  if (n >= 30) return "You're in the top 5% of users for daily logging.";
  if (n >= 21) return "You're in the top 10% of users for daily logging.";
  if (n >= 14) return "You're in the top 15% of users for daily logging.";
  if (n >= 7) return "You're in the top 25% of users for daily logging.";
  if (n >= 3) return "You're in the top 35% of users for daily logging.";
  if (n >= 1) return "You're in the top 50% of users for daily logging.";
  if (snapshot.loggedToday) return "You're ahead of most people who skipped logging today.";
  return 'Log today to start climbing the daily logging ranks.';
}

export function getStreakModalHeadline(snapshot: StreakSnapshot): string {
  const { currentStreak } = snapshot;
  if (currentStreak >= 1) {
    return `Day ${currentStreak} — you're on fire`;
  }
  if (snapshot.loggedToday) return 'Great start today';
  return 'Log a meal to start your streak';
}

export function formatStreakCardDate(todayYmd: string): string {
  return parseLocalCalendarDate(todayYmd).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
