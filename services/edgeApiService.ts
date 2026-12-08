/**
 * Client API layer — routes privileged operations through Supabase Edge Functions
 * with server-side validation. Direct Supabase reads (RLS) remain on the client.
 */

import type { User } from '../types';
import type { RequestTypeOption } from '../types';
import { EdgeFunctionError, invokeEdgeFunction } from '../lib/invokeEdgeFunction';
import { sanitizeProfileForServer } from '../lib/sanitizeProfileForServer';
import { SupabaseFoodService, type SupabaseFood } from './supabaseFoodService';
import type { Food } from '../types';
export async function submitFeedbackViaEdge(input: {
  requestType: RequestTypeOption;
  subject: string;
  message: string;
}): Promise<{ error: Error | null }> {
  try {
    await invokeEdgeFunction<{ ok: boolean }>('submit-feedback', {
      requestType: input.requestType,
      subject: input.subject,
      message: input.message,
    });
    return { error: null };
  } catch (e) {
    const msg = e instanceof EdgeFunctionError ? e.message : 'Could not submit feedback';
    return { error: new Error(msg) };
  }
}

export async function searchFoodsFuzzyViaEdge(
  query: string,
  limit: number,
): Promise<Food[]> {
  const data = await invokeEdgeFunction<{ foods: SupabaseFood[] }>('search-foods', {
    query,
    limit,
  });
  const rows = Array.isArray(data?.foods) ? data.foods : [];
  return rows.map((row) => SupabaseFoodService.toAppFood(row));
}

function userToProfilePayload(u: User): Record<string, unknown> {
  return {
    name: u.name,
    phoneNumber: u.phoneNumber ?? null,
    age: u.age,
    sex: u.sex,
    height: u.height,
    weight: u.weight,
    bodyFatPercent: u.bodyFatPercent ?? null,
    targetWeight: u.targetWeight ?? null,
    startWeightKg: u.startWeightKg ?? null,
    stepsPerWeek: u.stepsPerWeek,
    gymHoursPerWeek: u.gymHoursPerWeek,
    goal: u.goal,
    bmr: u.bmr,
    tdee: u.tdee,
    dailyCalories: u.dailyCalories,
    proteinTarget: u.proteinTarget,
    carbsTarget: u.carbsTarget,
    fatTarget: u.fatTarget,
  };
}

export async function updateProfileViaEdge(u: User): Promise<void> {
  const safe = sanitizeProfileForServer(u);
  await invokeEdgeFunction<{ ok: boolean }>('update-profile', userToProfilePayload(safe));
}

