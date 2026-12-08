// services/userService.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { User } from '../types';
import { EdgeFunctionError } from '../lib/invokeEdgeFunction';
import { sanitizeProfileForServer } from '../lib/sanitizeProfileForServer';
import { upsertPersonalProfileRow } from '../lib/personalProfileWrite';
import logger from '../utils/logger';
import { updateProfileViaEdge } from './edgeApiService';
import { isOnline } from './connectivityService';

const PROFILE_CACHE_PREFIX = 'cd_profile_cache_v1:';

/** Persist the last successfully-loaded profile so the app opens offline. */
async function writeCachedProfile(
  userId: string,
  payload: { user: User; needsOnboarding: boolean },
): Promise<void> {
  try {
    await AsyncStorage.setItem(PROFILE_CACHE_PREFIX + userId, JSON.stringify(payload));
  } catch (e) {
    logger.warn('Failed to cache profile:', e);
  }
}

async function readCachedProfile(
  userId: string,
): Promise<{ user: User; needsOnboarding: boolean } | null> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_CACHE_PREFIX + userId);
    return raw ? (JSON.parse(raw) as { user: User; needsOnboarding: boolean }) : null;
  } catch {
    return null;
  }
}

type UsersRow = {
  id: string;
  email?: string | null;
  name?: string | null;
  phone_number?: string | null;
  is_dev?: boolean | null;
  subscription_status?: string | null;
  preferences?: User['preferences'] | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type HealthProfileRow = {
  id: string;
  age?: number | null;
  sex?: 'male' | 'female' | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  body_fat_percent?: number | null;
  target_weight_kg?: number | null;
  start_weight_kg?: number | null;
  steps_per_week?: number | null;
  gym_hours_per_week?: number | null;
  goal?: 'lose' | 'maintain' | 'gain' | null;
  bmr?: number | null;
  tdee?: number | null;
  daily_calories?: number | null;
  protein_target?: number | null;
  carbs_target?: number | null;
  fat_target?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** Combined row from both `personal_profile` and `health_profile` tables. */
export type ProfileRow = {
  id: string;
  email?: string | null;
  name?: string | null;
  phone_number?: string | null;
  is_dev?: boolean | null;
  subscription_status?: string | null;
  preferences?: User['preferences'] | null;
  age?: number | null;
  sex?: 'male' | 'female' | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  body_fat_percent?: number | null;
  target_weight_kg?: number | null;
  start_weight_kg?: number | null;
  steps_per_week?: number | null;
  gym_hours_per_week?: number | null;
  goal?: 'lose' | 'maintain' | 'gain' | null;
  bmr?: number | null;
  tdee?: number | null;
  daily_calories?: number | null;
  protein_target?: number | null;
  carbs_target?: number | null;
  fat_target?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

function toUsersRow(u: User) {
  return {
    name: u.name ?? null,
    phone_number: u.phoneNumber ?? null,
    preferences: u.preferences ?? null,
  };
}

function toHealthRow(u: User) {
  return {
    age: u.age ?? null,
    sex: u.sex ?? null,
    height_cm: u.height ?? null,
    weight_kg: u.weight ?? null,
    body_fat_percent: u.bodyFatPercent ?? null,
    target_weight_kg: u.targetWeight ?? null,
    start_weight_kg: u.startWeightKg ?? null,
    steps_per_week: u.stepsPerWeek ?? null,
    gym_hours_per_week: u.gymHoursPerWeek ?? null,
    goal: u.goal ?? null,
    bmr: u.bmr ?? null,
    tdee: u.tdee ?? null,
    daily_calories: u.dailyCalories ?? null,
    protein_target: u.proteinTarget ?? null,
    carbs_target: u.carbsTarget ?? null,
    fat_target: u.fatTarget ?? null,
  };
}

function fromRow(r: ProfileRow): User {
  const proteinTarget = r.protein_target ?? 0;
  const carbsTarget = r.carbs_target ?? 0;
  const fatTarget = r.fat_target ?? 0;

  return {
    id: r.id,
    email: r.email ?? '',
    name: r.name ?? 'User',
    phoneNumber: r.phone_number ?? undefined,
    age: r.age ?? 18,
    sex: (r.sex ?? 'male') as User['sex'],
    height: r.height_cm ?? 175,
    weight: r.weight_kg ?? 70,
    bodyFatPercent: r.body_fat_percent ?? undefined,
    targetWeight: r.target_weight_kg ?? undefined,
    startWeightKg: r.start_weight_kg ?? undefined,
    stepsPerWeek: r.steps_per_week ?? 0,
    gymHoursPerWeek: r.gym_hours_per_week ?? 0,
    goal: (r.goal ?? 'maintain') as User['goal'],
    bmr: r.bmr ?? 0,
    tdee: r.tdee ?? 0,
    dailyCalories: r.daily_calories ?? 0,
    proteinTarget,
    carbsTarget,
    fatTarget,
    macros: { protein: proteinTarget, carbs: carbsTarget, fat: fatTarget },
    isDev: r.is_dev ?? false,
    subscriptionStatus: (r.subscription_status ?? 'free') as User['subscriptionStatus'],
    preferences: r.preferences ?? undefined,
    createdAt: r.created_at ?? undefined,
  };
}

function minimalUserFromId(userId: string): User {
  return fromRow({ id: userId });
}

function needsOnboardingCheck(healthRow: HealthProfileRow | null): boolean {
  if (!healthRow) return true;
  return healthRow.age == null || healthRow.sex == null;
}

export const UserService = {
  async updateUserProfile(u: User): Promise<User> {
    const safe = sanitizeProfileForServer(u);
    try {
      await updateProfileViaEdge(safe);
    } catch (e) {
      const useDirect =
        e instanceof EdgeFunctionError ||
        (e instanceof Error && /network request failed|fetch failed|failed to fetch/i.test(e.message));
      if (!useDirect) throw e;
      logger.info('update-profile edge unavailable; saving profile directly');
      await upsertProfileDirect(safe);
    }
    const refreshed = await fetchUserProfile(safe.id);
    return refreshed;
  },
};

async function upsertProfileDirect(u: User): Promise<void> {
  const now = new Date().toISOString();
  const personal = { id: u.id, ...toUsersRow(u), updated_at: now };
  const health = { id: u.id, ...toHealthRow(u), updated_at: now };

  const [personalResult, healthResult] = await Promise.all([
    upsertPersonalProfileRow(personal),
    supabase.from('health_profile').upsert(health, { onConflict: 'id' }),
  ]);

  if (personalResult.error) throw personalResult.error;
  if (healthResult.error) throw healthResult.error;
}

export const fetchUserProfile = async (userId: string): Promise<User> => {
  const result = await fetchUserProfileWithNeedsOnboarding(userId);
  return result.user;
};

export const fetchUserProfileWithNeedsOnboarding = async (
  userId: string
): Promise<{ user: User; needsOnboarding: boolean }> => {
  // Offline: never hit the network — serve the last cached profile if we have it.
  if (!isOnline()) {
    const cached = await readCachedProfile(userId);
    if (cached) return cached;
    throw new Error('You appear to be offline. Connect to the internet to load your profile.');
  }

  const [usersResult, healthResult] = await Promise.all([
    supabase.from('personal_profile').select('*').eq('id', userId).maybeSingle(),
    supabase.from('health_profile').select('*').eq('id', userId).maybeSingle(),
  ]);

  if (usersResult.error) throw usersResult.error;
  if (healthResult.error) throw healthResult.error;

  if (usersResult.data == null) {
    const result = { user: minimalUserFromId(userId), needsOnboarding: true };
    void writeCachedProfile(userId, result);
    return result;
  }

  const healthData = healthResult.data as HealthProfileRow | null;
  const combined: ProfileRow = {
    ...(usersResult.data as UsersRow),
    ...(healthData ?? {}),
  };

  const user = fromRow(combined);
  const needsOnboarding = needsOnboardingCheck(healthData);

  const result = { user, needsOnboarding };
  void writeCachedProfile(userId, result);
  return result;
};

export const upsertUserProfile = async (user: User): Promise<User> => {
  return UserService.updateUserProfile(user);
};
