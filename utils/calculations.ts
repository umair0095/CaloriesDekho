
// ── Tunable constants ──
/** Approximate kcal burned per step (NEAT) — legacy flat fallback only. */
export const KCAL_PER_STEP = 0.04;
/** Approximate kcal burned per hour of gym/training (EAT) — legacy flat fallback only. */
export const KCAL_PER_TRAINING_HOUR = 350;
/** @deprecated Use KCAL_PER_TRAINING_HOUR instead. */
export const KCAL_PER_GYM_HOUR = KCAL_PER_TRAINING_HOUR;
/** Thermic Effect of Food multiplier. */
export const TEF_MULTIPLIER = 1.10;

// Body-aware activity coefficients (mirror services/energyService.ts — keep in sync).
/** Stride length ≈ height_cm × this (metres after /100). */
export const STRIDE_HEIGHT_FACTOR = 0.415;
/** Walking/step energy: kcal per kg per km. */
export const STEP_KCAL_PER_KG_KM = 0.53;
/** Generic MET for unspecified "workout hours" (moderate–vigorous training). */
export const WORKOUT_MET_GENERAL = 6;
/** kcal/min = MET × 3.5 × kg / 200 = MET × kg × this. */
export const KCAL_PER_MET_MIN_KG = 0.0175;

/** Default weekly steps when no value is stored (≈ 6 000/day). */
export const DEFAULT_STEPS_PER_WEEK = 42000;
/** Default gym hours when no value is stored. */
export const DEFAULT_GYM_HOURS_PER_WEEK = 0;

export const WEEKLY_STEPS_MIN = 7000;
export const WEEKLY_STEPS_MAX = 105000;
export const WEEKLY_STEPS_STEP = 1000;

export const TRAINING_HOURS_PER_WEEK_MIN = 0;
export const TRAINING_HOURS_PER_WEEK_MAX = 12;
export const TRAINING_HOURS_PER_WEEK_STEP = 0.5;

// ── Weekly steps presets for UI ──
export const STEPS_PRESETS = [21000, 42000, 56000, 70000, 84000, 105000] as const;

// ── BMR (Mifflin-St Jeor) ──

export type BmrStrategy = 'standard' | 'leanMass';

export interface BmrInput {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: 'male' | 'female';
  strategy?: BmrStrategy;
  bodyFatPercent?: number;
}

/**
 * Estimate body-fat % from BMI, age and sex (Deurenberg equation) for when the
 * user hasn't measured it. Adult formula; clamped to a sane 3–60% range.
 *   BF% = 1.20·BMI + 0.23·age − 10.8·(male?1:0) − 5.4
 */
export function estimateBodyFatPercent(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: 'male' | 'female',
): number {
  if (!(weightKg > 0) || !(heightCm > 0)) return sex === 'male' ? 20 : 28;
  const bmi = weightKg / (heightCm / 100) ** 2;
  const bf = 1.20 * bmi + 0.23 * age - 10.8 * (sex === 'male' ? 1 : 0) - 5.4;
  return Math.min(60, Math.max(3, bf));
}

/**
 * BMR via Katch-McArdle (lean-mass based): 370 + 21.6 × LBM.
 * When body fat isn't supplied it's estimated from BMI/age/sex, so the whole app
 * uses one BMR method everywhere.
 */
export function calculateBmrFromInput({
  weightKg,
  heightCm,
  age,
  sex,
  bodyFatPercent,
}: BmrInput): number {
  const bf =
    bodyFatPercent != null && bodyFatPercent > 0 && bodyFatPercent < 100
      ? bodyFatPercent
      : estimateBodyFatPercent(weightKg, heightCm, age, sex);
  const leanBodyMassKg = weightKg * (1 - bf / 100);
  return Math.round(370 + 21.6 * leanBodyMassKg);
}

export const calculateBMR = (
  weight: number,
  height: number,
  age: number,
  sex: 'male' | 'female',
  bodyFatPercent?: number,
): number =>
  calculateBmrFromInput({ weightKg: weight, heightCm: height, age, sex, bodyFatPercent });

// ── New TDEE from steps + gym ──

export interface TdeeBreakdown {
  neat: number;  // extra kcal/day from steps
  eat: number;   // extra kcal/day from gym
  tef: number;   // thermic effect of food
  tdee: number;  // final TDEE
}

/**
 * Calculate TDEE from weekly steps and weekly gym hours.
 *
 * **Body-aware (preferred):** when weightKg is given, NEAT & EAT scale with the
 * user's size (matching the app's burn engine):
 *   NEAT/day = [ (stepsPerWeek × strideKm) × weightKg × 0.53 ] / 7   (stride from height)
 *   EAT/day  = [ gymHoursPerWeek × 60 × MET(6) × weightKg × 0.0175 ] / 7
 *   TDEE     = (BMR + NEAT + EAT) × TEF(1.10)
 *
 * **Legacy fallback:** with no weightKg it uses flat per-step / per-hour rates.
 */
