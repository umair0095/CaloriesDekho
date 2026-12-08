/**
 * Profile service – ensure profile row exists, fetch profile, onboarding status.
 */

import { supabase } from './supabase';
import { upsertPersonalProfileRow } from './personalProfileWrite';
import logger from '../utils/logger';
import { fetchUserProfileWithNeedsOnboarding } from '../services/userService';
import { isOnline } from '../services/connectivityService';
import type { User } from '../types';

export interface ProfileResult {
  user: User;
  needsOnboarding: boolean;
}

/**
 * Ensure a profile row exists for the user (e.g. after sign up).
 * Upserts id, name, phone_number, updated_at.
 *
 * NOTE: `email` is intentionally excluded — it is written server-side by the
 * handle_new_user trigger (SECURITY DEFINER) and is NOT in the client's
 * column-level INSERT grant on personal_profile.  Including it here causes
 * PostgreSQL to throw "permission denied for table personal_profile" (42501).
 */
export async function getOrCreateProfile(
  userId: string,
  email?: string | null,   // kept in signature for call-site compat; not written to DB
  name?: string | null,
  phoneNumber?: string | null
): Promise<void> {
  // Offline: skip the row-ensuring writes. The row already exists for returning
  // users, and we must not make network calls while offline.
  if (!isOnline()) return;
  const row: { id: string; name: string | null; updated_at: string; phone_number?: string } = {
    id: userId,
    name: name ?? null,
    updated_at: new Date().toISOString(),
  };
  if (phoneNumber != null && phoneNumber.trim() !== '') {
    row.phone_number = phoneNumber.trim();
  }
  const [ppResult, hpResult] = await Promise.all([
    upsertPersonalProfileRow(row),
    supabase.from('health_profile').upsert({ id: userId }, { onConflict: 'id' }),
  ]);
  if (ppResult.error) {
    logger.error('getOrCreateProfile personal_profile error:', ppResult.error.message);
    throw ppResult.error;
  }
  if (hpResult.error) {
    logger.error('getOrCreateProfile health_profile error:', hpResult.error.message);
    throw hpResult.error;
  }
}

/**
 * Fetch profile and whether user has completed onboarding.
 * Onboarding is considered complete when age, sex, height, weight, goal are set.
 */
export async function getProfile(userId: string): Promise<ProfileResult> {
  return fetchUserProfileWithNeedsOnboarding(userId);
}
