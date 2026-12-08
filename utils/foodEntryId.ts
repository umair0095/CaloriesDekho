import { randomUUID } from 'expo-crypto';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** New log rows use RFC4122 v4 ids so they match `daily_logs.id` (uuid) for idempotent Supabase upserts. */
export function createFoodEntryId(): string {
  return randomUUID();
}

export function isFoodEntryRemoteId(id: string): boolean {
  return UUID_V4.test(id);
}
