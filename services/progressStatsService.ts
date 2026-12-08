import type { DailyLog, FoodEntry, User } from '../types';
import { DailyLogService } from './dailyLogService';
import { DailyLogRemoteSync } from './dailyLogRemoteSync';
import { WeightLogRemoteSync, type RemoteWeightDay } from './weightLogRemoteSync';
import { NutritionService } from './nutritionService';
import { sortFoodEntriesForDay } from '../utils/foodEntrySort';
import {
  formatCalendarDateRangeLabel,
  parseLocalCalendarDate,
  subtractCalendarDays,
  toLocalCalendarDate,
} from '../utils/calendarDate';
import {
  DAILY_LOG_RETENTION_DAYS,
  getOldestRetainedDailyLogDate,
} from './dailyLogRetention';

/** Same window as local + Supabase retention (see dailyLogRetention.ts). */
export const MONTHLY_STATS_DAYS = DAILY_LOG_RETENTION_DAYS;

export type MonthlyStats = {
  periodLabel: string;
  startDate: string;
  endDate: string;
  daysInPeriod: number;
  loggedDays: number;
  loggingRatePercent: number;
  totalFoodEntries: number;
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  highestDay: { date: string; calories: number } | null;
  lowestDay: { date: string; calories: number } | null;
  daysAtOrBelowCalories: number;
  daysAtOrAboveProtein: number;
  longestLoggingStreak: number;
  weightStart: number | null;
  weightEnd: number | null;
  weightChange: number | null;
  topFoods: { name: string; count: number }[];
  weeklyAverages: { label: string; avgCalories: number; loggedDays: number }[];
  hasData: boolean;
};

export type MonthlyStatsLoadResult = {
  logs: DailyLog[];
  stats: MonthlyStats;
  usedRemoteHistory: boolean;
};

function mergeWeightNoteField(
  lLog: DailyLog | undefined,
  remoteNote: string | undefined
): string | undefined {
  const local = lLog?.weightNote;
  if (local !== undefined) {
    const t = local.trim();
    return t.length > 0 ? t : undefined;
  }
  const rt = remoteNote?.trim();
  return rt && rt.length > 0 ? rt : undefined;
}

function mergeLogsForStatsRange(
  local: DailyLog[],
  remote: DailyLog[],
  remoteWeights: Map<string, RemoteWeightDay>,
  startDate: string,
  endDate: string
): DailyLog[] {
  const remoteByDate = new Map<string, DailyLog>();
  for (const r of remote) {
    remoteByDate.set(r.date, r);
  }

  const dates = new Set<string>();
  for (const l of local) {
    if (l.date >= startDate && l.date <= endDate) dates.add(l.date);
  }
  for (const r of remote) dates.add(r.date);
  for (const date of remoteWeights.keys()) {
    if (date >= startDate && date <= endDate) dates.add(date);
  }

  const result: DailyLog[] = [];

  for (const date of Array.from(dates).sort((a, b) => a.localeCompare(b))) {
    const rLog = remoteByDate.get(date);
    const lLog = local.find((l) => l.date === date);
    const remoteWeightDay = remoteWeights.get(date);
    const remoteWeight =
      typeof remoteWeightDay?.weightKg === 'number' ? remoteWeightDay.weightKg : undefined;
    const entriesMap = new Map<string, FoodEntry>();

    for (const e of rLog?.entries ?? []) {
      entriesMap.set(e.id, e);
    }
    for (const e of lLog?.entries ?? []) {
      entriesMap.set(e.id, e);
    }

    const entries = sortFoodEntriesForDay(Array.from(entriesMap.values()));
    const hasDayPayload =
      entries.length > 0 ||
      (lLog?.manualNutrition != null &&
        (lLog.manualNutrition.calories > 0 ||
          lLog.manualNutrition.protein > 0 ||
          lLog.manualNutrition.carbs > 0 ||
          lLog.manualNutrition.fat > 0)) ||
      typeof lLog?.weight === 'number' ||
      typeof remoteWeight === 'number';

    if (!hasDayPayload) continue;

    result.push({
      date,
      entries,
      manualNutrition: lLog?.manualNutrition,
      weight: typeof lLog?.weight === 'number' ? lLog.weight : remoteWeight,
      weightNote: mergeWeightNoteField(lLog, remoteWeightDay?.note),
      waterIntake: lLog?.waterIntake,
      notes: lLog?.notes,
      exercise: lLog?.exercise,
    });
  }

  return result;
}

export function getMonthlyStatsDateRange(days = MONTHLY_STATS_DAYS): {
  startDate: string;
  endDate: string;
} {
  const endDate = toLocalCalendarDate();
  const startDate =
    days === DAILY_LOG_RETENTION_DAYS
      ? getOldestRetainedDailyLogDate()
      : subtractCalendarDays(endDate, days - 1);
  return { startDate, endDate };
}

export async function loadProgressStatsForDateRange(
  userId: string | null,
  startDate: string,
  endDate: string,
  user?: Pick<User, 'dailyCalories' | 'proteinTarget'>
): Promise<MonthlyStatsLoadResult> {
  const local = await DailyLogService.getDailyLogsInRange(startDate, endDate);

  let logs: DailyLog[];
  let usedRemoteHistory = false;

  if (userId) {
    const [remote, remoteWeights] = await Promise.all([
      DailyLogRemoteSync.fetchDailyLogsInRange(userId, startDate, endDate),
      WeightLogRemoteSync.fetchRemoteWeightsInRange(userId, startDate, endDate),
    ]);
    logs = mergeLogsForStatsRange(local, remote, remoteWeights, startDate, endDate);
    usedRemoteHistory = remote.length > 0 || remoteWeights.size > 0;
  } else {
    logs = local;
  }

  const stats = computeMonthlyStats(logs, startDate, endDate, user);
  return { logs, stats, usedRemoteHistory };
}

