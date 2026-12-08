import { Platform } from 'react-native';
import { supabase } from '../supabase';
import { APP_VERSION } from '../../constants/launch';
import logger from '../../utils/logger';
import { captureException } from './sentry';
import { logFirebaseEvent } from './firebase';

const platform = Platform.OS;

/** Best-effort Supabase backup when Sentry/Firebase are unavailable or for admin SQL queries. */
export async function persistErrorReport(input: {
  refCode: string;
  context: string;
  message: string;
  stack?: string;
  userId?: string | null;
}): Promise<void> {
  try {
    const { error } = await supabase.from('error_logs').insert({
      user_id: input.userId ?? null,
      ref_code: input.refCode,
      context: input.context,
      message: input.message.slice(0, 4000),
      stack: input.stack?.slice(0, 8000) ?? null,
      app_version: APP_VERSION,
      platform,
    });
    if (error) logger.warn('persistErrorReport:', error.message);
  } catch (e) {
    logger.warn('persistErrorReport failed:', e);
  }
}

export async function persistProductEvent(input: {
  name: string;
  payload?: Record<string, unknown>;
  userId?: string | null;
}): Promise<void> {
  try {
    const { error } = await supabase.from('analytics').insert({
      user_id: input.userId ?? null,
      name: input.name,
      payload: input.payload ?? null,
    });
    if (error) logger.warn('persistProductEvent:', error.message);
  } catch (e) {
    logger.warn('persistProductEvent failed:', e);
  }
}

export function reportError(input: {
  refCode: string;
  context: string;
  message: string;
  stack?: string;
  userId?: string | null;
  error?: unknown;
}): void {
  const err =
    input.error instanceof Error
      ? input.error
      : input.error != null
        ? new Error(String(input.error))
        : new Error(input.message);

  captureException(err, {
    refCode: input.refCode,
    tags: { context: input.context },
    extra: { message: input.message },
  });

  void persistErrorReport({
    refCode: input.refCode,
    context: input.context,
    message: input.message,
    stack: input.stack ?? err.stack,
    userId: input.userId,
  });
}

export async function trackEvent(input: {
  name: string;
  payload?: Record<string, unknown>;
  userId?: string | null;
}): Promise<void> {
  const flat: Record<string, string | number> = {};
  if (input.payload) {
    for (const [k, v] of Object.entries(input.payload)) {
      if (v == null) continue;
      flat[k] = typeof v === 'number' ? v : String(v);
    }
  }
  await logFirebaseEvent(input.name, flat);
  await persistProductEvent(input);
}
