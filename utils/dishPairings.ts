import type { DishCategoryTag } from './dishCategory';

export interface DishPairingQuery {
  /** Search term for food_database / foodfusion */
  search: string;
  /** Chip label */
  label: string;
  /** Default log amount in grams when user taps the chip */
  defaultGrams: number;
}

const BREAD_SIDES: DishPairingQuery[] = [
  { search: 'roti', label: 'Roti', defaultGrams: 40 },
  { search: 'naan', label: 'Naan', defaultGrams: 80 },
  { search: 'paratha', label: 'Paratha', defaultGrams: 90 },
];

const RICE_SIDES: DishPairingQuery[] = [
  { search: 'raita', label: 'Raita', defaultGrams: 100 },
  { search: 'dahi', label: 'Dahi', defaultGrams: 100 },
];

const PAIRINGS: Partial<Record<DishCategoryTag, DishPairingQuery[]>> = {
  curry: BREAD_SIDES,
  rice: RICE_SIDES,
  bbq: BREAD_SIDES,
  continental: [
    { search: 'salad', label: 'Salad', defaultGrams: 100 },
  ],
};

export function getPairingQueries(category: DishCategoryTag): DishPairingQuery[] {
  return PAIRINGS[category] ?? [];
}

/** Skip pairings when the dish itself is already a staple side. */
export function shouldShowPairings(foodName: string, category: DishCategoryTag): boolean {
  if (category === 'bread') return false;
  const n = (foodName || '').toLowerCase();
  if (/\b(roti|chapati|naan|paratha|puri|bread|raita|dahi|yogurt|kachumber)\b/.test(n)) return false;
  return getPairingQueries(category).length > 0;
}
