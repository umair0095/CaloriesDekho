/**
 * Deterministic, per-user insights — computed by fixed formulas on the user's
 * own logs. No AI, no network, no cost. The same data always yields the same
 * result, so every number here is exactly as accurate as the underlying logs.
 *
 * Each insight is a plain fact (measured maintenance, a plateau, a protein gap)
 * with the value it's grounded in, so the UI can render it directly — and an AI
 * phrasing layer could later reword it without ever inventing a number.
 */
import type { User, DailyLog } from '../types';
import { DailyLogService } from './dailyLogService';
import { NutritionService } from './nutritionService';
import {
  toLocalCalendarDate,
  subtractCalendarDays,
  parseLocalCalendarDate,
} from '../utils/calendarDate';

/** Approx. energy in 1 kg of body weight (kcal). */
const KCAL_PER_KG = 7700;
/** How many days back we analyse. */
const WINDOW_DAYS = 28;

export type InsightTone = 'positive' | 'neutral' | 'attention';

export interface Insight {
  id: string;
  title: string;
  body: string;
  /** The exact computed value this insight is grounded in (for display / audit). */
  metric: string;
  tone: InsightTone;
}

type LoggedDay = { date: string; calories: number; protein: number };

function round(n: number, dp = 0): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

function isWeekend(date: string): boolean {
  const d = parseLocalCalendarDate(date).getDay(); // 0 = Sun, 6 = Sat
  return d === 0 || d === 6;
}

