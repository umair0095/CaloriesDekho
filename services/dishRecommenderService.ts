/**
 * Dish recommender — rule-based, on-device.
 *
 * Given a few answers (craving, hunger, macro focus) and how many calories the
 * user has left today, it searches the existing food database, scores the
 * candidates by how well they fit the answers *and* how close a sensible
 * serving lands to the target calories, then returns ranked picks with an
 * accurate serving size. All nutrition comes straight from the DB — nothing is
 * fabricated.
 */
import { FoodService } from './foodService';
import { normalizeMacroRow } from '../utils/nutritionNumbers';
import type { Food } from '../types';

export type CravingKey = 'desi' | 'bbq' | 'fastfood' | 'chinese' | 'light' | 'sweet';
export type HungerKey = 'snack' | 'light' | 'full';
export type MacroKey = 'protein' | 'balanced' | 'lowcal';

export interface DishAnswers {
  craving: CravingKey;
  hunger: HungerKey;
  macro: MacroKey;
}

export interface DishPick {
  food: Food;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  reason: string;
}

export const CRAVINGS: { key: CravingKey; label: string; queries: string[] }[] = [
  { key: 'desi', label: 'Desi', queries: ['karahi', 'biryani', 'nihari', 'curry', 'daal', 'pulao'] },
  { key: 'bbq', label: 'BBQ / Grill', queries: ['tikka', 'seekh kebab', 'grilled chicken', 'malai boti'] },
  { key: 'fastfood', label: 'Fast food', queries: ['burger', 'pizza', 'fries', 'sandwich', 'shawarma'] },
  { key: 'chinese', label: 'Chinese', queries: ['fried rice', 'chow mein', 'chicken manchurian', 'noodles'] },
  { key: 'light', label: 'Something light', queries: ['salad', 'soup', 'grilled chicken', 'yogurt', 'wrap'] },
  { key: 'sweet', label: 'Something sweet', queries: ['kheer', 'gulab jamun', 'cake', 'ice cream', 'brownie'] },
];

export const HUNGERS: { key: HungerKey; label: string }[] = [
  { key: 'snack', label: 'Just a snack' },
  { key: 'light', label: 'A bit peckish' },
  { key: 'full', label: 'Proper meal' },
];

export const MACROS: { key: MacroKey; label: string }[] = [
  { key: 'protein', label: 'High protein' },
  { key: 'balanced', label: 'Balanced' },
  { key: 'lowcal', label: 'Lighter / low-cal' },
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Target calories for the recommended dish, bounded by what's left today. */
export function targetCalories(hunger: HungerKey, caloriesLeft: number): number {
  // If the user is at/over goal, still offer a light option rather than nothing.
  const left = caloriesLeft > 0 ? caloriesLeft : 220;
  const frac = hunger === 'snack' ? 0.3 : hunger === 'light' ? 0.55 : 0.9;
  const cap = hunger === 'snack' ? 320 : hunger === 'light' ? 550 : 900;
  const floor = hunger === 'snack' ? 120 : hunger === 'light' ? 250 : 350;
  return clamp(Math.round(left * frac), Math.min(floor, left), cap);
}

/** A dish's typical single-serving grams, for bounding the scaled portion. */
function standardServingGrams(food: Food): number {
  if (food.servingSize && food.servingSize > 0) return food.servingSize;
  if (food.defaultPieceGrams && food.defaultPieceGrams > 0) return food.defaultPieceGrams;
  const s = food.servings?.find((x) => (x.grams ?? 0) > 0);
  if (s?.grams) return s.grams;
  return 250;
}

/** Merge de-duped search results for a craving's query set. */
async function searchCraving(craving: CravingKey): Promise<Food[]> {
  const spec = CRAVINGS.find((c) => c.key === craving);
  if (!spec) return [];
  const batches = await Promise.all(
    spec.queries.map((q) => FoodService.searchFoods(q).catch(() => [] as Food[])),
  );
  const byId = new Map<string, Food>();
  for (const batch of batches) {
    for (const f of batch) {
      if (!byId.has(f.id)) byId.set(f.id, f);
    }
  }
  return [...byId.values()];
}

function buildReason(answers: DishAnswers, target: number, kcal: number): string {
  const macroWord =
    answers.macro === 'protein' ? 'High-protein' : answers.macro === 'lowcal' ? 'Lighter' : 'Balanced';
  const cravingWord = CRAVINGS.find((c) => c.key === answers.craving)?.label ?? 'pick';
  return `${macroWord} ${cravingWord.toLowerCase()} option at ~${kcal} kcal — right around the ${target} kcal you've got room for.`;
}

/**
 * Returns ranked picks (best first). Caller can show the first and let the user
 * cycle to the next. Empty array = nothing suitable found.
 */
export async function recommendDishes(answers: DishAnswers, caloriesLeft: number, maxPicks = 5): Promise<DishPick[]> {
  const target = targetCalories(answers.hunger, caloriesLeft);
  const candidates = await searchCraving(answers.craving);

  type Scored = DishPick & { score: number };
  const scored: Scored[] = [];

  for (const food of candidates) {
    const per100 = normalizeMacroRow(food.nutrition);
    const kcalPerGram = per100.calories / 100;
    if (!Number.isFinite(kcalPerGram) || kcalPerGram <= 0) continue;

    // Serving scaled to hit the target, bounded to a believable portion.
    const stdG = standardServingGrams(food);
    const rawG = target / kcalPerGram;
    const grams = clamp(Math.round(rawG / 5) * 5, Math.max(40, stdG * 0.4), Math.min(1200, stdG * 2.5));
    const kcal = Math.round(grams * kcalPerGram);
    const protein = Math.round((per100.protein * grams) / 100);
    const carbs = Math.round((per100.carbs * grams) / 100);
    const fat = Math.round((per100.fat * grams) / 100);

    // How close the achievable serving lands to the target.
    const calFit = 1 - clamp(Math.abs(kcal - target) / target, 0, 1);
    // Macro-focus fit.
    const proteinDensity = per100.protein / Math.max(1, per100.calories); // g per kcal
    let macroFit: number;
    if (answers.macro === 'protein') macroFit = clamp(proteinDensity / 0.1, 0, 1);
    else if (answers.macro === 'lowcal') macroFit = 1 - clamp(per100.calories / 300, 0, 1);
    else macroFit = 1 - Math.abs(proteinDensity - 0.06) / 0.1; // reward moderate protein

    const score = calFit * 0.6 + clamp(macroFit, 0, 1) * 0.4;
    scored.push({ food, grams, calories: kcal, protein, carbs, fat, reason: buildReason(answers, target, kcal), score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxPicks).map(({ score, ...pick }) => pick);
}
