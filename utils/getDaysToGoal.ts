/**
 * Shared "days-to-goal" utility.
 *
 * Used by the Account tab and the daily-welcome banner.
 * Reuses the deterministic weekly-rate constants from fitnessCalculations.
 */
import { computeTimeToGoal } from './fitnessCalculations';
import type { GoalType } from './fitnessCalculations';

// ── Public types ──

export interface DaysToGoalInput {
  goalType: GoalType;
  weightKg: number;
  goalWeightKg?: number | null;
  /** Pre-computed value from the DB; used if available. */
  timeToGoalDays?: number | null;
  /** Pre-computed ISO date from the DB (currently unused but reserved). */
  estimatedGoalDate?: string | null;
}

// ── Main function ──

/**
 * Returns the number of whole days until the user reaches their goal weight,
 * or `null` when:
 *   - goal is "maintain"
 *   - goal weight data is missing / already reached
 *
 * Priority:
 *   1. If `timeToGoalDays` is present and positive, return it directly.
 *   2. Otherwise, compute from weight / goal / goalWeight using the same
 *      constants as `computeTimeToGoal`.
 */
export function getDaysToGoal(input: DaysToGoalInput): number | null {
  const { goalType, weightKg, goalWeightKg, timeToGoalDays } = input;

  if (goalType === 'maintain') return null;

  // Prefer pre-computed value when available
  if (timeToGoalDays != null && timeToGoalDays > 0) return timeToGoalDays;

  // Compute from scratch
  const result = computeTimeToGoal({
    weightKg,
    goalWeightKg: goalWeightKg ?? null,
    goal: goalType,
  });

  return result.timeToGoalDays;
}

// ── Date helpers ──

/**
 * Returns `date` formatted as YYYY-MM-DD in the **device local timezone**.
 */
export function formatLocalDateYYYYMMDD(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
