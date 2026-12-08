/**
 * Unit tests for NutritionTargetsService.
 * Mocks Supabase; verifies getTargets / upsertTargets shape and PGRST handling.
 */

import { NutritionTargetsService } from '../nutritionTargetsService';

let selectSingleRes: { data: unknown; error: { code: string } | null } = { data: null, error: null };
let upsertSelectSingleRes: { data: unknown; error: { code: string } | null } = { data: null, error: null };

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => Promise.resolve(selectSingleRes),
        }),
      }),
      upsert: () => ({
        select: () => ({
          single: () => Promise.resolve(upsertSelectSingleRes),
        }),
      }),
    }),
  },
}));

beforeEach(() => {
  selectSingleRes = { data: null, error: null };
  upsertSelectSingleRes = { data: null, error: null };
});

describe('NutritionTargetsService', () => {
  const userId = 'user-123';
  const row = {
    id: userId,
    daily_calories: 2000,
    protein_target: 150,
    carbs_target: 200,
    fat_target: 70,
    target_weight_kg: 80,
    updated_at: '2025-01-20T12:00:00Z',
  };

  it('getTargets returns null when no row (PGRST116)', async () => {
    selectSingleRes = { data: null, error: { code: 'PGRST116' } };
    const r = await NutritionTargetsService.getTargets(userId);
    expect(r).toBeNull();
  });

  it('getTargets returns null when table missing (PGRST205)', async () => {
    selectSingleRes = { data: null, error: { code: 'PGRST205' } };
    const r = await NutritionTargetsService.getTargets(userId);
    expect(r).toBeNull();
  });

  it('getTargets returns NutritionTargets when row exists', async () => {
    selectSingleRes = { data: row, error: null };
    const r = await NutritionTargetsService.getTargets(userId);
    expect(r).not.toBeNull();
    expect(r!.userId).toBe(userId);
    expect(r!.calorieTarget).toBe(2000);
    expect(r!.proteinTarget).toBe(150);
    expect(r!.carbsTarget).toBe(200);
    expect(r!.fatTarget).toBe(70);
    expect(r!.goalWeight).toBe(80);
    expect(r!.weightUnit).toBe('kg');
    expect(r!.updatedAt).toBe('2025-01-20T12:00:00Z');
  });

  it('upsertTargets returns null when table missing (PGRST205)', async () => {
    upsertSelectSingleRes = { data: null, error: { code: 'PGRST205' } };
    const r = await NutritionTargetsService.upsertTargets(userId, {
      calorieTarget: 2000,
      proteinTarget: 150,
      carbsTarget: 200,
      fatTarget: 70,
      goalWeight: 80,
    });
    expect(r).toBeNull();
  });

  it('upsertTargets returns NutritionTargets on success', async () => {
    upsertSelectSingleRes = { data: row, error: null };
    const r = await NutritionTargetsService.upsertTargets(userId, {
      calorieTarget: 2000,
      proteinTarget: 150,
      carbsTarget: 200,
      fatTarget: 70,
      goalWeight: 80,
    });
    expect(r).not.toBeNull();
    expect(r!.userId).toBe(userId);
    expect(r!.calorieTarget).toBe(2000);
    expect(r!.goalWeight).toBe(80);
  });
});
