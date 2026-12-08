import { supabase } from '../lib/supabase';
import { Food } from '../types';
import logger from '../utils/logger';
import { isOnline } from './connectivityService';
import { nutritionNumber, normalizeMacroRow } from '../utils/nutritionNumbers';
import { buildSearchPatterns, buildOrFilter, scoreNameMatch, stripSearchNoise, mergeById } from '../utils/foodSearchUtils';
import { normalizeQuery, expandQueryTerms } from '../utils/foodAliases';

const TABLE = 'food_database' as const;

export interface SupabaseFood {
  id: string;
  name: string;
  cooking_style: string | null;
  cooked_by: string | null;
  calories_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fats_100g: number;
  tags: string | null;
  url: string | null;
  description: string | null;
  calories_serving: number | null;
  protein_serving: number | null;
  carbs_serving: number | null;
  fats_serving: number | null;
  fiber_100g?: number | null;
  fiber_serving?: number | null;
  serving_desc: string | null;
  serving_size: number | null;
  serving_weight_g?: number | null;
  food_type?: string | null;
  category_tag?: string | null;
  aliases?: string | null;
  ingredients?: unknown[] | string | null;
  recipe_url?: string | null;
  youtube_url?: string | null;
  serving_quantity_grams?: number | null;
  source_file?: string | null;
  external_id?: string | null;
  similarity_score?: number | null;
}

export class SupabaseFoodService {
  static toAppFood(supabaseFood: SupabaseFood): Food {
    return this.transformFood(supabaseFood);
  }

  private static buildTags(supabaseFood: SupabaseFood): string[] {
    const out: string[] = [];
    const tag = (supabaseFood.category_tag || supabaseFood.tags || '').trim();
    if (tag) {
      for (const t of tag.split(/[,|]/)) {
        const bit = t.trim();
        if (bit) out.push(bit);
      }
    }
    return out;
  }

  private static transformFood(supabaseFood: SupabaseFood): Food {
    const per100 = normalizeMacroRow({
      calories: supabaseFood.calories_100g,
      protein: supabaseFood.protein_100g,
      carbs: supabaseFood.carbs_100g,
      fat: supabaseFood.fats_100g,
      fiber: supabaseFood.fiber_100g,
    });

    const hasAnyPer100Macro = [per100.calories, per100.protein, per100.carbs, per100.fat].some((v) => v > 0);

    const servingNutritionRow = normalizeMacroRow({
      calories: supabaseFood.calories_serving,
      protein: supabaseFood.protein_serving,
      carbs: supabaseFood.carbs_serving,
      fat: supabaseFood.fats_serving,
      fiber: supabaseFood.fiber_serving,
    });

    const hasMeaningfulServingMacros = [
      servingNutritionRow.calories,
      servingNutritionRow.protein,
      servingNutritionRow.carbs,
      servingNutritionRow.fat,
    ].some((v) => v > 0);

    const servingSizeGrams = nutritionNumber(supabaseFood.serving_size ?? supabaseFood.serving_weight_g);
    const servingQuantityGrams = nutritionNumber(supabaseFood.serving_quantity_grams);
    const servingDescTrim = (supabaseFood.serving_desc && String(supabaseFood.serving_desc).trim()) || '';
    const recipeUrl =
      supabaseFood.recipe_url || (supabaseFood.url && !/youtu/i.test(supabaseFood.url) ? supabaseFood.url : undefined);
    const youtubeUrl =
      supabaseFood.youtube_url || (supabaseFood.url && /youtu/i.test(supabaseFood.url) ? supabaseFood.url : undefined);
    const ingredients = Array.isArray(supabaseFood.ingredients)
      ? supabaseFood.ingredients
      : typeof supabaseFood.ingredients === 'string'
        ? this.safeParseIngredients(supabaseFood.ingredients)
        : undefined;

    const hasServingStructure =
      hasMeaningfulServingMacros ||
      servingSizeGrams > 0 ||
      (!hasAnyPer100Macro && servingDescTrim.length > 0);

    const servingGramsInEntry = servingSizeGrams > 0 ? servingSizeGrams : 100;

    const servingEntry = hasServingStructure
      ? [
          {
            name: 'Serving',
            grams: servingGramsInEntry,
            description:
              supabaseFood.serving_desc ||
              (servingSizeGrams > 0 ? `1 serving = ${servingSizeGrams}g` : undefined),
            nutrition: hasMeaningfulServingMacros
              ? {
                  calories: servingNutritionRow.calories,
                  protein: servingNutritionRow.protein,
                  carbs: servingNutritionRow.carbs,
                  fat: servingNutritionRow.fat,
                  fiber: servingNutritionRow.fiber,
                }
              : undefined,
          },
        ]
      : [];

    const syntheticServingSize =
      !hasAnyPer100Macro && hasServingStructure && !hasMeaningfulServingMacros
        ? servingGramsInEntry
        : undefined;

    return {
      id: supabaseFood.id,
      name: supabaseFood.name,
      description: supabaseFood.description || '',
      category: supabaseFood.cooking_style || 'General',
      tags: this.buildTags(supabaseFood),
      aliases: supabaseFood.aliases
        ? supabaseFood.aliases.split(/[,|]/).map((a) => a.trim()).filter(Boolean)
        : [],
      nutrition: {
        calories: per100.calories,
        protein: per100.protein,
        carbs: per100.carbs,
        fat: per100.fat,
        fiber: per100.fiber,
      },
      servingSize:
        servingSizeGrams > 0 ? servingSizeGrams : servingQuantityGrams > 0 ? servingQuantityGrams : syntheticServingSize,
      servingDescription: supabaseFood.serving_desc || undefined,
      foodType: supabaseFood.food_type || supabaseFood.category_tag || undefined,
      ingredients,
      cookingStyle: supabaseFood.cooking_style || undefined,
      cookedBy: supabaseFood.cooked_by || undefined,
      recipeUrl,
      sourceUrl: recipeUrl || supabaseFood.url || undefined,
      defaultPieceGrams: 100,
      servings: servingEntry,
      youtubeLink: youtubeUrl,
      brand: supabaseFood.cooked_by || undefined,
    };
  }

