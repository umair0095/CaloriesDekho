/**
 * GoalEtaService – "Days to goal weight" from actual intake trends.
 *
 * Developer notes / assumptions:
 * - Rolling window: Prefer last 7 days (PREFERRED_WINDOW_DAYS), up to 14 (MAX_WINDOW_DAYS).
 *   If < MIN_DAYS_FOR_ESTIMATE (3) days exist, return "Not enough data yet".
 * - Weight change: 7700 kcal per 1 kg fat (KCAL_PER_KG); 3500 kcal per 1 lb (KCAL_PER_LB).
 *   dailyWeightChangeKg = avgDailyDeficit / 7700; days = remainingKg / |dailyWeightChangeKg|.
 * - Confidence: Adherence score from macro targets over the window.
 *   Protein: actual >= 0.9× target; carbs/fat: within ±15%. High ≥0.85, medium ≥0.6, else low.
 * - Small deficit (< 50 kcal/day): "Progress very slow / effectively maintaining".
 * - Trending away: losing but surplus, or gaining but deficit → warning + hint.
 */

import type { DailyLog } from '../types';
import { NutritionService } from './nutritionService';
import { subtractCalendarDays, toLocalCalendarDate } from '../utils/calendarDate';

export type GoalEtaStatus =
  | 'insufficient_data'
  | 'trending_away'
  | 'maintaining'
  | 'on_track'
  | 'goal_reached';

export type GoalEtaConfidence = 'high' | 'medium' | 'low';

export interface GoalEtaInput {
  /** Daily logs (last 7–14 days). Sorted by date ascending. */
  dailyLogs: DailyLog[];
  /** Calorie target (kcal/day). */
  calorieTarget: number;
  /** Macro targets (g/day). */
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  /** Goal weight. Same unit as currentWeight. */
  goalWeight: number;
  /** Current weight (kg or lb). */
  currentWeight: number;
  /** kg | lb. 7700 kcal/kg, 3500 kcal/lb. */
  weightUnit: 'kg' | 'lb';
  /** lose | gain. */
  direction: 'lose' | 'gain';
  /** Calendar end date for the intake window (default: today, local). */
  asOfDate?: string;
}

export interface GoalEtaResult {
  status: GoalEtaStatus;
  message: string;
  /** Estimated days to goal. null if insufficient_data, trending_away, goal_reached, maintaining. */
  days: number | null;
  confidence: GoalEtaConfidence;
  /** Number of days used in rolling window. */
  windowDays: number;
  /** Average daily deficit (positive = under target) or surplus (negative = over target). */
  avgDailyDeficit: number;
  /** Optional hint, e.g. "Adjust intake to see an ETA." */
  hint?: string;
}

const KCAL_PER_KG = 7700;
const KCAL_PER_LB = 3500;
const MIN_DAYS_FOR_ESTIMATE = 3;
const MAX_CALENDAR_LOOKBACK_DAYS = 14;
const PREFERRED_TRACKED_DAYS = 7;
const SLOW_PROGRESS_THRESHOLD_KCAL = 50;
const MAX_ETA_DAYS = 999;
const MIN_MEANINGFUL_DEFICIT_KCAL = 100;

