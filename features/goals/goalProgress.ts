/**
 * Goal progress + ETA calculation.
 *
 * Deterministic assumptions:
 * - TDEE:
 *   - Prefer stored tdee if > 0.
 *   - Otherwise estimate via Mifflin-St Jeor (calculateBMR) + steps/gym model
 *     when weight, height, age, sex, stepsPerWeek, and gymHoursPerWeek are available.
 * - Energy → weight:
 *   - 7700 kcal ≈ 1 kg fat mass (KCAL_PER_KG).
 *   - deficitPerDay = tdee - dailyCalorieTarget (positive = weight loss).
 *   - kgPerDay = deficitPerDay / 7700.
 * - Days:
 *   - remainingKg = |current - goal|.
 *   - daysToGoal = ceil(remainingKg / |kgPerDay|).
 *   - If |kgPerDay| < MIN_KG_PER_DAY → treat as not estimable.
 *   - Display cap at 999+ days for extremely large values.
 * - Direction:
 *   - Losing: goal < current → need deficitPerDay > 0.
 *   - Gaining: goal > current → need deficitPerDay < 0.
 *   - Mismatch → direction_mismatch with actionable message.
 * - Progress baseline:
 *   - startWeightKg is a stored baseline when goal first set.
 *   - Losing: progress = (start - current)/(start - goal).
 *   - Gaining: progress = (current - start)/(goal - start).
 *   - Can be negative when weight moved away from the goal since baseline.
 *   - Not capped above 1 (overshooting the goal shows >100%). If goal reached
 *     (|current-goal| <= 0.1 kg), progress = 1 and daysRemaining = 0.
 */

import { calculateBMR, calculateTdeeFromStepsAndGym, DEFAULT_STEPS_PER_WEEK, DEFAULT_GYM_HOURS_PER_WEEK } from '../../utils/calculations';
import type { User } from '../../types';

const KCAL_PER_KG = 7700;
const MIN_KG_PER_DAY = 0.0001;
const GOAL_TOLERANCE_KG = 0.1;
const MAX_DAYS_DISPLAY = 999;

export type GoalProgressStatus =
  | 'ok'
  | 'missing_weights'
  | 'missing_calorie_target'
  | 'missing_profile'
  | 'direction_mismatch'
  | 'not_estimable'
  | 'goal_reached';

export interface GoalProgressInput {
  currentWeightKg?: number | null;
  goalWeightKg?: number | null;
  startWeightKg?: number | null;
  tdee?: number | null;
  dailyCalorieTarget?: number | null;
  sex?: User['sex'] | null;
  age?: number | null;
  heightCm?: number | null;
  stepsPerWeek?: number | null;
  gymHoursPerWeek?: number | null;
}

export interface GoalProgressResult {
  progress01: number | null;
  percent: number | null;
  daysRemaining: number | null;
  /** Human-friendly label: '—', '12', '999+' */
  daysLabel: string;
  status: GoalProgressStatus;
  message: string;
}

function computeTdeeFallback(input: GoalProgressInput): number | null {
  const { currentWeightKg, heightCm, age, sex, stepsPerWeek, gymHoursPerWeek } = input;
  if (
    !currentWeightKg ||
    !heightCm ||
    !age ||
    !sex ||
    (sex !== 'male' && sex !== 'female')
  ) {
    return null;
  }
  const bmr = calculateBMR(currentWeightKg, heightCm, age, sex);
  return calculateTdeeFromStepsAndGym({
    bmr,
    stepsPerWeek: stepsPerWeek ?? DEFAULT_STEPS_PER_WEEK,
    gymHoursPerWeek: gymHoursPerWeek ?? DEFAULT_GYM_HOURS_PER_WEEK,
    weightKg: currentWeightKg,
    heightCm,
  }).tdee;
}

