import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { requireUser } from '../_shared/auth.ts';
import {
  badRequest,
  jsonResponse,
  methodNotAllowed,
  optionsResponse,
  serverError,
} from '../_shared/http.ts';
import { validateProfileBody, type ValidatedProfilePatch } from '../_shared/validate.ts';

function personalRow(userId: string, patch: ValidatedProfilePatch, now: string) {
  const row: Record<string, unknown> = { id: userId, updated_at: now };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.phoneNumber !== undefined) row.phone_number = patch.phoneNumber;
  if (patch.signupPromoCode !== undefined) row.signup_promo_code = patch.signupPromoCode;
  return row;
}

function healthRow(userId: string, patch: ValidatedProfilePatch, now: string) {
  const row: Record<string, unknown> = { id: userId, updated_at: now };
  if (patch.age !== undefined) row.age = patch.age;
  if (patch.sex !== undefined) row.sex = patch.sex;
  if (patch.height !== undefined) row.height_cm = patch.height;
  if (patch.weight !== undefined) row.weight_kg = patch.weight;
  if (patch.bodyFatPercent !== undefined) row.body_fat_percent = patch.bodyFatPercent;
  if (patch.targetWeight !== undefined) row.target_weight_kg = patch.targetWeight;
  if (patch.startWeightKg !== undefined) row.start_weight_kg = patch.startWeightKg;
  if (patch.stepsPerWeek !== undefined) row.steps_per_week = patch.stepsPerWeek;
  if (patch.gymHoursPerWeek !== undefined) row.gym_hours_per_week = patch.gymHoursPerWeek;
  if (patch.goal !== undefined) row.goal = patch.goal;
  if (patch.bmr !== undefined) row.bmr = patch.bmr;
  if (patch.tdee !== undefined) row.tdee = patch.tdee;
  if (patch.dailyCalories !== undefined) row.daily_calories = patch.dailyCalories;
  if (patch.proteinTarget !== undefined) row.protein_target = patch.proteinTarget;
  if (patch.carbsTarget !== undefined) row.carbs_target = patch.carbsTarget;
  if (patch.fatTarget !== undefined) row.fat_target = patch.fatTarget;
  return row;
}

function isPersonalPatch(patch: ValidatedProfilePatch): boolean {
  return (
    patch.name !== undefined ||
    patch.phoneNumber !== undefined ||
    patch.signupPromoCode !== undefined
  );
}

function isHealthPatch(patch: ValidatedProfilePatch): boolean {
  return (
    patch.age !== undefined ||
    patch.sex !== undefined ||
    patch.height !== undefined ||
    patch.weight !== undefined ||
    patch.bodyFatPercent !== undefined ||
    patch.targetWeight !== undefined ||
    patch.startWeightKg !== undefined ||
    patch.stepsPerWeek !== undefined ||
    patch.gymHoursPerWeek !== undefined ||
    patch.goal !== undefined ||
    patch.bmr !== undefined ||
    patch.tdee !== undefined ||
    patch.dailyCalories !== undefined ||
    patch.proteinTarget !== undefined ||
    patch.carbsTarget !== undefined ||
    patch.fatTarget !== undefined
  );
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return optionsResponse();
  if (req.method !== 'POST') return methodNotAllowed();

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest('Invalid JSON body');
  }

  const validated = validateProfileBody(body);
  if (typeof validated === 'string') return badRequest(validated);

  const now = new Date().toISOString();
  const userId = auth.user.id;

  if (isPersonalPatch(validated)) {
    const { error } = await auth.client
      .from('personal_profile')
      .upsert(personalRow(userId, validated, now), { onConflict: 'id' });
    if (error) {
      console.error('update-profile personal:', error.message);
      return serverError('Could not update profile');
    }
  }

  if (isHealthPatch(validated)) {
    const { error } = await auth.client
      .from('health_profile')
      .upsert(healthRow(userId, validated, now), { onConflict: 'id' });
    if (error) {
      console.error('update-profile health:', error.message);
      return serverError('Could not update health profile');
    }
  }

  return jsonResponse({ ok: true });
});
