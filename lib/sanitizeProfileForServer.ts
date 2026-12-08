import { VALIDATION } from '../constants/validation';
import type { User } from '../types';

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
}

/** Clamp profile numbers to limits enforced by `update-profile` edge validation. */
export function sanitizeProfileForServer(u: User): User {
  const targetWeight =
    u.targetWeight != null && Number.isFinite(u.targetWeight)
      ? clampNum(u.targetWeight, VALIDATION.weight.min, VALIDATION.weight.max)
      : u.targetWeight;
  const startWeightKg =
    u.startWeightKg != null && Number.isFinite(u.startWeightKg)
      ? clampNum(u.startWeightKg, VALIDATION.weight.min, VALIDATION.weight.max)
      : u.startWeightKg;

  const proteinTarget = clampNum(u.proteinTarget, VALIDATION.protein.min, VALIDATION.protein.max);
  const carbsTarget = clampNum(u.carbsTarget, VALIDATION.carbs.min, VALIDATION.carbs.max);
  const fatTarget = clampNum(u.fatTarget, VALIDATION.fat.min, VALIDATION.fat.max);

  return {
    ...u,
    name: (u.name ?? '').trim().slice(0, VALIDATION.name.maxLength) || u.name,
    age: clampInt(u.age, VALIDATION.age.min, VALIDATION.age.max),
    height: clampNum(u.height, VALIDATION.height.min, VALIDATION.height.max),
    weight: clampNum(u.weight, VALIDATION.weight.min, VALIDATION.weight.max),
    targetWeight,
    startWeightKg,
    stepsPerWeek: clampInt(u.stepsPerWeek, 0, 100_000),
    gymHoursPerWeek: clampNum(u.gymHoursPerWeek, 0, 40),
    bmr: clampInt(u.bmr, 800, 4000),
    tdee: clampInt(u.tdee, 1000, 6000),
    dailyCalories: clampInt(u.dailyCalories, VALIDATION.calories.min, VALIDATION.calories.max),
    proteinTarget,
    carbsTarget,
    fatTarget,
    macros: { protein: proteinTarget, carbs: carbsTarget, fat: fatTarget },
  };
}
