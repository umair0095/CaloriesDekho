import type { User } from '../types';
import { calculateCalorieTarget } from './healthCalculations';

/** Apply default target weight + calorie target for a newly selected goal (matches onboarding Goal screen). */
export function applyGoalPreset(user: User, goal: User['goal']): User {
  const w = user.weight;
  const tdee = user.tdee;
  const startWeightKg = user.startWeightKg ?? w;
  if (goal === 'lose') {
    const targetWeight = Math.max(w - 10, 40);
    const paceKgPerWeek = 0.5;
    const dailyCalories = calculateCalorieTarget(tdee, goal, paceKgPerWeek);
    return { ...user, goal, targetWeight, dailyCalories, startWeightKg };
  }
  if (goal === 'gain') {
    const targetWeight = w + 10;
    const paceKgPerWeek = 0.25;
    const dailyCalories = calculateCalorieTarget(tdee, goal, paceKgPerWeek);
    return { ...user, goal, targetWeight, dailyCalories, startWeightKg };
  }
  return { ...user, goal, targetWeight: w, dailyCalories: tdee, startWeightKg };
}
