/**
 * Energy service — the single source of truth for calorie *expenditure* and the
 * daily calorie balance. All estimates are approximate (MET-based; ±15–25% is
 * normal) and should be surfaced as such — they are directional, not medical.
 *
 * Model (no double-counting): the profile's TDEE already bakes in the user's
 * *typical* activity, so the live daily balance is built from BMR (true resting
 * burn) + the day's *actually logged* steps & workouts — never TDEE + activity.
 */
import { NutritionService } from './nutritionService';
import type { DailyLog, User } from '../types';

/** Approximate METs per logged activity. `gym` covers weight training. */
export const ACTIVITY_MET: Record<string, number> = {
  cardio: 7, hiit: 8, strength: 5, pilates: 3, gym: 5,
  walking: 3.5, running: 9, cycling: 7, yoga: 3,
};

export function activityMet(title: string | undefined): number {
  const t = (title ?? '').toLowerCase();
  if (!t) return 5;
  if (t.startsWith('gym')) return ACTIVITY_MET.gym;
  return ACTIVITY_MET[t] ?? 5;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Effort levels; multiply a subtype's moderate-intensity MET. */
export type Intensity = 'light' | 'moderate' | 'vigorous' | 'max';
export const INTENSITY_MULT: Record<Intensity, number> = { light: 0.75, moderate: 1, vigorous: 1.25, max: 1.5 };
export const INTENSITY_OPTIONS: { key: Intensity; label: string; note: string }[] = [
  { key: 'light', label: 'Light', note: 'Easy · could hold a conversation' },
  { key: 'moderate', label: 'Moderate', note: 'Working · breathing harder' },
  { key: 'vigorous', label: 'Vigorous', note: 'Hard · short of breath' },
  { key: 'max', label: 'All-out', note: 'Maximal effort' },
];

export interface WorkoutSubtype {
  key: string;
  label: string;
  /** Distance-based → MET derived from speed (distance ÷ time); asks for distance. */
  distance?: boolean;
  /** Moderate-intensity MET for non-distance subtypes. */
  baseMet?: number;
}
export interface WorkoutTypeDef { key: string; label: string; subtypes: WorkoutSubtype[] }

/** The activities that open an options → details flow (Gym uses muscle groups instead). */
export const WORKOUT_TYPES: WorkoutTypeDef[] = [
  { key: 'cardio', label: 'Cardio', subtypes: [
    { key: 'running', label: 'Running', distance: true },
    { key: 'cycling', label: 'Cycling', distance: true },
    { key: 'walking', label: 'Walking', distance: true },
    { key: 'swimming', label: 'Swimming', baseMet: 8 },
    { key: 'rowing', label: 'Rowing', baseMet: 7 },
    { key: 'elliptical', label: 'Elliptical', baseMet: 5 },
    { key: 'jumprope', label: 'Jump rope', baseMet: 11 },
    { key: 'stairs', label: 'Stair climber', baseMet: 9 },
  ] },
  { key: 'hiit', label: 'HIIT', subtypes: [
    { key: 'circuit', label: 'Circuit', baseMet: 8 },
    { key: 'tabata', label: 'Tabata', baseMet: 10 },
    { key: 'sprints', label: 'Sprint intervals', baseMet: 11 },
    { key: 'bodyweight', label: 'Bodyweight', baseMet: 8 },
    { key: 'crossfit', label: 'CrossFit-style', baseMet: 10 },
  ] },
  { key: 'strength', label: 'Strength', subtypes: [
    { key: 'freeweights', label: 'Free weights', baseMet: 5 },
    { key: 'machines', label: 'Machines', baseMet: 4 },
    { key: 'powerlifting', label: 'Powerlifting', baseMet: 6 },
    { key: 'calisthenics', label: 'Calisthenics', baseMet: 5 },
  ] },
  { key: 'pilates', label: 'Pilates', subtypes: [
    { key: 'mat', label: 'Mat', baseMet: 3 },
    { key: 'reformer', label: 'Reformer', baseMet: 3.5 },
    { key: 'barre', label: 'Barre', baseMet: 4 },
  ] },
];

/** Speed → MET for distance subtypes (compendium-style approximations, km/h). */
function metBySpeed(subtypeKey: string, kmh: number): number {
  if (kmh <= 0) return 0;
  switch (subtypeKey) {
    case 'running': return clamp(0.98 * kmh, 6, 19);       // ~8 km/h→7.8, 12→11.8, 16→15.7
    case 'walking': return clamp(0.8 * kmh, 2, 6.5);        // ~5 km/h→4.0, 6.4→5.1
    case 'cycling': return clamp(0.5 * kmh - 2, 3, 16);     // ~16 km/h→6, 24→10, 30→13
    default: return clamp(0.9 * kmh, 3, 15);
  }
}

export function findWorkoutType(activity: string | undefined): WorkoutTypeDef | undefined {
  const a = (activity ?? '').toLowerCase();
  return WORKOUT_TYPES.find((t) => a.startsWith(t.key));
}
export function findWorkoutSubtype(activity: string | undefined, subtypeKey?: string): WorkoutSubtype | undefined {
  return findWorkoutType(activity)?.subtypes.find((s) => s.key === subtypeKey);
}

/**
 * Most-accurate workout burn: distance subtypes use speed→MET (from distance ÷
 * time); everything else uses the subtype's base MET scaled by intensity. Falls
 * back to the plain activity MET when no subtype is known.
 */
export function estimateWorkoutBurn(p: {
  activity: string | undefined; subtype?: string; intensity?: Intensity;
  minutes: number; distanceKm?: number; weightKg: number;
}): number {
  if (p.minutes <= 0 || p.weightKg <= 0) return 0;
  const sub = findWorkoutSubtype(p.activity, p.subtype);
  let met: number;
  if (sub?.distance && p.distanceKm && p.distanceKm > 0) {
    const kmh = p.distanceKm / (p.minutes / 60);
    met = metBySpeed(sub.key, kmh);
  } else {
    const base = sub?.baseMet ?? activityMet(p.activity);
    met = base * INTENSITY_MULT[p.intensity ?? 'moderate'];
  }
  return Math.round(p.minutes * met * p.weightKg * 0.0175);
}

/** Back-compat: burn from minutes + activity only (no subtype/intensity). */
export function workoutBurnFor(minutes: number, title: string | undefined, weightKg: number): number {
  return estimateWorkoutBurn({ activity: title, minutes, weightKg });
}

/** Workout kcal for a logged day — uses stored subtype/intensity/distance when present. */
export function workoutBurn(log: DailyLog | null | undefined, weightKg: number): number {
  return estimateWorkoutBurn({
    activity: log?.exerciseTitle,
    subtype: log?.exerciseSubtype,
    intensity: log?.exerciseIntensity as Intensity | undefined,
    minutes: log?.exerciseMinutes ?? 0,
    distanceKm: log?.exerciseDistanceKm,
    weightKg,
  });
}

/**
 * Step kcal via a height-derived stride:
 *   stride_m ≈ height_cm × 0.415;  distance_km = steps × stride_m / 1000
 *   kcal ≈ distance_km × weightKg × 0.53   (≈0.53 kcal per kg per km walked)
 * Falls back to a ~0.71 m stride when height is unknown.
 */
export function stepBurn(steps: number, weightKg: number, heightCm: number): number {
  if (steps <= 0 || weightKg <= 0) return 0;
  const strideM = heightCm > 0 ? (heightCm * 0.415) / 100 : 0.71;
  const distanceKm = (steps * strideM) / 1000;
  return distanceKm * weightKg * 0.53;
}

/** Body weight to use for burn math: latest weigh-in preferred, else profile. */
function bodyWeightKg(user: Pick<User, 'weight'>, overrideKg?: number): number {
  return overrideKg && overrideKg > 0 ? overrideKg : user.weight || 0;
}

export interface DayEnergy {
  intake: number;      // kcal eaten (food + manual adjustment)
  bmr: number;         // resting burn for the day
  stepsBurn: number;   // kcal from steps
  workoutBurn: number; // kcal from logged workouts
  activityBurn: number;// steps + workouts (the "burned from exercise" figure)
  out: number;         // bmr + activityBurn (total expenditure)
  net: number;         // intake − out  (negative = deficit)
  hasBmr: boolean;     // false → balance can't be computed, show "—"
}

/**
 * Full energy picture for a single day. `weightOverrideKg` lets callers pass the
 * latest weigh-in instead of the profile weight.
 */
export function dayEnergy(
  log: DailyLog | null | undefined,
  user: Pick<User, 'weight' | 'height' | 'bmr'>,
  weightOverrideKg?: number,
): DayEnergy {
  const weightKg = bodyWeightKg(user, weightOverrideKg);
  const intake = log ? Math.round(NutritionService.getDayTotalNutrition(log).calories) : 0;
  const bmr = user.bmr > 0 ? Math.round(user.bmr) : 0;
  const stepsBurn = Math.round(stepBurn(log?.steps ?? 0, weightKg, user.height));
  const wBurn = Math.round(workoutBurn(log, weightKg));
  const activityBurn = stepsBurn + wBurn;
  const out = bmr + activityBurn;
  return {
    intake, bmr, stepsBurn, workoutBurn: wBurn, activityBurn, out,
    net: intake - out,
    hasBmr: bmr > 0,
  };
}

/** Just the exercise-derived burn (steps + workouts) for a day. */
export function dayActivityBurn(
  log: DailyLog | null | undefined,
  user: Pick<User, 'weight' | 'height'>,
  weightOverrideKg?: number,
): number {
  const weightKg = bodyWeightKg(user, weightOverrideKg);
  return Math.round(stepBurn(log?.steps ?? 0, weightKg, user.height) + workoutBurn(log, weightKg));
}