export async function loadMonthlyProgressData(
  userId: string | null,
  user?: Pick<User, 'dailyCalories' | 'proteinTarget'>,
  days = MONTHLY_STATS_DAYS
): Promise<MonthlyStatsLoadResult> {
  const { startDate, endDate } = getMonthlyStatsDateRange(days);
  return loadProgressStatsForDateRange(userId, startDate, endDate, user);
}

function listCalendarDaysInRange(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    days.push(cursor);
    const next = parseLocalCalendarDate(cursor);
    next.setDate(next.getDate() + 1);
    cursor = toLocalCalendarDate(next);
  }
  return days;
}

export function computeLongestStreak(datesWithFood: Set<string>, allDays: string[]): number {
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

export function computeMonthlyStats(
  logs: DailyLog[],
  startDate: string,
  endDate: string,
  user?: Pick<User, 'dailyCalories' | 'proteinTarget'>
): MonthlyStats {
  const logByDate = new Map(logs.map((l) => [l.date, l]));
  const allDays = listCalendarDaysInRange(startDate, endDate);
  const daysInPeriod = allDays.length;

  const tracked = allDays
    .map((date) => {
      const log = logByDate.get(date);
      if (!log || !NutritionService.isDayWithFoodOrManualMacros(log)) return null;
      return { date, nutrition: NutritionService.getDayTotalNutrition(log), log };
    })
    .filter((d): d is NonNullable<typeof d> => d != null);

  const loggedDays = tracked.length;
  const calGoal = user?.dailyCalories ?? 0;
  const protGoal = user?.proteinTarget ?? 0;

  const avg = (key: 'calories' | 'protein' | 'carbs' | 'fat', round = true) => {
    if (loggedDays === 0) return 0;
    const sum = tracked.reduce((acc, d) => acc + d.nutrition[key], 0);
    const v = sum / loggedDays;
    if (key === 'protein' || key === 'carbs' || key === 'fat') {
      return Math.round(v * 10) / 10;
    }
    return round ? Math.round(v) : v;
  };

  const highestDay =
    loggedDays > 0
      ? tracked.reduce((max, cur) =>
          cur.nutrition.calories > max.nutrition.calories ? cur : max
        )
      : null;
  const lowestDay =
    loggedDays > 0
      ? tracked.reduce((min, cur) =>
          cur.nutrition.calories < min.nutrition.calories ? cur : min
        )
      : null;

  const daysAtOrBelowCalories =
    calGoal > 0
      ? tracked.filter((d) => d.nutrition.calories <= calGoal).length
      : 0;
  const daysAtOrAboveProtein =
    protGoal > 0
      ? tracked.filter((d) => d.nutrition.protein >= protGoal).length
      : 0;

  const foodCounts = new Map<string, number>();
  let totalFoodEntries = 0;
  for (const log of logs) {
    for (const e of log.entries) {
      totalFoodEntries += 1;
      const name = e.food.name.trim() || 'Unknown';
      foodCounts.set(name, (foodCounts.get(name) ?? 0) + 1);
    }
  }
  const topFoods = Array.from(foodCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const weights = logs
    .filter((l) => typeof l.weight === 'number' && Number.isFinite(l.weight))
    .sort((a, b) => a.date.localeCompare(b.date));
  const weightStart = weights.length ? (weights[0].weight as number) : null;
  const weightEnd = weights.length ? (weights[weights.length - 1].weight as number) : null;
  const weightChange =
    weightStart != null && weightEnd != null ? Math.round((weightEnd - weightStart) * 10) / 10 : null;

  const datesWithFood = new Set(tracked.map((d) => d.date));
  const longestLoggingStreak = computeLongestStreak(datesWithFood, allDays);

  const weeklyAverages: MonthlyStats['weeklyAverages'] = [];
  for (let i = 0; i < allDays.length; i += 7) {
    const chunk = allDays.slice(i, i + 7);
    const weekTracked = chunk
      .map((date) => tracked.find((t) => t.date === date))
      .filter((d): d is (typeof tracked)[number] => d != null);
    const label = formatCalendarDateRangeLabel(chunk[0], chunk[chunk.length - 1]);
    weeklyAverages.push({
      label,
      loggedDays: weekTracked.length,
      avgCalories:
        weekTracked.length > 0
          ? Math.round(
              weekTracked.reduce((acc, d) => acc + d.nutrition.calories, 0) / weekTracked.length
            )
          : 0,
    });
  }

  return {
    periodLabel: formatCalendarDateRangeLabel(startDate, endDate),
    startDate,
    endDate,
    daysInPeriod,
    loggedDays,
    loggingRatePercent:
      daysInPeriod > 0 ? Math.round((loggedDays / daysInPeriod) * 100) : 0,
    totalFoodEntries,
    avgCalories: avg('calories'),
    avgProtein: avg('protein'),
    avgCarbs: avg('carbs'),
    avgFat: avg('fat'),
    highestDay: highestDay
      ? { date: highestDay.date, calories: Math.round(highestDay.nutrition.calories) }
      : null,
    lowestDay: lowestDay
      ? { date: lowestDay.date, calories: Math.round(lowestDay.nutrition.calories) }
      : null,
    daysAtOrBelowCalories,
    daysAtOrAboveProtein,
    longestLoggingStreak,
    weightStart,
    weightEnd,
    weightChange,
    topFoods,
    weeklyAverages,
    hasData: loggedDays > 0,
  };
}