  private static safeParseIngredients(value: string): unknown[] | undefined {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private static async searchTable(
    normalized: string,
    expandedLimit: number,
  ): Promise<SupabaseFood[]> {
    if (!isOnline()) return [];
    const namePatterns = buildSearchPatterns(normalized);
    const nameOrFilter = buildOrFilter('name', namePatterns);
    const metaPatterns = namePatterns.slice(0, 2);
    const metaFilters = [
      buildOrFilter('cooked_by', metaPatterns),
      buildOrFilter('food_type', metaPatterns),
    ];
    const metaOrFilter = metaFilters.join(',');

    const { data: byName, error: nameError } = await supabase
      .from(TABLE)
      .select('*')
      .or(nameOrFilter)
      .limit(expandedLimit);

    if (nameError) logger.error('searchTable name error:', nameError);

    const { data: byMeta, error: metaError } = await supabase
      .from(TABLE)
      .select('*')
      .or(metaOrFilter)
      .limit(expandedLimit);

    if (metaError) logger.error('searchTable meta error:', metaError);

    const seen = new Set<string>();
    const out: SupabaseFood[] = [];
    for (const row of [...((byName as SupabaseFood[]) ?? []), ...((byMeta as SupabaseFood[]) ?? [])]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      out.push(row);
    }
    return out;
  }

  /**
   * Trigram-based fuzzy search via the `fuzzy_search_food_database` RPC.
   * Catches typos / phonetic misspellings (e.g. "biryni", "haleeem", "nihary")
   * that plain ILIKE substring matching misses entirely, by ranking on
   * pg_trgm `similarity()` across name, cooking_style, cooked_by, food_type
   * and category_tag.
   */
  private static async searchTableFuzzy(query: string, limit: number): Promise<SupabaseFood[]> {
    if (!isOnline()) return [];
    const q = query.trim();
    if (!q) return [];
    try {
      const { data, error } = await supabase.rpc('fuzzy_search_food_database', { q, lim: limit });
      if (error) {
        logger.error('searchTableFuzzy error:', error);
        return [];
      }
      return ((data as SupabaseFood[]) ?? []).filter((row) => (row.similarity_score ?? 0) >= 0.2);
    } catch (error) {
      logger.error('Error in searchTableFuzzy:', error);
      return [];
    }
  }

  private static async searchTableStrictAnd(tokens: string[], expandedLimit: number): Promise<SupabaseFood[]> {
    if (!isOnline()) return [];
    const effective = tokens.map((t) => normalizeQuery(t)).filter((t) => t.length >= 2);
    if (effective.length < 2) return [];

    let q = supabase.from(TABLE).select('*');
    for (const t of effective) {
      q = q.ilike('name', `%${t}%`);
    }
    const { data, error } = await q.limit(expandedLimit);
    if (error) {
      logger.error('searchTableStrictAnd error:', error);
      return [];
    }
    return (data as SupabaseFood[]) ?? [];
  }

  private static rankSearchMatch(food: SupabaseFood, rawQuery: string): number {
    const nameScore = scoreNameMatch(food.name || '', rawQuery);
    if (nameScore < 8) return nameScore;

    const norm = normalizeQuery(rawQuery);
    const cb = normalizeQuery(food.cooked_by || '');
    const cs = normalizeQuery(food.cooking_style || '');
    const ft = normalizeQuery(food.food_type || food.category_tag || '');
    const al = normalizeQuery(food.aliases || '');
    const words = norm.split(' ').filter(Boolean);

    const cbMatch = (cb && cb.includes(norm)) || (words.length > 0 && words.every((q) => cb.includes(q)));
    const csMatch = (cs && cs.includes(norm)) || (words.length > 0 && words.every((q) => cs.includes(q)));
    const ftMatch = (ft && ft.includes(norm)) || (words.length > 0 && words.every((q) => ft.includes(q)));
    const alMatch = (al && al.includes(norm)) || (words.length > 0 && words.every((q) => al.includes(q)));

    if (cbMatch) return 7;
    if (csMatch || ftMatch || alMatch) return 8;
    return 9;
  }

  static async searchFoodsStrictAnd(query: string, limit: number = 50): Promise<Food[]> {
    const normalized = stripSearchNoise(query.trim());
    if (!normalized) return [];

    const tokens = normalizeQuery(normalized).split(/\s+/).filter((w) => w.length >= 2);
    if (tokens.length < 2) return [];

    try {
      const expandedLimit = Math.max(limit * 10, 300);
      const merged = await this.searchTableStrictAnd(tokens, expandedLimit);
      merged.sort((a, b) => {
        const rankDiff = this.rankSearchMatch(a, normalized) - this.rankSearchMatch(b, normalized);
        if (rankDiff !== 0) return rankDiff;
        return a.name.localeCompare(b.name);
      });
      return merged.slice(0, limit).map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in searchFoodsStrictAnd:', error);
      return [];
    }
  }

  static async searchFoods(query: string, limit: number = 50): Promise<Food[]> {
    if (!query.trim()) return [];

    try {
      const normalized = stripSearchNoise(query.trim());
      if (!normalized) return [];
      const expandedLimit = Math.max(limit * 10, 300);
      let merged = await this.searchTable(normalized, expandedLimit);

      // If exact/alias ILIKE matching came up short (e.g. the user mistyped
      // the dish name), fall back to trigram fuzzy matching against the
      // whole query to catch close spellings.
      if (merged.length < 5) {
        const fuzzy = await this.searchTableFuzzy(normalized, Math.max(limit, 20));
        merged = mergeById(merged, fuzzy);
      }

      merged.sort((a, b) => {
        const rankDiff = this.rankSearchMatch(a, normalized) - this.rankSearchMatch(b, normalized);
        if (rankDiff !== 0) return rankDiff;
        const simDiff = (b.similarity_score ?? 0) - (a.similarity_score ?? 0);
        if (simDiff !== 0) return simDiff;
        return a.name.localeCompare(b.name);
      });

      return merged.slice(0, limit).map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in searchFoods:', error);
      return [];
    }
  }

  static async searchFoodsWithFallback(
    query: string,
    limit: number = 12,
    suggestionCap: number = 8,
  ): Promise<{ matches: Food[]; suggestions: Food[] }> {
    const trimmed = stripSearchNoise(query.trim());
    if (!trimmed) return { matches: [], suggestions: [] };

    const matches = await this.searchFoods(trimmed, limit);
    if (matches.length > 0) {
      return { matches, suggestions: [] };
    }

    // Direct trigram fuzzy match on the whole (normalized) query — handles
    // misspelled multi-word dish names (e.g. "chiken biryni") that produce
    // no ILIKE/alias matches at all.
    const norm0 = normalizeQuery(trimmed);
    const fuzzyDirect = await this.searchTableFuzzy(norm0, suggestionCap);
    if (fuzzyDirect.length > 0) {
      const sugg = fuzzyDirect.map((f) => this.transformFood(f));
      return { matches: [], suggestions: sugg.slice(0, suggestionCap) };
    }

    const norm = normalizeQuery(trimmed);
    const tokens = [
      ...new Set([
        ...norm.split(/\s+/).filter((w) => w.length >= 2),
        ...expandQueryTerms(trimmed).filter((t) => t.length >= 2),
      ]),
    ];

    const unique = new Map<string, Food>();
    const byLength = [...tokens].sort((a, b) => b.length - a.length);
    for (const t of byLength) {
      const chunk = await this.searchFoods(t, 12);
      for (const f of chunk) {
        if (!unique.has(f.id)) unique.set(f.id, f);
      }
      if (unique.size >= suggestionCap) break;
    }

    const suggestList = [...unique.values()];
    suggestList.sort((a, b) => {
      const sa = scoreNameMatch(a.name, norm);
      const sb = scoreNameMatch(b.name, norm);
      if (sa !== sb) return sa - sb;
      return a.name.localeCompare(b.name);
    });

    return { matches: [], suggestions: suggestList.slice(0, suggestionCap) };
  }

  static async searchFoodsAdvanced(options: {
    query?: string;
    category?: string;
    minCalories?: number;
    maxCalories?: number;
    minProtein?: number;
    maxProtein?: number;
    tags?: string[];
    dietaryRestriction?: string;
    limit?: number;
  }): Promise<Food[]> {
    if (!isOnline()) return [];
    const lim = options.limit || 50;

    try {
      let q = supabase.from(TABLE).select('*');
      if (options.query) {
        const searchTerm = `%${options.query}%`;
        const filters = [
          `name.ilike.${searchTerm}`,
          `cooking_style.ilike.${searchTerm}`,
          `cooked_by.ilike.${searchTerm}`,
          `food_type.ilike.${searchTerm}`,
          `category_tag.ilike.${searchTerm}`,
          `aliases.ilike.${searchTerm}`,
        ];
        q = q.or(filters.join(','));
      }
      if (options.category) q = q.eq('cooking_style', options.category);
      if (options.minCalories !== undefined) q = q.gte('calories_100g', options.minCalories);
      if (options.maxCalories !== undefined) q = q.lte('calories_100g', options.maxCalories);
      if (options.minProtein !== undefined) q = q.gte('protein_100g', options.minProtein);
      if (options.maxProtein !== undefined) q = q.lte('protein_100g', options.maxProtein);
      if (Array.isArray(options.tags) && options.tags.length > 0) {
        q = q.in('tags', options.tags);
      }
      if (options.dietaryRestriction) {
        const restrictionTags = this.getDietaryRestrictionTags(options.dietaryRestriction);
        if (restrictionTags.length > 0) q = q.in('tags', restrictionTags);
      }

      const { data, error } = await q.limit(lim);
      if (error) {
        logger.error('searchFoodsAdvanced error:', error);
        return [];
      }

      const rows = (data as SupabaseFood[]) ?? [];
      if (options.query) {
        const lq = options.query.trim();
        rows.sort((a, b) => this.rankSearchMatch(a, lq) - this.rankSearchMatch(b, lq));
      }
      return rows.map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in searchFoodsAdvanced:', error);
      return [];
    }
  }

  static async getFoodsByCategory(category: string, limit: number = 50): Promise<Food[]> {
    if (!isOnline()) return [];
    try {
      const { data, error } = await supabase
        .from(TABLE)
        .select('*')
        .eq('cooking_style', category)
        .limit(limit);
      if (error) logger.error('getFoodsByCategory error:', error);
      return ((data as SupabaseFood[]) ?? []).map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in getFoodsByCategory:', error);
      return [];
    }
  }

  static async getCategories(): Promise<string[]> {
    if (!isOnline()) return [];
    try {
      const { data, error } = await supabase.from(TABLE).select('cooking_style');
      if (error) logger.error('getCategories error:', error);
      const categories = [...new Set((data ?? []).map((item) => item.cooking_style).filter(Boolean))] as string[];
      return categories.sort();
    } catch (error) {
      logger.error('Error in getCategories:', error);
      return [];
    }
  }

  static async getPopularFoods(limit: number = 10): Promise<Food[]> {
    if (!isOnline()) return [];
    try {
      const { data, error } = await supabase.from(TABLE).select('*').limit(limit);
      if (error) logger.error('getPopularFoods error:', error);
      return ((data as SupabaseFood[]) ?? []).map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in getPopularFoods:', error);
      return [];
    }
  }

  static async getFoodById(id: string): Promise<Food | null> {
    if (!isOnline()) return null;
    try {
      const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).maybeSingle();
      if (error) logger.error('getFoodById error:', error);
      if (data) return this.transformFood(data as SupabaseFood);
      return null;
    } catch (error) {
      logger.error('Error in getFoodById:', error);
      return null;
    }
  }

