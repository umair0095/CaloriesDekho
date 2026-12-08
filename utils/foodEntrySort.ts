import type { FoodEntry } from '../types';

export function mealSortKey(meal: FoodEntry['meal']): number {
  const order: Record<FoodEntry['meal'], number> = {
    breakfast: 0,
    lunch: 1,
    snack: 2,
    dinner: 3,
    favorite: 4,
  };
  return order[meal] ?? 9;
}

/** Stable day view: meal order, then logOrder, then id. */
export function sortFoodEntriesForDay(entries: FoodEntry[]): FoodEntry[] {
  return [...entries].sort(
    (a, b) =>
      mealSortKey(a.meal) - mealSortKey(b.meal) ||
      (a.logOrder ?? 0) - (b.logOrder ?? 0) ||
      a.id.localeCompare(b.id)
  );
}
