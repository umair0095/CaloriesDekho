import type { Food } from '../types';
import { getDishCategoryTag } from '../utils/dishCategory';
import { getPairingQueries, shouldShowPairings, type DishPairingQuery } from '../utils/dishPairings';
import { scoreNameMatch } from '../utils/foodSearchUtils';
import { SupabaseFoodService } from './supabaseFoodService';

export interface DishPairingSuggestion {
  food: Food;
  label: string;
  defaultGrams: number;
}

/**
 * Load side-dish suggestions for a main dish (e.g. curry → roti).
 */
export async function loadDishPairingSuggestions(
  food: Food,
  max = 3,
): Promise<DishPairingSuggestion[]> {
  const category = getDishCategoryTag(food);
  if (!shouldShowPairings(food.name, category)) return [];

  const queries = getPairingQueries(category).slice(0, max);
  const suggestions: DishPairingSuggestion[] = [];
  const seen = new Set<string>([food.id]);

  for (const q of queries) {
    const results = await SupabaseFoodService.searchFoods(q.search, 8);
    const best = pickBestPairingMatch(results, q, food.id);
    if (!best || seen.has(best.id)) continue;
    seen.add(best.id);
    suggestions.push({
      food: best,
      label: q.label,
      defaultGrams: defaultGramsForFood(best, q.defaultGrams),
    });
  }

  return suggestions;
}

function pickBestPairingMatch(results: Food[], query: DishPairingQuery, excludeId: string): Food | null {
  const lower = query.search.toLowerCase();
  let best: Food | null = null;
  let bestScore = -1;

  for (const f of results) {
    if (f.id === excludeId) continue;
    const name = (f.name || '').toLowerCase();
    if (!name.includes(lower) && scoreNameMatch(f.name, lower) < 40) continue;
    const score = scoreNameMatch(f.name, lower) + (name.startsWith(lower) ? 20 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return best;
}

function defaultGramsForFood(food: Food, fallback: number): number {
  const serving = food.servings?.[0]?.grams ?? food.servingSize;
  if (serving && serving > 0 && serving < 500) return Math.round(serving);
  return fallback;
}
