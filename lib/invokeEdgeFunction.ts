import { FunctionsHttpError } from '@supabase/functions-js';
import { supabase } from './supabase';
import logger from '../utils/logger';

export type EdgeFunctionName =
  | 'delete-user'
  | 'submit-feedback'
  | 'search-foods'
  | 'update-profile';

export class EdgeFunctionError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'EdgeFunctionError';
  }
}

async function readErrorMessage(response: Response | undefined, fallback: string): Promise<string> {
  if (!response) return fallback;

  try {
    const text = await response.clone().text();
    if (!text) return fallback;
    try {
      const json = JSON.parse(text) as { error?: unknown; message?: unknown };
      if (json.error != null && String(json.error).trim()) return String(json.error);
      if (json.message != null && String(json.message).trim()) return String(json.message);
    } catch {
      if (text.length <= 240) return text;
    }
  } catch {
    // ignore parse failures
  }

  return fallback;
}

/**
 * Invoke a Supabase Edge Function with the current session JWT.
 * All privileged writes and third-party API calls should use this helper.
 */
export async function invokeEdgeFunction<T>(
  name: EdgeFunctionName,
  body: Record<string, unknown>,
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new EdgeFunctionError('You are not signed in.', 401);
  }

  const { data, error, response } = await supabase.functions.invoke(name, {
    method: 'POST',
    body,
  });

  if (error) {
    const fallback =
      error instanceof FunctionsHttpError
        ? `Request to ${name} failed (${response?.status ?? 'error'})`
        : error.message || `Request to ${name} failed`;
    const message = await readErrorMessage(response, fallback);
    // A 404 means the edge function isn't deployed — callers fall back to a
    // direct write, so this is expected, not a real warning.
    if (response?.status === 404) {
      logger.info(`Edge function ${name} not deployed (404); using direct fallback`);
    } else {
      logger.warn(`Edge function ${name}:`, message, response?.status);
    }
    throw new EdgeFunctionError(message, response?.status, data ?? error);
  }

  if (data && typeof data === 'object' && 'error' in data) {
    const errMsg = String((data as { error?: unknown }).error ?? 'Request failed');
    const status = (data as { status?: number }).status;
    throw new EdgeFunctionError(errMsg, status, data);
  }

  return data as T;
}
