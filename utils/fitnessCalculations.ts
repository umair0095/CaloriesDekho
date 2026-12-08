/**
 * Pure, deterministic fitness calculation utilities.
 *
 * Every function is side-effect free and fully typed.
 * All weight inputs are in kg, height in cm.
 */

// ── Types ──

export interface BmrInput {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
}

export interface TdeeInput {
  bmr: number;
  stepsPerWeek: number;
  gymHoursPerWeek: number;
}

export type GoalType = 'lose' | 'maintain' | 'gain';

export interface TargetsInput {
  tdee: number;
  weightKg: number;
  goal: GoalType;
}

export interface MacroTargets {
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
}

export interface TimeToGoalInput {
  weightKg: number;
  goalWeightKg: number | null | undefined;
  goal: GoalType;
}

export interface TimeToGoalResult {
  timeToGoalDays: number | null;
  estimatedGoalDate: string | null; // ISO date string YYYY-MM-DD
}

export interface TdeeBreakdownResult {
  neat: number;
  eat: number;
  tef: number;
  tdee: number;
}

export interface FullRecalcInput {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  stepsPerWeek: number;
  gymHoursPerWeek: number;
  goal: GoalType;
  goalWeightKg: number | null | undefined;
}

export interface FullRecalcResult {
  bmr: number;
  tdee: number;
  tdeeBreakdown: TdeeBreakdownResult;
  targets: MacroTargets;
  timeToGoal: TimeToGoalResult;
}

// ── Constants (tunable) ──

/** kcal burned per step (NEAT). */
const KCAL_PER_STEP = 0.04;
/** kcal burned per hour of gym/training (EAT). */
const KCAL_PER_GYM_HOUR = 350;
/** TEF multiplier applied to base (BMR + NEAT + EAT). */
const TEF_MULTIPLIER = 1.10;

/** Calorie deficit for "lose" goal. */
const CUT_DEFICIT = 400;
/** Calorie surplus for "gain" goal. */
const BULK_SURPLUS = 250;

/** Protein: grams per kg of body weight. */
const PROTEIN_G_PER_KG = 2.0;
/** Fat: percentage of total calories. */
const FAT_CALORIE_PERCENT = 0.275; // 27.5%

/** Weekly weight change rates (kg). */
const CUT_WEEKLY_RATE_KG = 0.5;
const BULK_WEEKLY_RATE_KG = 0.4;

// ── BMR (Mifflin-St Jeor) ──

export function computeBmr({ sex, age, heightCm, weightKg }: BmrInput): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(sex === 'male' ? base + 5 : base - 161);
}

// ── TDEE from weekly steps + gym hours ──

export function computeTdee({ bmr, stepsPerWeek, gymHoursPerWeek }: TdeeInput): TdeeBreakdownResult {
  const neat = (stepsPerWeek / 7) * KCAL_PER_STEP;
  const eat = (gymHoursPerWeek * KCAL_PER_GYM_HOUR) / 7;
  const base = bmr + neat + eat;
  const tdee = Math.round(base * TEF_MULTIPLIER);
  return {
    neat: Math.round(neat),
    eat: Math.round(eat),
    tef: Math.round(base * (TEF_MULTIPLIER - 1)),
    tdee,
  };
}

// ── Macro targets ──

export function computeTargets({ tdee, weightKg, goal }: TargetsInput): MacroTargets {
  let calorieTarget: number;
  switch (goal) {
    case 'lose':
      calorieTarget = Math.round(tdee - CUT_DEFICIT);
      break;
    case 'gain':
      calorieTarget = Math.round(tdee + BULK_SURPLUS);
      break;
    default:
      calorieTarget = Math.round(tdee);
  }

  const proteinTarget = Math.round(weightKg * PROTEIN_G_PER_KG);
  const fatTarget = Math.round((calorieTarget * FAT_CALORIE_PERCENT) / 9);

  const proteinCalories = proteinTarget * 4;
  const fatCalories = fatTarget * 9;
  const remainingCalories = Math.max(0, calorieTarget - proteinCalories - fatCalories);
  const carbsTarget = Math.round(remainingCalories / 4);

  return { calorieTarget, proteinTarget, carbsTarget, fatTarget };
}

// ── Time to goal ──

export function computeTimeToGoal({ weightKg, goalWeightKg, goal }: TimeToGoalInput): TimeToGoalResult {
  if (goal === 'maintain' || goalWeightKg == null) {
    return { timeToGoalDays: null, estimatedGoalDate: null };
  }

  const diff = Math.abs(goalWeightKg - weightKg);
  if (diff < 0.5) {
    return { timeToGoalDays: null, estimatedGoalDate: null };
  }

  const weeklyRate = goal === 'lose' ? CUT_WEEKLY_RATE_KG : BULK_WEEKLY_RATE_KG;
  const weeks = diff / weeklyRate;
  const days = Math.ceil(weeks * 7);

  const estimated = new Date();
  estimated.setDate(estimated.getDate() + days);
  const estimatedGoalDate = estimated.toISOString().split('T')[0];

  return { timeToGoalDays: days, estimatedGoalDate };
}

// ── Full recalculation (convenience) ──

export function computeAll(input: FullRecalcInput): FullRecalcResult {
  const bmr = computeBmr({
    sex: input.sex,
    age: input.age,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
  });

  const tdeeBreakdown = computeTdee({
    bmr,
    stepsPerWeek: input.stepsPerWeek,
    gymHoursPerWeek: input.gymHoursPerWeek,
  });

  const targets = computeTargets({
    tdee: tdeeBreakdown.tdee,
    weightKg: input.weightKg,
    goal: input.goal,
  });

  const timeToGoal = computeTimeToGoal({
    weightKg: input.weightKg,
    goalWeightKg: input.goalWeightKg,
    goal: input.goal,
  });

  return { bmr, tdee: tdeeBreakdown.tdee, tdeeBreakdown, targets, timeToGoal };
}