export function calculateTdeeFromStepsAndGym({
  bmr,
  stepsPerWeek,
  gymHoursPerWeek,
  weightKg = 0,
  heightCm = 0,
}: {
  bmr: number;
  stepsPerWeek: number;
  gymHoursPerWeek: number;
  weightKg?: number;
  heightCm?: number;
}): TdeeBreakdown {
  let neat: number;
  let eat: number;
  if (weightKg > 0) {
    const strideM = heightCm > 0 ? (heightCm * STRIDE_HEIGHT_FACTOR) / 100 : 0.71;
    const weeklyStepKcal = ((stepsPerWeek * strideM) / 1000) * weightKg * STEP_KCAL_PER_KG_KM;
    neat = weeklyStepKcal / 7;
    const weeklyWorkoutKcal = gymHoursPerWeek * 60 * WORKOUT_MET_GENERAL * weightKg * KCAL_PER_MET_MIN_KG;
    eat = weeklyWorkoutKcal / 7;
  } else {
    neat = (stepsPerWeek / 7) * KCAL_PER_STEP;
    eat = (gymHoursPerWeek * KCAL_PER_TRAINING_HOUR) / 7;
  }
  const base = bmr + neat + eat;
  const tdee = Math.round(base * TEF_MULTIPLIER);
  return {
    neat: Math.round(neat),
    eat: Math.round(eat),
    tef: Math.round(base * (TEF_MULTIPLIER - 1)),
    tdee,
  };
}

// ── Legacy helpers (kept for backward compat but no longer used in calculations) ──

/** @deprecated Use calculateTdeeFromStepsAndGym instead. */
export const getPAL = (activityLevel: string): number => {
  const palValues = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  return palValues[activityLevel as keyof typeof palValues] || 1.2;
};

/** @deprecated Use calculateTdeeFromStepsAndGym instead. */
export const calculateTDEE = (bmr: number, pal: number): number => {
  return Math.round(bmr * pal);
};

// ── Daily calories & macros ──

export const calculateDailyCalories = (tdee: number, goal: 'lose' | 'maintain' | 'gain'): number => {
  switch (goal) {
    case 'lose':
      return Math.round(tdee - 500); // 500 calorie deficit for ~0.45 kg/week loss
    case 'gain':
      return Math.round(tdee + 500); // 500 calorie surplus for ~0.45 kg/week gain
    default:
      return Math.round(tdee);
  }
};

/** Default macro split: protein 35% (4 cal/g), carbs 45% (4 cal/g), fat 20% (9 cal/g) */
export const MACRO_PERCENTAGES = {
  protein: 0.35,
  carbs: 0.45,
  fat: 0.2,
} as const;

export const calculateMacros = (calories: number) => {
  return {
    protein: Math.round((calories * MACRO_PERCENTAGES.protein) / 4), // 35% protein, 4 cal/g
    carbs: Math.round((calories * MACRO_PERCENTAGES.carbs) / 4), // 45% carbs, 4 cal/g
    fat: Math.round((calories * MACRO_PERCENTAGES.fat) / 9), // 20% fat, 9 cal/g
  };
};

// ── Unit conversions ──

export const convertFeetInchesToCm = (feet: number, inches: number): number => {
  return Math.round((feet * 12 + inches) * 2.54);
};

export const convertCmToFeetInches = (cm: number): { feet: number; inches: number } => {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { feet, inches };
};

// ── Goal date estimation ──

/** ~7700 kcal per kg body weight change (simplified). */
const KCAL_PER_KG = 7700;

/**
 * Estimate date to reach goal weight from current weight, target weight, daily calories, and TDEE.
 * Returns null if goal is 'maintain', already at goal, or invalid inputs.
 */
export function estimateGoalDate(
  currentWeight: number,
  targetWeight: number,
  dailyCalories: number,
  tdee: number,
  goal: 'lose' | 'maintain' | 'gain'
): { date: Date; daysLeft: number } | null {
  if (goal === 'maintain') return null;
  const diff = targetWeight - currentWeight;
  if (Math.abs(diff) < 0.5) return null;
  const deficit = goal === 'lose' ? tdee - dailyCalories : 0;
  const surplus = goal === 'gain' ? dailyCalories - tdee : 0;
  const delta = goal === 'lose' ? deficit : surplus;
  if (delta <= 0) return null;
  const totalKcal = Math.abs(diff) * KCAL_PER_KG;
  const daysLeft = Math.max(1, Math.round(totalKcal / delta));
  const date = new Date();
  date.setDate(date.getDate() + daysLeft);
  return { date, daysLeft };
}

// ── Validation ──

export const validateUserData = (data: any): string[] => {
  const errors: string[] = [];
  
  if (!data.age || data.age < 13 || data.age > 80) {
    errors.push('Age must be between 13 and 80 years');
  }
  
  if (!data.height || data.height < 91 || data.height > 244) { // 3-8 feet in cm
    errors.push('Height must be between 3 and 8 feet');
  }
  
  if (!data.weight || data.weight < 20 || data.weight > 350) {
    errors.push('Weight must be between 20 and 350 kg');
  }
  
  return errors;
};

// ── Migration helper: map old activity_level to steps + gym defaults ──

export function activityLevelToStepsAndGym(level?: string): { stepsPerWeek: number; gymHoursPerWeek: number } {
  switch (level) {
    case 'sedentary':   return { stepsPerWeek: 28000,  gymHoursPerWeek: 0 };
    case 'light':       return { stepsPerWeek: 49000,  gymHoursPerWeek: 1.5 };
    case 'moderate':    return { stepsPerWeek: 63000,  gymHoursPerWeek: 3 };
    case 'active':      return { stepsPerWeek: 84000,  gymHoursPerWeek: 5 };
    case 'very_active': return { stepsPerWeek: 105000, gymHoursPerWeek: 7 };
    default:            return { stepsPerWeek: DEFAULT_STEPS_PER_WEEK, gymHoursPerWeek: DEFAULT_GYM_HOURS_PER_WEEK };
  }
}