/** Days with food or manual macros in the last N calendar days (newest window capped). */
export function selectTrackedLogsForEta(
  dailyLogs: DailyLog[],
  asOfDate: string,
  lookbackDays = MAX_CALENDAR_LOOKBACK_DAYS,
  maxTrackedDays = PREFERRED_TRACKED_DAYS
): DailyLog[] {
  const byDate = new Map(dailyLogs.map((l) => [l.date, l]));
  const picked: DailyLog[] = [];
  for (let i = 0; i < lookbackDays; i++) {
    const date = subtractCalendarDays(asOfDate, i);
    const log = byDate.get(date);
    if (log && NutritionService.isDayWithFoodOrManualMacros(log)) {
      picked.push(log);
    }
  }
  return picked.reverse().slice(-maxTrackedDays);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function totalNutritionForLog(log: DailyLog): { calories: number; protein: number; carbs: number; fat: number } {
  const n = NutritionService.getDayTotalNutrition(log);
  return {
    calories: n.calories,
    protein: n.protein,
    carbs: n.carbs,
    fat: n.fat,
  };
}

/**
 * Macro adherence over the window:
 * - protein: actual >= 0.9 * target
 * - carbs, fat: within ±15% of target
 * Returns a score in [0, 1]; 1 = full adherence.
 */
function adherenceScore(
  dailyTotals: { protein: number; carbs: number; fat: number }[],
  proteinTarget: number,
  carbsTarget: number,
  fatTarget: number
): number {
  if (dailyTotals.length === 0) return 0;
  let score = 0;
  let n = 0;
  const proteinMin = 0.9 * proteinTarget;
  const carbsLo = 0.85 * carbsTarget;
  const carbsHi = 1.15 * carbsTarget;
  const fatLo = 0.85 * fatTarget;
  const fatHi = 1.15 * fatTarget;

  for (const d of dailyTotals) {
    const pOk = proteinTarget <= 0 || d.protein >= proteinMin;
    const cOk = carbsTarget <= 0 || (d.carbs >= carbsLo && d.carbs <= carbsHi);
    const fOk = fatTarget <= 0 || (d.fat >= fatLo && d.fat <= fatHi);
    score += (pOk ? 1 : 0) + (cOk ? 1 : 0) + (fOk ? 1 : 0);
    n += 3;
  }
  return n === 0 ? 0 : score / n;
}

/**
 * Map adherence to confidence. Optional: degrade effective deficit if protein consistently low.
 * We keep it simple: confidence only, no deficit penalty.
 */
function adherenceToConfidence(adherence: number): GoalEtaConfidence {
  if (adherence >= 0.85) return 'high';
  if (adherence >= 0.6) return 'medium';
  return 'low';
}

function formatDays(d: number): string {
  if (d >= 365) return `~${Math.round(d / 365)} year${Math.round(d / 365) > 1 ? 's' : ''}`;
  if (d >= 30) return `~${Math.round(d / 30)} month${Math.round(d / 30) > 1 ? 's' : ''}`;
  if (d >= 7) return `~${Math.round(d / 7)} week${Math.round(d / 7) > 1 ? 's' : ''}`;
  return `~${Math.round(d)} days`;
}

export function computeGoalEta(input: GoalEtaInput): GoalEtaResult {
  const {
    dailyLogs,
    calorieTarget,
    proteinTarget,
    carbsTarget,
    fatTarget,
    goalWeight,
    currentWeight,
    weightUnit,
    direction,
    asOfDate,
  } = input;

  const windowEnd = asOfDate ?? toLocalCalendarDate();
  const window = selectTrackedLogsForEta(dailyLogs, windowEnd);
  const windowDays = window.length;

  if (windowDays < MIN_DAYS_FOR_ESTIMATE) {
    return {
      status: 'insufficient_data',
      message: 'Log at least 3 days to estimate.',
      days: null,
      confidence: 'low',
      windowDays,
      avgDailyDeficit: 0,
    };
  }

  const remaining = direction === 'lose'
    ? currentWeight - goalWeight
    : goalWeight - currentWeight;

  if (remaining <= 0) {
    return {
      status: 'goal_reached',
      message: direction === 'lose' ? 'Goal reached' : "You're at or above goal weight.",
      days: null,
      confidence: 'high',
      windowDays,
      avgDailyDeficit: 0,
    };
  }

  const dailyTotals = window.map((log) => totalNutritionForLog(log));
  const deficits = dailyTotals.map((d) => calorieTarget - d.calories);
  const avgDailyDeficit = median(deficits);
  const adherence = adherenceScore(dailyTotals, proteinTarget, carbsTarget, fatTarget);
  const confidence = adherenceToConfidence(adherence);

  const kcalPerUnit = weightUnit === 'kg' ? KCAL_PER_KG : KCAL_PER_LB;
  const remainingKcal = remaining * kcalPerUnit;

  if (Math.abs(avgDailyDeficit) < SLOW_PROGRESS_THRESHOLD_KCAL) {
    return {
      status: 'maintaining',
      message: 'At this rate, progress is very slow — effectively maintaining.',
      days: null,
      confidence,
      windowDays,
      avgDailyDeficit,
    };
  }

  const losing = direction === 'lose';
  const surplus = !losing;
  const hasDeficit = avgDailyDeficit > 0;
  const hasSurplus = avgDailyDeficit < 0;

  if (losing && hasSurplus) {
    return {
      status: 'trending_away',
      message: "You're currently trending away from your goal.",
      days: null,
      confidence,
      windowDays,
      avgDailyDeficit,
      hint: 'Adjust intake to see an ETA.',
    };
  }
  if (surplus && hasDeficit) {
    return {
      status: 'trending_away',
      message: "You're currently trending away from your goal.",
      days: null,
      confidence,
      windowDays,
      avgDailyDeficit,
      hint: "You're not in a surplus; adjust intake to see an ETA.",
    };
  }

  const effectiveDeficit = Math.max(Math.abs(avgDailyDeficit), MIN_MEANINGFUL_DEFICIT_KCAL);
  const dailyChange = effectiveDeficit / kcalPerUnit;
  const rawDays = remaining / dailyChange;
  const days = Math.min(Math.max(1, Math.round(rawDays)), MAX_ETA_DAYS);

  return {
    status: 'on_track',
    message: `Estimated time to reach goal: ${formatDays(days)}`,
    days,
    confidence,
    windowDays,
    avgDailyDeficit,
  };
}
