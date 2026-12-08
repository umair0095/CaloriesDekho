import type { Food } from '../types';

export type DishCategoryTag =
  | 'curry'
  | 'rice'
  | 'bbq'
  | 'continental'
  | 'bread'
  | 'drinks'
  | 'frozen'
  | 'snacks';

const KNOWN_TAGS: DishCategoryTag[] = [
  'curry',
  'rice',
  'bbq',
  'continental',
  'bread',
  'drinks',
  'frozen',
  'snacks',
];

/** Same rules as scripts/lib/ffc_derive.mjs mapCategoryTag (title-based). */
export function inferCategoryFromTitle(title: string): DishCategoryTag {
  const t = (title || '').toLowerCase();

  if (/\b(roti|chapati|naan|paratha|puri|sheermal|roghni|bread|pita)\b/.test(t)) return 'bread';
  if (/\b(biryani|pulao|pilaf|mandi|khichdi|fried rice|tahari|tehari)\b/.test(t)) return 'rice';
  if (/\b(bbq|barbecue|barbeque|tikka|kabab|kebab|tandoori|tandoor|grill|boti|seekh|charga)\b/.test(t)) {
    if (!/\b(biryani|pulao)\b/.test(t)) return 'bbq';
  }
  if (/\b(pasta|pizza|burger|sandwich|steak|lasagna|noodles|taco|burrito|wrap|cheesecake|brownie|fettuccine|macaroni)\b/.test(t)) {
    return 'continental';
  }
  return 'curry';
}

/**
 * Resolve dish category for pairings: explicit tag/foodType first, then title inference.
 */
export function getDishCategoryTag(food: Food): DishCategoryTag {
  const tags = (food.tags || []).map((x) => String(x).toLowerCase().trim());
  for (const known of KNOWN_TAGS) {
    if (tags.includes(known)) return known;
  }

  const ft = (food.foodType || '').toLowerCase().trim();
  if (KNOWN_TAGS.includes(ft as DishCategoryTag)) return ft as DishCategoryTag;

  return inferCategoryFromTitle(food.name);
}