export function computeGoalProgress(input: GoalProgressInput): GoalProgressResult {
  const {
    currentWeightKg,
    goalWeightKg,
    startWeightKg,
    tdee,
    dailyCalorieTarget,
  } = input;

  // Basic weight validation
  if (
    !currentWeightKg ||
    !goalWeightKg ||
    currentWeightKg <= 0 ||
    goalWeightKg <= 0
  ) {
    return {
      progress01: null,
      percent: null,
      daysRemaining: null,
      daysLabel: '—',
      status: 'missing_weights',
      message: 'Set your current and goal weight to see progress.',
    };
  }

  const diff = goalWeightKg - currentWeightKg;
  const isLosing = diff < -GOAL_TOLERANCE_KG;
  const isGaining = diff > GOAL_TOLERANCE_KG;

  // Already at / near goal
  if (!isLosing && !isGaining && Math.abs(diff) <= GOAL_TOLERANCE_KG) {
    return {
      progress01: 1,
      percent: 100,
      daysRemaining: 0,
      daysLabel: '0',
      status: 'goal_reached',
      message: 'Goal reached',
    };
  }

  // Progress baseline
  const start = startWeightKg && startWeightKg > 0 ? startWeightKg : currentWeightKg;

  let progress01: number | null = null;
  if (isLosing) {
    const denom = start - goalWeightKg;
    if (denom > 0) {
      progress01 = (start - currentWeightKg) / denom;
    }
  } else if (isGaining) {
    const denom = goalWeightKg - start;
    if (denom > 0) {
      progress01 = (currentWeightKg - start) / denom;
    }
  }
  const percent = progress01 != null ? Math.round(progress01 * 100) : null;

  // Need calorie target
  if (!dailyCalorieTarget || dailyCalorieTarget <= 0) {
    return {
      progress01,
      percent,
      daysRemaining: null,
      daysLabel: '—',
      status: 'missing_calorie_target',
      message: 'Set a daily calorie target to estimate days to goal.',
    };
  }

  // Determine TDEE (stored or fallback)
  let effectiveTdee = tdee && tdee > 0 ? tdee : null;
  if (!effectiveTdee) {
    effectiveTdee = computeTdeeFallback(input);
    if (!effectiveTdee) {
      return {
        progress01,
        percent,
        daysRemaining: null,
        daysLabel: '—',
        status: 'missing_profile',
        message: 'Add profile details (age, height, sex, steps, training) to estimate days to goal.',
      };
    }
  }

  const deficitPerDay = effectiveTdee - dailyCalorieTarget;

  // Direction check
  if (isLosing && deficitPerDay <= 0) {
    return {
      progress01,
      percent,
      daysRemaining: null,
      daysLabel: '—',
      status: 'direction_mismatch',
      message: 'Your current target suggests weight gain. Adjust calorie target to create a deficit.',
    };
  }

  if (isGaining && deficitPerDay >= 0) {
    return {
      progress01,
      percent,
      daysRemaining: null,
      daysLabel: '—',
      status: 'direction_mismatch',
      message: 'Your current target suggests weight loss. Adjust calorie target to create a surplus.',
    };
  }

  const kgPerDay = deficitPerDay / KCAL_PER_KG;
  if (Math.abs(kgPerDay) < MIN_KG_PER_DAY) {
    return {
      progress01,
      percent,
      daysRemaining: null,
      daysLabel: '—',
      status: 'not_estimable',
      message: 'At this rate, progress is extremely slow. Adjust your targets to see an estimate.',
    };
  }

  const remainingKg = Math.abs(currentWeightKg - goalWeightKg);
  if (remainingKg <= GOAL_TOLERANCE_KG) {
    return {
      progress01: 1,
      percent: 100,
      daysRemaining: 0,
      daysLabel: '0',
      status: 'goal_reached',
      message: 'Goal reached',
    };
  }

  const rawDays = remainingKg / Math.abs(kgPerDay);
  const days = Math.ceil(rawDays);
  const cappedDays = Math.min(days, MAX_DAYS_DISPLAY);
  const daysLabel = days > MAX_DAYS_DISPLAY ? `${MAX_DAYS_DISPLAY}+` : String(cappedDays);

  return {
    progress01,
    percent,
    daysRemaining: cappedDays,
    daysLabel,
    status: 'ok',
    message: 'Based on your current calorie target and profile.',
  };
}

