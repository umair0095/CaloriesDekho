import type { DailyLog } from '../types';
import { NutritionService } from '../services/nutritionService';
import { parseLocalCalendarDate, toLocalCalendarDate } from '../utils/calendarDate';

/** ~7700 kcal per kg of body-weight change (simplified energy equivalent). */
const KCAL_PER_KG = 7700;

export interface ActualTdeeResult {
  /** The onboarding/profile estimate we're checking against. */
  estimatedTdee: number;
  /** TDEE back-calculated from real intake + weight trend. */
  actualTdee: number;
  /** actualTdee − estimatedTdee (positive = you burn more than the estimate). */
  deltaKcal: number;
  weightChangeKg: number;
  spanDays: number;
  loggedDays: number;
  avgIntake: number;
  direction: 'losing' | 'gaining' | 'stable';
  /** True when there's enough logged data to trust the number. */
  confident: boolean;
}

/**
 * Back-calculate the user's real maintenance calories (TDEE) from the last stretch
 * of weigh-ins and food logs, using energy balance:
 *
 *   avgDailyIntake − TDEE = (weightChangeKg × 7700) / days
 *   ⇒ TDEE = avgDailyIntake − (weightChangeKg × 7700) / days
 *
 * Returns null when there isn't enough data (needs ≥2 weigh-ins ≥14 days apart and
 * a reasonable number of logged days in between).
 */
export function computeActualTdee(input: {
  logs: DailyLog[];
  weighIns: { date: string; weight: number }[];
  estimatedTdee: number;
}): ActualTdeeResult | null {
  const weighIns = input.weighIns
    .filter((w) => w.weight > 0 && !!w.date)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  if (weighIns.length < 2) return null;

  const first = weighIns[0];
  const last = weighIns[weighIns.length - 1];
  const startMs = parseLocalCalendarDate(first.date).getTime();
  const endMs = parseLocalCalendarDate(last.date).getTime();
  const spanDays = Math.round((endMs - startMs) / 86_400_000);
  if (spanDays < 14) return null;

  // Intake per calendar day inside the window (only days with food/manual macros count).
  const intakeByDate = new Map<string, number>();
  for (const log of input.logs) {
    if (!log?.date || log.date < first.date || log.date > last.date) continue;
    if (!NutritionService.isDayWithFoodOrManualMacros(log)) continue;
    const kcal = Math.round(NutritionService.getDayTotalNutrition(log).calories);
    if (kcal > 0) intakeByDate.set(log.date, kcal);
  }

  const loggedDays = intakeByDate.size;
  if (loggedDays < 10) return null;
  const sumIntake = Array.from(intakeByDate.values()).reduce((a, b) => a + b, 0);
  const avgIntake = Math.round(sumIntake / loggedDays);
  if (avgIntake <= 0) return null;

  const weightChangeKg = Math.round((last.weight - first.weight) * 10) / 10;
  const energyBalancePerDay = (weightChangeKg * KCAL_PER_KG) / spanDays;
  const actualRaw = avgIntake - energyBalancePerDay;
  const actualTdee = Math.min(6000, Math.max(800, Math.round(actualRaw)));

  const direction: ActualTdeeResult['direction'] =
    Math.abs(weightChangeKg) < 0.3 ? 'stable' : weightChangeKg < 0 ? 'losing' : 'gaining';

  // Confident when logging covers most of the window.
  const coverage = loggedDays / Math.max(1, spanDays);
  const confident = loggedDays >= 10 && coverage >= 0.55;

  return {
    estimatedTdee: Math.round(input.estimatedTdee),
    actualTdee,
    deltaKcal: actualTdee - Math.round(input.estimatedTdee),
    weightChangeKg,
    spanDays,
    loggedDays,
    avgIntake,
    direction,
    confident,
  };
}

/** Convenience: today's date string, for callers wanting a stable "as of" label. */
export const asOfToday = () => toLocalCalendarDate();
