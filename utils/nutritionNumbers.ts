/**
 * Coerce API / DB / JSON values to finite numbers so macros always render (0 if unknown).
 */
export function nutritionNumber(value: unknown): number {
  if (value == null || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const n = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
}

export interface MacroRow {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export function normalizeMacroRow(
  n: Partial<MacroRow> | null | undefined,
): MacroRow {
  return {
    calories: nutritionNumber(n?.calories),
    protein: nutritionNumber(n?.protein),
    carbs: nutritionNumber(n?.carbs),
    fat: nutritionNumber(n?.fat),
    fiber: nutritionNumber(n?.fiber),
  };
}

/** Compact display for macro grams (search list, meal rows). */
export function formatMacroGrams(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? `${r}` : r.toFixed(1);
}
