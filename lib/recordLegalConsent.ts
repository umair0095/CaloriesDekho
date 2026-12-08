import { supabase } from './supabase';
import { LEGAL_VERSION } from '../constants/legalContent';
import logger from '../utils/logger';

/** Persist GDPR Art. 9 health-data consent + Terms acceptance timestamp on the profile. */
export async function recordLegalConsent(userId: string): Promise<void> {
  const now = new Date().toISOString();
  const { data, error: readErr } = await supabase
    .from('personal_profile')
    .select('preferences')
    .eq('id', userId)
    .maybeSingle();

  if (readErr) {
    logger.warn('recordLegalConsent read:', readErr.message);
    return;
  }

  const existing =
    data?.preferences && typeof data.preferences === 'object' && !Array.isArray(data.preferences)
      ? (data.preferences as Record<string, unknown>)
      : {};

  const { error } = await supabase
    .from('personal_profile')
    .update({
      preferences: {
        ...existing,
        legalVersion: LEGAL_VERSION,
        legalConsentAt: now,
        healthDataConsentAt: now,
      },
      updated_at: now,
    })
    .eq('id', userId);

  if (error) logger.warn('recordLegalConsent update:', error.message);
}
