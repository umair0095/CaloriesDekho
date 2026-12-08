/**
 * Health calculations for onboarding
 * Includes BMR, TDEE, calorie targets, pace calculations, and unit conversions
 */

import {
  KCAL_PER_STEP,
  KCAL_PER_TRAINING_HOUR,
  KCAL_PER_GYM_HOUR,
  TEF_MULTIPLIER,
  DEFAULT_STEPS_PER_WEEK,
  DEFAULT_GYM_HOURS_PER_WEEK,
  calculateBmrFromInput,
  calculateTdeeFromStepsAndGym as _calcTdee,
  type TdeeBreakdown,
} from '../utils/calculations';

// Re-export for convenience
export {
  KCAL_PER_STEP,
  KCAL_PER_TRAINING_HOUR,
  KCAL_PER_GYM_HOUR,
  TEF_MULTIPLIER,
  DEFAULT_STEPS_PER_WEEK,
  DEFAULT_GYM_HOURS_PER_WEEK,
};
export type { TdeeBreakdown };

// Activity multipliers (PAL - Physical Activity Level) — kept for display / legacy reads
export const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,      // Little to no exercise
  light: 1.375,        // Light exercise 1-3 days/week
  moderate: 1.55,      // Moderate exercise 3-5 days/week
  active: 1.725,       // Hard exercise 6-7 days/week
  very_active: 1.9,    // Very hard exercise & physical job
} as const;

// Calories per kg of body weight (approximate)
const KCAL_PER_KG = 7700;

/**
 * Calculate BMR via Katch-McArdle (lean-mass based): 370 + 21.6 × LBM.
 * Body fat is used when supplied, otherwise estimated from BMI/age/sex, so the
 * whole app uses this one method everywhere.
 */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: 'male' | 'female',
  bodyFatPercent?: number,
): number {
  return calculateBmrFromInput({ weightKg, heightCm, age, sex, bodyFatPercent });
}

/**
 * Calculate TDEE from weekly steps + gym hours.
 * Wraps utils/calculations.calculateTdeeFromStepsAndGym.
 */
export function calculateTDEEFromActivity(
  bmr: number,
  stepsPerWeek: number,
  gymHoursPerWeek: number,
  weightKg = 0,
  heightCm = 0,
): TdeeBreakdown {
  return _calcTdee({ bmr, stepsPerWeek, gymHoursPerWeek, weightKg, heightCm });
}

/**
 * @deprecated — kept for backward compat; use calculateTDEEFromActivity instead.
 * Calculate TDEE (Total Daily Energy Expenditure) using old PAL multiplier.
 */
export function calculateTDEE(
  bmr: number,
  activityLevel: keyof typeof ACTIVITY_MULTIPLIERS
): number {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);
}

/**
 * Calculate daily calorie target based on goal and pace
 * For weight loss: TDEE - (pace * 7700 / 7)
 * For weight gain: TDEE + (pace * 7700 / 7)
 * For maintenance: TDEE
 */
export function calculateCalorieTarget(
  tdee: number,
  goal: 'lose' | 'maintain' | 'gain',
  paceKgPerWeek: number
): number {
  if (goal === 'maintain') return tdee;
  
  const dailyDelta = Math.round((paceKgPerWeek * KCAL_PER_KG) / 7);
  
  if (goal === 'lose') {
    return Math.round(tdee - dailyDelta);
  } else {
    return Math.round(tdee + dailyDelta);
  }
}

/**
 * Calculate pace (kg/week) from calorie target and TDEE
 * Inverse of calculateCalorieTarget
 */
export function calculatePaceFromCalories(
  tdee: number,
  calorieTarget: number,
  goal: 'lose' | 'maintain' | 'gain'
): number {
  if (goal === 'maintain') return 0;
  
  const dailyDelta = Math.abs(tdee - calorieTarget);
  const weeklyKcal = dailyDelta * 7;
  const pace = weeklyKcal / KCAL_PER_KG;
  
  return Math.round(pace * 100) / 100; // Round to 2 decimals
}

/**
 * Get recommended pace ranges based on goal
 */
