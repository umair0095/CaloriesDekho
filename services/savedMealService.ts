import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SavedMeal } from '../types';
import logger from '../utils/logger';

/**
 * Local-first persistence for user-built meals (Add tab → Custom meal).
 * Mirrors CustomDishService's AsyncStorage / localStorage pattern.
 */
const STORAGE_PREFIX = 'userSavedMeals';

function key(userId: string | null): string {
  return userId ? `${STORAGE_PREFIX}_${userId}` : `${STORAGE_PREFIX}_guest`;
}

async function readList(k: string): Promise<SavedMeal[]> {
  try {
    const raw = Platform.OS === 'web' ? localStorage.getItem(k) : await AsyncStorage.getItem(k);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedMeal[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    logger.error('savedMealService readList:', e);
    return [];
  }
}

async function writeList(k: string, list: SavedMeal[]): Promise<void> {
  const json = JSON.stringify(list);
  if (Platform.OS === 'web') localStorage.setItem(k, json);
  else await AsyncStorage.setItem(k, json);
}

export class SavedMealService {
  static async getMeals(userId: string | null): Promise<SavedMeal[]> {
    const list = await readList(key(userId));
    return list.filter((m) => m?.id && m?.name && Array.isArray(m.items));
  }

  static async upsertMeal(userId: string | null, meal: SavedMeal): Promise<void> {
    const k = key(userId);
    const list = await readList(k);
    await writeList(k, [meal, ...list.filter((m) => m.id !== meal.id)]);
  }

  static async removeMeal(userId: string | null, mealId: string): Promise<void> {
    const k = key(userId);
    const list = await readList(k);
    await writeList(k, list.filter((m) => m.id !== mealId));
  }
}