/** Collapse a window of logs into the days that actually have food/manual macros. */
function collectLoggedDays(logs: DailyLog[]): LoggedDay[] {
  return logs
    .filter((l) => NutritionService.isDayWithFoodOrManualMacros(l))
    .map((l) => {
      const n = NutritionService.getDayTotalNutrition(l);
      return { date: l.date, calories: n.calories, protein: n.protein };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** ── Measured maintenance (TDEE) from real intake vs. real weight change ── */
function measuredMaintenance(
  user: User,
  loggedDays: LoggedDay[],
  weights: { date: string; weight: number }[],
): Insight | null {
  if (loggedDays.length < 10) return null;
  const inWindow = weights
    .filter((w) => w.weight > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (inWindow.length < 2) return null;

  const first = inWindow[0];
  const last = inWindow[inWindow.length - 1];
  const spanDays =
    (parseLocalCalendarDate(last.date).getTime() - parseLocalCalendarDate(first.date).getTime()) /
    86_400_000;
  if (spanDays < 14) return null; // need a meaningful span for signal > noise

  const avgCalories = mean(loggedDays.map((d) => d.calories));
  const deltaKg = last.weight - first.weight;
  const maintenance = Math.round(avgCalories + (deltaKg * KCAL_PER_KG) / spanDays);
  if (!Number.isFinite(maintenance) || maintenance < 800 || maintenance > 6000) return null;

  // Compare with the formula estimate (Mifflin–St Jeor) stored on the profile.
  const estimate = Math.round(user.tdee || 0);
  let compare = '';
  if (estimate > 0 && Math.abs(maintenance - estimate) >= 100) {
    const dir = maintenance > estimate ? 'more' : 'less';
    compare =
      ` That's about ${Math.abs(maintenance - estimate).toLocaleString()} kcal ${dir} than the ` +
      `${estimate.toLocaleString()} we estimated — you can trust the real number.`;
  }

  return {
    id: 'measured-tdee',
    title: 'Your real maintenance',
    body:
      `Based on what you actually ate and how your weight moved, your body burns about ` +
      `${maintenance.toLocaleString()} kcal on a typical day.${compare}`,
    metric: `${maintenance.toLocaleString()} kcal/day`,
    tone: 'neutral',
  };
}

/** ── Protein gap vs. target ── */
function proteinGap(user: User, loggedDays: LoggedDay[]): Insight | null {
  if (loggedDays.length < 4) return null;
  const avgProtein = mean(loggedDays.map((d) => d.protein));
  const target =
    user.macros?.protein && user.macros.protein > 0
      ? user.macros.protein
      : user.weight > 0
        ? Math.round(1.6 * user.weight)
        : 0;
  if (target <= 0) return null;
  if (avgProtein >= target * 0.85) return null; // close enough — no nag

  const gap = Math.round(target - avgProtein);
  return {
    id: 'protein-gap',
    title: 'Room for more protein',
    body:
      `You're averaging ${round(avgProtein)}g of protein a day — about ${gap}g under your ` +
      `${Math.round(target)}g target. An egg, a cup of daal, or some dahi closes the gap.`,
    metric: `${round(avgProtein)}g of ${Math.round(target)}g`,
    tone: 'attention',
  };
}

/** ── Weekend overshoot ── */
function weekendOvershoot(loggedDays: LoggedDay[]): Insight | null {
  const weekend = loggedDays.filter((d) => isWeekend(d.date)).map((d) => d.calories);
  const weekday = loggedDays.filter((d) => !isWeekend(d.date)).map((d) => d.calories);
  if (weekend.length < 2 || weekday.length < 3) return null;

  const diff = Math.round(mean(weekend) - mean(weekday));
  if (diff < 300) return null;

  return {
    id: 'weekend-overshoot',
    title: 'Weekends run higher',
    body:
      `You eat about ${diff.toLocaleString()} kcal more on weekends than weekdays. ` +
      `Not a problem on its own — just worth logging honestly so your week balances out.`,
    metric: `+${diff.toLocaleString()} kcal on weekends`,
    tone: 'neutral',
  };
}

/** ── Weight fluctuation vs. last night's sleep/fatigue + previous day's calories ── */
const STRESS_FACTORS = ['tired', 'restless', 'stressed', 'sore'];

function fluctuationInsight(
  user: User,
  logs: DailyLog[],
  weights: { date: string; weight: number }[],
): Insight | null {
  const weightByDate = new Map(weights.filter((w) => w.weight > 0).map((w) => [w.date, w.weight]));
  const logByDate = new Map(logs.map((l) => [l.date, l]));

  // For each morning with a weigh-in AND a weigh-in the day before, compute the
  // overnight change and whether the night carried a "stress" signal.
  const calm: number[] = [];
  const stressed: number[] = [];

  for (const [date, weight] of weightByDate) {
    const prev = subtractCalendarDays(date, 1);
    const prevWeight = weightByDate.get(prev);
    if (prevWeight == null) continue;

    const delta = weight - prevWeight;
    const todayLog = logByDate.get(date);
    const prevLog = logByDate.get(prev);

    const shortSleep = todayLog?.sleepHours != null && todayLog.sleepHours > 0 && todayLog.sleepHours < 6;
    const roughNight = (todayLog?.sleepFactors ?? []).some((f) => STRESS_FACTORS.includes(f));
    const prevCals = prevLog && NutritionService.isDayWithFoodOrManualMacros(prevLog)
      ? NutritionService.getDayTotalNutrition(prevLog).calories
      : null;
    const bigDay = prevCals != null && user.tdee > 0 && prevCals > user.tdee + 300;
    // A hard workout the day before drives water retention (glycogen + repair) →
    // a higher next-morning scale, whether or not it left the user sore.
    const hardWorkout = (prevLog?.exerciseFactors ?? []).some(
      (f) => f === 'intense' || f === 'strength' || f === 'sore',
    );

    if (shortSleep || roughNight || bigDay || hardWorkout) stressed.push(delta);
    else calm.push(delta);
  }

  if (stressed.length < 3 || calm.length < 3) return null;
  const bump = mean(stressed) - mean(calm);
  if (bump < 0.3) return null; // not a meaningful pattern

  return {
    id: 'fluctuation',
    title: 'Why the scale jumps',
    body:
      `After a short or rough night, a hard workout, or a big-calorie day, your next-morning weight ` +
      `tends to be about ${bump.toFixed(1)} kg higher — that's water and gut content, not fat. It settles ` +
      `in a day or two, so judge the weekly average, not the spike.`,
    metric: `+${bump.toFixed(1)} kg after off days`,
    tone: 'neutral',
  };
}

/** ── Adherence / days logged ── */
function adherence(user: User, logs: DailyLog[], loggedDays: LoggedDay[]): Insight | null {
  if (loggedDays.length < 3) return null;
  const goal = user.dailyCalories ?? 0;
  const onTrack =
    goal > 0
      ? logs.filter((l) => NutritionService.isDayAtOrUnderCalorieGoal(l, goal)).length
      : 0;

  const body =
    goal > 0
      ? `You logged ${loggedDays.length} days this month and stayed at or under your target on ${onTrack} of them.`
      : `You logged ${loggedDays.length} days this month — consistency is what moves the needle.`;

  return {
    id: 'adherence',
    title: 'Your consistency',
    body,
    metric: `${loggedDays.length} days logged`,
    tone: 'positive',
  };
}

export class InsightsService {
  /**
   * Compute the deterministic insights for a user from the last 28 days of
   * their local logs. Returns [] when there isn't enough data yet.
   */
  static async getInsights(user: User): Promise<Insight[]> {
    const today = toLocalCalendarDate();
    const start = subtractCalendarDays(today, WINDOW_DAYS - 1);

    const [logs, weightsRaw] = await Promise.all([
      DailyLogService.getDailyLogsInRange(start, today),
      DailyLogService.getWeightHistory(),
    ]);

    const loggedDays = collectLoggedDays(logs);
    const weights = weightsRaw.filter((w) => w.date >= start && w.date <= today);

    const out: (Insight | null)[] = [
      measuredMaintenance(user, loggedDays, weights),
      fluctuationInsight(user, logs, weights),
      proteinGap(user, loggedDays),
      weekendOvershoot(loggedDays),
      adherence(user, logs, loggedDays),
    ];

    return out.filter((i): i is Insight => i !== null);
  }
}