export function getRecommendedPaceRange(goal: 'lose' | 'maintain' | 'gain'): {
  min: number;
  max: number;
  recommended: number;
} {
  if (goal === 'lose') {
    return { min: 0.25, max: 1.0, recommended: 0.5 };
  } else if (goal === 'gain') {
    return { min: 0.1, max: 0.5, recommended: 0.25 };
  } else {
    return { min: 0, max: 0, recommended: 0 };
  }
}

/**
 * Get safe calorie ranges based on BMR and sex
 */
export function getSafeCalorieRange(
  bmr: number,
  sex: 'male' | 'female'
): {
  absoluteMin: number;
  recommendedMin: number;
  recommendedMax: number;
} {
  // Common guidelines: 1200 for women, 1500 for men as absolute minimums
  const absoluteMin = sex === 'female' ? 1200 : 1500;
  
  // Recommended: not below BMR
  const recommendedMin = Math.max(absoluteMin, Math.round(bmr * 0.9));
  
  // Max: BMR * 1.5 for reasonable surplus
  const recommendedMax = Math.round(bmr * 1.5);
  
  return { absoluteMin, recommendedMin, recommendedMax };
}

/**
 * Check if calorie target is safe
 */
export function checkCalorieSafety(
  calorieTarget: number,
  bmr: number,
  tdee: number,
  sex: 'male' | 'female',
  goal: 'lose' | 'maintain' | 'gain'
): {
  isSafe: boolean;
  warnings: string[];
  level: 'safe' | 'warning' | 'danger';
} {
  const warnings: string[] = [];
  const { absoluteMin, recommendedMin } = getSafeCalorieRange(bmr, sex);
  
  // Check for dangerously low
  if (calorieTarget < absoluteMin) {
    warnings.push(`Dangerously low! Minimum recommended is ${absoluteMin} kcal/day`);
    return { isSafe: false, warnings, level: 'danger' };
  }
  
  // Check for below BMR
  if (calorieTarget < bmr) {
    warnings.push(`Below your BMR (${bmr} kcal). This may slow your metabolism`);
  }
  
  // Check for too aggressive deficit
  const deficit = tdee - calorieTarget;
  if (goal === 'lose' && deficit > 1000) {
    warnings.push('Very aggressive deficit (>1000 kcal/day). Consider a slower pace');
  }
  
  // Check for too aggressive surplus
  const surplus = calorieTarget - tdee;
  if (goal === 'gain' && surplus > 700) {
    warnings.push('Very aggressive surplus (>700 kcal/day). May lead to excess fat gain');
  }
  
  const level = warnings.length === 0 ? 'safe' : 
                calorieTarget < absoluteMin ? 'danger' : 'warning';
  
  return {
    isSafe: warnings.length === 0,
    warnings,
    level,
  };
}

// Unit conversions
export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round(lbs / 2.20462 * 10) / 10;
}

export function cmToFeet(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { feet, inches };
}

export function feetToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

/**
 * Estimate time to reach goal weight
 */
export function estimateGoalTime(
  currentWeight: number,
  targetWeight: number,
  paceKgPerWeek: number
): {
  weeks: number;
  months: number;
  estimatedDate: Date;
} | null {
  if (paceKgPerWeek <= 0 || currentWeight === targetWeight) return null;
  
  const weightDiff = Math.abs(targetWeight - currentWeight);
  const weeks = Math.ceil(weightDiff / paceKgPerWeek);
  const months = Math.round(weeks / 4.33 * 10) / 10;
  
  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + weeks * 7);
  
  return { weeks, months, estimatedDate };
}

/**
 * Get activity level description
 */
export function getActivityDescription(level: keyof typeof ACTIVITY_MULTIPLIERS): string {
  const descriptions = {
    sedentary: 'Little to no exercise, desk job',
    light: 'Light exercise 1-3 days/week',
    moderate: 'Moderate exercise 3-5 days/week',
    active: 'Hard exercise 6-7 days/week',
    very_active: 'Very hard exercise & physical job',
  };
  return descriptions[level];
}

/**
 * Get goal description
 */
export function getGoalDescription(goal: 'lose' | 'maintain' | 'gain'): string {
  const descriptions = {
    lose: 'Lose weight and reduce body fat',
    maintain: 'Maintain current weight',
    gain: 'Gain weight and build muscle',
  };
  return descriptions[goal];
}
