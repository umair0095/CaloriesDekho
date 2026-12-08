/**
 * Unified retrieval for "log via text" — single `food_database` catalog.
 */

import { Food } from '../types';
import logger from '../utils/logger';
import { sanitizeSearchQuery } from '../utils/sanitize';
import { VALIDATION } from '../constants/validation';
import { expandQueryTerms, normalizeQuery } from '../utils/foodAliases';
import { rankFoodMatch, scoreNameMatch, stripSearchNoise } from '../utils/foodSearchUtils';
import { SupabaseFoodService } from './supabaseFoodService';
import { searchFoodsFuzzyViaEdge } from './edgeApiService';

async function fetchFuzzyRpcFallback(trimmed: string, perSource: number): Promise<Food[]> {
  try {
    return await searchFoodsFuzzyViaEdge(trimmed, perSource);
  } catch (e) {
    logger.error('textLogFoodSearch fetchFuzzyRpcFallback:', e);
    return [];
  }
}

async function buildTokenSuggestions(stripped: string, suggestionCap: number): Promise<Food[]> {
  const norm = normalizeQuery(stripped);
  const tokens = [
    ...new Set([
      ...norm.split(/\s+/).filter((w) => w.length >= 2),
      ...expandQueryTerms(stripped).filter((t) => t.length >= 2),
    ]),
  ];
  const byLength = [...tokens].sort((a, b) => b.length - a.length);
  const unique = new Map<string, Food>();

  for (const token of byLength) {
    const chunk = await SupabaseFoodService.searchFoods(token, 12);
    for (const f of chunk) {
      if (!unique.has(f.id)) unique.set(f.id, f);
    }
    if (unique.size >= suggestionCap * 2) break;
  }

  const list = [...unique.values()];
  list.sort((a, b) => {
    const sa = scoreNameMatch(a.name, norm);
    const sb = scoreNameMatch(b.name, norm);
    if (sa !== sb) return sa - sb;
    return a.name.localeCompare(b.name);
  });
  return list.slice(0, suggestionCap);
}

export async function searchFoodsForTextLogWithFallback(
  query: string,
  limit = 15,
  suggestionCap = 8,
): Promise<{ matches: Food[]; suggestions: Food[] }> {
  const stripped = stripSearchNoise(sanitizeSearchQuery(query, VALIDATION.searchQuery.maxLength));
  if (!stripped) return { matches: [], suggestions: [] };

  const fetchLimit = Math.max(limit * 4, 80);
  let merged = await SupabaseFoodService.searchFoods(stripped, fetchLimit);
  merged = merged
    .map((f) => ({ food: f, rank: rankFoodMatch(f, stripped) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.food.name.localeCompare(b.food.name)))
    .map((s) => s.food)
    .slice(0, limit);

  if (merged.length === 0) {
    merged = await fetchFuzzyRpcFallback(stripped, Math.max(limit * 2, 24));
    merged = merged.slice(0, limit);
  }

  if (merged.length > 0) {
    return { matches: merged, suggestions: [] };
  }

  const suggestions = await buildTokenSuggestions(stripped, suggestionCap);
  return { matches: [], suggestions };
}
