/**
 * Log factor chips — the multi-select context tags shown in the Log Entry sheet.
 * Only tags that plausibly affect the reading (or the next-morning weight it
 * drives) are included; see the fluctuation insight for how they're consumed.
 */
export type FactorOption = { key: string; label: string; icon: string };

/** Nights that can push the next-morning weight up (poor / short / stressful sleep). */
export const SLEEP_FACTORS: FactorOption[] = [
  { key: 'tired', label: 'Tired', icon: 'bed-outline' },
  { key: 'restless', label: 'Restless', icon: 'sync-outline' },
  { key: 'stressed', label: 'Stressed', icon: 'flash-outline' },
  { key: 'sore', label: 'Sore', icon: 'fitness-outline' },
  { key: 'wokeoften', label: 'Woke often', icon: 'alarm-outline' },
  { key: 'latenight', label: 'Late night', icon: 'moon-outline' },
  { key: 'groggy', label: 'Groggy', icon: 'sad-outline' },
];

/** Weigh-in context that biases the number off the true trend. */
export const WEIGHT_FACTORS: FactorOption[] = [
  { key: 'postmeal', label: 'After eating', icon: 'restaurant-outline' },
  { key: 'withclothes', label: 'With clothes', icon: 'shirt-outline' },
  { key: 'bloated', label: 'Bloated', icon: 'alert-circle-outline' },
  { key: 'hydrated', label: 'Well hydrated', icon: 'water-outline' },
  { key: 'salty', label: 'Salty meal yesterday', icon: 'fast-food-outline' },
  { key: 'highcarb', label: 'High-carb day', icon: 'pizza-outline' },
  { key: 'postworkout', label: 'Post-workout', icon: 'barbell-outline' },
  { key: 'sore', label: 'Sore', icon: 'fitness-outline' },
  { key: 'poorsleep', label: 'Slept poorly', icon: 'bed-outline' },
  { key: 'period', label: 'On period', icon: 'ellipse-outline' },
  { key: 'fasted', label: 'Fasted', icon: 'time-outline' },
  { key: 'afterbathroom', label: 'After bathroom', icon: 'refresh-outline' },
];

/** Hard / muscle-damaging sessions that cause DOMS + water retention. */
export const EXERCISE_FACTORS: FactorOption[] = [
  { key: 'strength', label: 'Heavy lifting', icon: 'barbell-outline' },
  { key: 'intense', label: 'Intense', icon: 'flame-outline' },
  { key: 'sore', label: 'Left me sore', icon: 'fitness-outline' },
  { key: 'moderate', label: 'Moderate', icon: 'walk-outline' },
  { key: 'pr', label: 'New PR', icon: 'trophy-outline' },
  { key: 'cutshort', label: 'Cut short', icon: 'contract-outline' },
];

/** Day context for the step count. */
export const STEP_FACTORS: FactorOption[] = [
  { key: 'active', label: 'Active day', icon: 'flash-outline' },
  { key: 'onfeet', label: 'On my feet', icon: 'walk-outline' },
  { key: 'sedentary', label: 'Mostly sitting', icon: 'cafe-outline' },
  { key: 'longwalk', label: 'Long walk', icon: 'trail-sign-outline' },
  { key: 'deskday', label: 'Desk day', icon: 'desktop-outline' },
  { key: 'errands', label: 'Errands', icon: 'bag-handle-outline' },
  { key: 'traveling', label: 'Traveling', icon: 'airplane-outline' },
  { key: 'restday', label: 'Rest day', icon: 'bed-outline' },
];
