import { supabase } from './supabase';
import { isMissingTableError } from './supabaseErrors';

/**
 * Deployments may use `tips` + `mythbusters` + `trending` (production) or
 * `tips_content` + `mythbusters_content` + `featured_content` (setup.sql).
 * Only cache table names that respond successfully to a probe query.
 */
let cachedTips: 'tips' | 'tips_content' | null = null;
let cachedMyths: 'mythbusters' | 'myths' | 'mythbusters_content' | null = null;
let cachedFeatured: 'trending' | 'featured_content' | null = null;
let resolving: Promise<void> | null = null;

async function probeTableExists(tableName: string): Promise<boolean> {
  const { error } = await supabase.from(tableName).select('id').limit(1);
  if (!error) return true;
  if (isMissingTableError(error)) return false;
  // Auth / RLS / network: try the next candidate instead of pinning a broken name.
  return false;
}

async function probeFirstExisting<T extends string>(candidates: readonly T[]): Promise<T | null> {
  for (const name of candidates) {
    if (await probeTableExists(name)) return name;
  }
  return null;
}

async function ensureCommunityTablesResolved(force = false): Promise<void> {
  if (!force && cachedTips && cachedMyths && cachedFeatured) return;
  if (resolving) {
    await resolving;
    if (!force && cachedTips && cachedMyths && cachedFeatured) return;
  }

  resolving = (async () => {
    const [tips, myths, featured] = await Promise.all([
      probeFirstExisting(['tips', 'tips_content'] as const),
      probeFirstExisting(['mythbusters', 'myths', 'mythbusters_content'] as const),
      probeFirstExisting(['trending', 'featured_content'] as const),
    ]);
    cachedTips = tips ?? 'tips';
    cachedMyths = myths ?? 'mythbusters';
    cachedFeatured = featured ?? 'trending';
  })();

  try {
    await resolving;
  } finally {
    resolving = null;
  }
}

export function resetCommunityTableCache(): void {
  cachedTips = null;
  cachedMyths = null;
  cachedFeatured = null;
  resolving = null;
}

export async function getTipsTableName(): Promise<'tips' | 'tips_content'> {
  await ensureCommunityTablesResolved();
  return cachedTips!;
}

export async function getMythsTableName(): Promise<'mythbusters' | 'myths' | 'mythbusters_content'> {
  await ensureCommunityTablesResolved();
  return cachedMyths!;
}

export async function getFeaturedTableName(): Promise<'trending' | 'featured_content'> {
  await ensureCommunityTablesResolved();
  return cachedFeatured!;
}

/** Re-probe after a PGRST205 on a previously cached table name. */
export async function refreshCommunityTableCache(): Promise<void> {
  resetCommunityTableCache();
  await ensureCommunityTablesResolved(true);
}
