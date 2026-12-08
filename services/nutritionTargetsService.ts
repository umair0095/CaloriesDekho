/**
 * NutritionTargetsService – GET/PUT nutrition targets via `health_profile`.
 * Per-user daily targets (calories, macros) and goal weight.
 */

import { supabase } from '../lib/supabase';

const TABLE = 'health_profile';

export interface NutritionTargets {
  userId: string;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  goalWeight: number | null;
  weightUnit: 'kg' | 'lb';
  updatedAt: string;
}

function fromRow(r: Record<string, unknown>): NutritionTargets {
  return {
    userId: r.id as string,
    calorieTarget: Number(r.daily_calories) || 0,
    proteinTarget: Number(r.protein_target) || 0,
    carbsTarget: Number(r.carbs_target) || 0,
    fatTarget: Number(r.fat_target) || 0,
    goalWeight: r.target_weight_kg != null ? Number(r.target_weight_kg) : null,
    weightUnit: 'kg',
    updatedAt: (r.updated_at as string) || new Date().toISOString(),
  };
}

export const NutritionTargetsService = {
  async getTargets(userId: string): Promise<NutritionTargets | null> {
    try {
      const { data, error } = await supabase
        .from(TABLE)
        .select('id, daily_calories, protein_target, carbs_target, fat_target, target_weight_kg, updated_at')
        .eq('id', userId)
        .single();

      if ((error as any)?.code === 'PGRST205') return null;
      if (error) {
        if ((error as any)?.code === 'PGRST116') return null;
        throw error;
      }
      return data ? fromRow(data as Record<string, unknown>) : null;
    } catch (e) {
      if ((e as any)?.code === 'PGRST205') return null;
      throw e;
    }
  },

  async upsertTargets(
    userId: string,
    updates: Partial<Omit<NutritionTargets, 'userId' | 'updatedAt' | 'weightUnit'>>
  ): Promise<NutritionTargets | null> {
    try {
      const row: Record<string, unknown> = {
        id: userId,
        updated_at: new Date().toISOString(),
      };
      if (updates.calorieTarget !== undefined) row.daily_calories = updates.calorieTarget;
      if (updates.proteinTarget !== undefined) row.protein_target = updates.proteinTarget;
      if (updates.carbsTarget !== undefined) row.carbs_target = updates.carbsTarget;
      if (updates.fatTarget !== undefined) row.fat_target = updates.fatTarget;
      if (updates.goalWeight !== undefined) row.target_weight_kg = updates.goalWeight;

      const { data, error } = await supabase
        .from(TABLE)
        .upsert(row, { onConflict: 'id' })
        .select()
        .single();

      if ((error as any)?.code === 'PGRST205') return null;
      if (error) throw error;
      return data ? fromRow(data as Record<string, unknown>) : null;
    } catch (e) {
      if ((e as any)?.code === 'PGRST205') return null;
      throw e;
    }
  },
};
