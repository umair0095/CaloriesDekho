import type { User } from '../types';
import { calculateBMR, calculateTDEEFromActivity } from './healthCalculations';
import { calculateMacros } from '../utils/calculations';

/** Recompute BMR and TDEE from body + activity fields; leaves calorie/macro targets unchanged. */
export function recomputeBmrTdeeForUser(user: User): User {
  const bmr = calculateBMR(user.weight, user.height, user.age, user.sex, user.bodyFatPercent);
  const { tdee } = calculateTDEEFromActivity(bmr, user.stepsPerWeek, user.gymHoursPerWeek, user.weight, user.height);
  return { ...user, bmr, tdee };
}

/** After health fields change: refresh BMR/TDEE and macro targets from current daily calories. */
export function finalizeHealthUser(user: User): User {
  const u = recomputeBmrTdeeForUser(user);
  const macros = calculateMacros(u.dailyCalories);
  return {
    ...u,
    proteinTarget: macros.protein,
    carbsTarget: macros.carbs,
    fatTarget: macros.fat,
    macros: { protein: macros.protein, carbs: macros.carbs, fat: macros.fat },
  };
}
