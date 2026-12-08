/**
 * foodSearchUtils.ts
 *
 * Shared search scoring and query-building utilities used by both
 * SupabaseFoodService (unified food_database catalog).
 */

import type { Food } from '../types';
import { expandQueryTerms, normalizeQuery } from './foodAliases';

/** Low-signal words stripped from free-text food queries (text log + search). */
const SEARCH_NOISE_WORDS = new Set([
  'a', 'an', 'the', 'some', 'any', 'little', 'bit', 'of', 'my', 'our', 'today',
  'fresh', 'homemade', 'home', 'made', 'plain', 'simple', 'extra', 'maybe',
]);

/**
 * Removes common filler words so ILIKE / ranking focus on dish tokens.
 * If everything would be removed, returns the original trimmed string.
 */
export function stripSearchNoise(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const norm = normalizeQuery(trimmed);
  const kept = norm.split(/\s+/).filter((w) => w.length > 0 && !SEARCH_NOISE_WORDS.has(w));
  const out = kept.join(' ').trim();
  return out || trimmed;
}

// ─── Scoring ─────────────────────────────────────────────────────────────────

/**
 * Score how well a food name matches a query.
 * Lower score = better match (so results can be sorted ascending).
 *
 * Returns a numeric rank:
 *   0   exact name match
 *   1   name starts with full query
 *   2   all query tokens are name-word-level matches
 *   3   all query tokens present anywhere in name
 *   4   name starts with first query token AND other tokens present
 *   5   first query token starts with a name word (or vice-versa)
 *   6   some tokens present in main English portion of name
 *   7   tokens found in parenthetical part (Urdu side – still valid but deprioritized)
 *   8   any substring match
 *   9   no meaningful match (should not be returned, but safety fallback)
 */
export function scoreNameMatch(name: string, rawQuery: string): number {
  const normName  = normalizeQuery(name);
  const normQuery = normalizeQuery(rawQuery);

  if (!normName || !normQuery) return 9;

  // Split name into "main" part and "parenthetical" part
  // e.g. "Okra (Bhindi), Raw" → main = "okra  raw", paren = "bhindi"
  const parenMatch  = name.match(/\(([^)]+)\)/g);
  const parenText   = parenMatch ? parenMatch.map(p => p.replace(/[()]/g, '').toLowerCase()).join(' ') : '';
  const mainText    = normName.replace(/\([^)]+\)/g, '').replace(/\s+/g, ' ').trim();

  // Hyphen must be first/last or escaped — `/-(` is parsed as an invalid range.
  const nameTokens = normName.split(/[\s,/()-]+/).filter((w) => w.length >= 1);
  const queryTokens = normQuery.split(/\s+/).filter(w => w.length >= 1);

  // 0 — exact full match
  if (normName === normQuery || mainText === normQuery) return 0;

  // 1 — name starts with full query
  if (normName.startsWith(normQuery) || mainText.startsWith(normQuery)) return 1;

  // 2 — every query token is an exact word boundary match in the main text
  const allExactWord = queryTokens.length > 0 && queryTokens.every(qt =>
    nameTokens.some(nt => nt === qt)
  );
  if (allExactWord) return 2;

  // 3 — every query token is present as a substring of the main text
  const allInMain = queryTokens.length > 0 && queryTokens.every(qt => mainText.includes(qt));
  if (allInMain) return 3;

  // 4 — name starts with first query token AND all others are present
  const firstToken = queryTokens[0];
  const restTokens = queryTokens.slice(1);
  if (
    (normName.startsWith(firstToken) || mainText.startsWith(firstToken)) &&
    restTokens.every(qt => normName.includes(qt))
  ) return 4;

  // 5 — main text starts with first token, or any name token starts with first token
  if (
    mainText.startsWith(firstToken) ||
    nameTokens.some(nt => nt.startsWith(firstToken))
  ) return 5;

  // 6 — most (>= half) of the query tokens found in main text
  const mainMatchCount = queryTokens.filter(qt => mainText.includes(qt)).length;
  if (mainMatchCount > 0 && mainMatchCount >= Math.ceil(queryTokens.length / 2)) return 6;

  // 7 — tokens found in parenthetical (Urdu name side)
  if (parenText) {
    const parenMatchCount = queryTokens.filter(qt => parenText.includes(qt)).length;
    if (parenMatchCount > 0) return 7;
  }

  // 8 — any substring match in the full normalized name
  if (normName.includes(normQuery) || queryTokens.some(qt => normName.includes(qt))) return 8;

  return 9;
}

/**
 * Same ranking signals as SupabaseFoodService.rankSearchMatch but for app `Food` rows
 * (used when merging generic_foods with recipe tables for text log).
 */
export function rankFoodMatch(food: Food, rawQuery: string): number {
  const nameScore = scoreNameMatch(food.name || '', rawQuery);
  if (nameScore < 8) return nameScore;

  const norm = normalizeQuery(rawQuery);
  const cb = normalizeQuery(food.cookedBy || food.brand || '');
  const cs = normalizeQuery(food.cookingStyle || '');
  const ft = normalizeQuery(food.foodType || '');
  const words = norm.split(' ').filter(Boolean);

  const cbMatch =
    (cb && cb.includes(norm)) ||
    (words.length > 0 && words.every((q) => cb.includes(q)));
  const csMatch =
    (cs && cs.includes(norm)) ||
    (words.length > 0 && words.every((q) => cs.includes(q)));

  if (cbMatch) return 7;
  if (csMatch) return 8;
  const ftMatch =
    (ft && ft.includes(norm)) ||
    (words.length > 0 && words.every((q) => ft.includes(q)));
  if (ftMatch) return 8;
  return 9;
}

/**
 * Build the set of ILIKE search patterns from a raw query.
 *
 * Returns an array of unique %pattern% strings ready to use in Supabase
 * `.or()` / `.ilike()` calls.
 *
 * The first element is always the raw query itself; subsequent elements come
 * from alias expansion.
 */
export function buildSearchPatterns(rawQuery: string): string[] {
  const terms = expandQueryTerms(rawQuery);
  const unique = new Set<string>();
  for (const t of terms) {
    const trimmed = t.trim();
    if (trimmed) unique.add(`%${trimmed}%`);
  }
  return [...unique];
}

/**
 * Build an `.or()` filter string for a single column against many patterns.
 * e.g. buildOrFilter('name', ['%chicken%', '%murgh%'])
 *   → "name.ilike.%chicken%,name.ilike.%murgh%"
 */
export function buildOrFilter(column: string, patterns: string[]): string {
  return patterns.map(p => `${column}.ilike.${p}`).join(',');
}

/**
 * Merge and deduplicate two arrays of records that share an `id` field,
 * keeping the first occurrence.
 */
export function mergeById<T extends { id: string }>(a: T[], b: T[]): T[] {
  const seen = new Map<string, T>();
  for (const item of [...a, ...b]) {
    if (item?.id && !seen.has(item.id)) seen.set(item.id, item);
  }
  return [...seen.values()];
}
