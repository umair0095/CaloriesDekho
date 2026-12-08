/**
 * Profile persistence for onboarding
 * Handles saving to Supabase and AsyncStorage
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { upsertPersonalProfileRow } from './personalProfileWrite';
import { User } from '../types';
import logger from '../utils/logger';
import { calculateMacros } from '../utils/calculations';

const PROFILE_CACHE_KEY = '@caloriesdekho_profile';

export interface OnboardingData {
  userId: string;
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  stepsPerWeek: number;
  gymHoursPerWeek: number;
  goal: 'lose' | 'maintain' | 'gain';
  targetWeightKg: number;
  bmr: number;
  tdee: number;
  calorieTarget: number;
}

/**
 * Save onboarding profile to Supabase (schema v2: users + health_profiles).
 */
export async function saveOnboardingProfile(data: OnboardingData): Promise<User> {
  const macros = calculateMacros(data.calorieTarget);

  // 1. Upsert into `users` — during onboarding we only ensure the row exists.
  const { error: userError } = await upsertPersonalProfileRow({ id: data.userId });

  if (userError) {
    logger.error('Error upserting user row:', userError);
    throw new Error('Failed to save profile. Please try again.');
  }

  // 2. Upsert into `health_profiles` with all onboarding health data.
  const healthRow = {
    id: data.userId,
    age: data.age,
    sex: data.sex,
    height_cm: data.heightCm,
    weight_kg: data.weightKg,
    start_weight_kg: data.weightKg,
    steps_per_week: data.stepsPerWeek,
    gym_hours_per_week: data.gymHoursPerWeek,
    goal: data.goal,
    target_weight_kg: data.targetWeightKg,
    bmr: data.bmr,
    tdee: data.tdee,
    daily_calories: data.calorieTarget,
    protein_target: macros.protein,
    carbs_target: macros.carbs,
    fat_target: macros.fat,
  };

  const { data: savedHealth, error: healthError } = await supabase
    .from('health_profile')
    .upsert(healthRow, { onConflict: 'id' })
    .select()
    .single();

  if (healthError || !savedHealth) {
    if (healthError) logger.error('Error saving health profile:', healthError);
    throw new Error('Failed to save profile. Please try again.');
  }

  // 3. Read back the `users` row so we can merge user-level fields.
  const { data: savedUser, error: readUserError } = await supabase
    .from('personal_profile')
    .select()
    .eq('id', data.userId)
    .single();

  if (readUserError || !savedUser) {
    if (readUserError) logger.error('Error reading user row:', readUserError);
    throw new Error('Failed to save profile. Please try again.');
  }

  // 4. Combine both rows into the app-level User object.
  const user: User = {
    id: savedUser.id,
    email: (savedUser.email as string) || '',
    name: (savedUser.name as string) || 'User',
    phoneNumber: savedUser.phone_number as string | undefined,
    age: savedHealth.age,
    sex: savedHealth.sex,
    height: savedHealth.height_cm,
    weight: savedHealth.weight_kg,
    startWeightKg: savedHealth.start_weight_kg ?? data.weightKg,
    stepsPerWeek: savedHealth.steps_per_week,
    gymHoursPerWeek: savedHealth.gym_hours_per_week,
    goal: savedHealth.goal,
    targetWeight: savedHealth.target_weight_kg,
    bmr: savedHealth.bmr,
    tdee: savedHealth.tdee,
    dailyCalories: savedHealth.daily_calories,
    proteinTarget: savedHealth.protein_target,
    carbsTarget: savedHealth.carbs_target,
    fatTarget: savedHealth.fat_target,
    macros: {
      protein: savedHealth.protein_target,
      carbs: savedHealth.carbs_target,
      fat: savedHealth.fat_target,
    },
    isDev: (savedUser.is_dev as boolean) || false,
  };

  // Cache locally
  await cacheProfile(user);

  return user;
}

/**
 * Cache profile to AsyncStorage for offline access
 */
async function cacheProfile(user: User): Promise<void> {
  try {
    await AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(user));
  } catch (error) {
    logger.error('Error caching profile:', error);
    // Non-critical, don't throw
  }
}

/**
 * Get cached profile from AsyncStorage
 */
export async function getCachedProfile(): Promise<User | null> {
  try {
    const cached = await AsyncStorage.getItem(PROFILE_CACHE_KEY);
    return cached ? JSON.parse(cached) : null;
  } catch (error) {
    logger.error('Error reading cached profile:', error);
    return null;
  }
}

/**
 * Clear cached profile
 */
export async function clearCachedProfile(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PROFILE_CACHE_KEY);
  } catch (error) {
    logger.error('Error clearing cached profile:', error);
  }
}
