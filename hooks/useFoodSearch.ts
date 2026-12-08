// hooks/useFoodSearch.ts
import { useState, useEffect } from 'react';
import { Food } from '../types';
import { SupabaseFoodService } from '../services/supabaseFoodService';
import logger from '../utils/logger';

interface UseFoodSearchResult {
  results: Food[];
  isSearching: boolean;
}

/**
 * Debounced food search hook.
 * Returns search results and a loading flag.
 * Fires 300ms after `query` stops changing.
 */
export function useFoodSearch(query: string, limit = 20): UseFoodSearchResult {
  const [results, setResults] = useState<Food[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    const timeoutId = setTimeout(async () => {
      try {
        const foods = await SupabaseFoodService.searchFoods(query, limit);
        setResults(foods);
      } catch (error) {
        logger.error('useFoodSearch: error searching foods:', error);
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query, limit]);

  return { results, isSearching };
}
