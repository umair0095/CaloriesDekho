import { supabase } from './supabase';
import type { PostgrestError } from '@supabase/supabase-js';

/**
 * Insert or update personal_profile without PostgREST upsert.
 *
 * Column-level UPDATE grants exclude `id`, so `.upsert()` fails with 42501 on
 * conflict because PostgREST includes `id` in the UPDATE SET clause.
 */
export async function upsertPersonalProfileRow(
  row: Record<string, unknown> & { id: string },
): Promise<{ error: PostgrestError | null }> {
  const { id, ...updateFields } = row;

  const { data: existing, error: readError } = await supabase
    .from('personal_profile')
    .select('id')
    .eq('id', id)
    .maybeSingle();

  if (readError) return { error: readError };

  if (existing) {
    if (Object.keys(updateFields).length === 0) return { error: null };
    const { error } = await supabase.from('personal_profile').update(updateFields).eq('id', id);
    return { error };
  }

  const { error } = await supabase.from('personal_profile').insert({ id, ...updateFields });
  return { error };
}
