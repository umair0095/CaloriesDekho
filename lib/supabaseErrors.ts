/** PostgREST / Supabase errors we can treat as "feature or schema not on this project". */
export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205') return true;
  const msg = String(error.message ?? '').toLowerCase();
  return msg.includes('could not find the table') || msg.includes('schema cache');
}

export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  const msg = String(error.message ?? '').toLowerCase();
  return msg.includes('column') && msg.includes('does not exist');
}

/** Inbox / optional tables: missing schema, RLS, or empty PostgREST payloads — do not spam logs. */
export function isBenignSupabaseError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (isMissingTableError(error) || isMissingColumnError(error)) return true;
  const msg = String(error.message ?? '').trim();
  if (!msg && !error.code) return true;
  return false;
}

export function isCommunitySchemaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: string; message?: string };
  return isMissingTableError(e) || isMissingColumnError(e);
}
