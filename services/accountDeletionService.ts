import { supabase } from '../lib/supabase';
import logger from '../utils/logger';

/**
 * Permanently deletes the current user's auth account (and cascaded public data)
 * via Edge Function using the service role. Deploy: `supabase functions deploy delete-user`
 */
export async function deleteUserAccount(): Promise<{ error: string | null }> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      return { error: 'You are not signed in.' };
    }

    const { data, error } = await supabase.functions.invoke('delete-user', {
      method: 'POST',
      body: {},
    });

    if (error) {
      logger.error('deleteUserAccount invoke:', error.message);
      return { error: error.message };
    }

    const payload = data as { ok?: boolean; error?: string } | null;
    if (payload && typeof payload === 'object' && payload.error) {
      return { error: payload.error };
    }
    if (payload?.ok !== true) {
      return { error: 'Account could not be deleted.' };
    }

    return { error: null };
  } catch (e) {
    logger.error('deleteUserAccount:', e);
    return { error: e instanceof Error ? e.message : 'Network error. Try again.' };
  }
}
