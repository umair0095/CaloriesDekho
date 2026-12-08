/**
 * Shared navigation intent types used across tabs.
 * Single source of truth — import from here, never redefine locally.
 */
export type AddTabIntent = {
  type: 'search' | 'recent';
  meal?: 'breakfast' | 'lunch' | 'snack' | 'dinner';
  query?: string;
  /** Target log date (YYYY-MM-DD). If omitted, defaults to today. */
  date?: string;
};