  static async getSimilarFoods(food: Food, limit: number = 5): Promise<Food[]> {
    if (!isOnline()) return [];
    try {
      const tagsArray = Array.isArray(food.tags) ? food.tags : [];
      let q = supabase.from(TABLE).select('*').neq('id', food.id);
      if (food.category && tagsArray.length > 0) {
        q = q.or(`cooking_style.eq.${food.category},tags.overlaps.{${tagsArray.join(',')}}`);
      } else if (food.category) {
        q = q.eq('cooking_style', food.category);
      } else if (tagsArray.length > 0) {
        q = q.overlaps('tags', tagsArray);
      } else if (food.foodType) {
        q = q.eq('food_type', food.foodType);
      }

      const { data, error } = await q.limit(limit);
      if (error) logger.error('getSimilarFoods error:', error);
      return ((data as SupabaseFood[]) ?? []).map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in getSimilarFoods:', error);
      return [];
    }
  }

  private static getDietaryRestrictionTags(restriction: string): string[] {
    const restrictionMap: Record<string, string[]> = {
      vegetarian: ['veg'],
      vegan: ['veg'],
      'low-carb': ['low-calorie'],
      'high-protein': ['protein'],
      'low-calorie': ['low-calorie'],
    };
    return restrictionMap[restriction.toLowerCase()] || [];
  }

  static async getFoodsByDietaryRestriction(restriction: string, limit: number = 50): Promise<Food[]> {
    if (!isOnline()) return [];
    try {
      const restrictionTags = this.getDietaryRestrictionTags(restriction);
      if (restrictionTags.length === 0) return [];

      let query = supabase.from(TABLE).select('*');
      if (restriction === 'vegetarian' || restriction === 'vegan') {
        query = query.not('tags', 'cs', '{non-veg,meat,chicken,fish}');
      }
      query = query.overlaps('tags', restrictionTags);

      const { data, error } = await query.limit(limit);
      if (error) {
        logger.error('Error getting foods by dietary restriction:', error);
        return [];
      }
      return (data as SupabaseFood[]).map((f) => this.transformFood(f));
    } catch (error) {
      logger.error('Error in getFoodsByDietaryRestriction:', error);
      return [];
    }
  }
}
