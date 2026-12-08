import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Food } from '../types';
import logger from '../utils/logger';

const STORAGE_PREFIX = 'userCustomDishes';

export function getCustomDishesStorageKey(userId: string | null): string {
  return userId ? `${STORAGE_PREFIX}_${userId}` : `${STORAGE_PREFIX}_guest`;
}

export function isUserCustomDish(food: Food): boolean {
  return (
    food.id?.startsWith('custom_') === true ||
    food.tags?.includes('user-created') === true ||
    food.tags?.includes('custom') === true ||
    food.category === 'Custom'
  );
}

async function readList(key: string): Promise<Food[]> {
  try {
    const raw =
      Platform.OS === 'web' ? localStorage.getItem(key) : await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Food[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    logger.error('customDishService readList:', e);
    return [];
  }
}

async function writeList(key: string, list: Food[]): Promise<void> {
  const json = JSON.stringify(list);
  if (Platform.OS === 'web') {
    localStorage.setItem(key, json);
  } else {
    await AsyncStorage.setItem(key, json);
  }
}

export class CustomDishService {
  static async getCustomDishes(userId: string | null): Promise<Food[]> {
    const list = await readList(getCustomDishesStorageKey(userId));
    return list.filter((f) => f?.id && f?.name);
  }

  static async upsertCustomDish(userId: string | null, food: Food): Promise<void> {
    const key = getCustomDishesStorageKey(userId);
    const list = await readList(key);
    const next = [food, ...list.filter((f) => f.id !== food.id)];
    await writeList(key, next);
  }

  static async removeCustomDish(userId: string | null, foodId: string): Promise<void> {
    const key = getCustomDishesStorageKey(userId);
    const list = await readList(key);
    await writeList(
      key,
      list.filter((f) => f.id !== foodId),
    );
  }
}
