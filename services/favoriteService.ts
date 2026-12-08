import { supabase } from '../lib/supabase';
import { Food } from '../types';
import logger from '../utils/logger';

interface FavoriteEntry {
  food_id: string;
  food_data: Food;
}

export class FavoriteService {
  private static async getFavoriteEntries(userId: string): Promise<FavoriteEntry[]> {
    const { data, error } = await supabase
      .from('personal_profile')
      .select('favorite_foods')
      .eq('id', userId)
      .single();

    if (error) {
      logger.error('Error reading favorite_foods:', error);
      return [];
    }

    return (data?.favorite_foods as FavoriteEntry[] | null) ?? [];
  }

  private static async setFavoriteEntries(userId: string, entries: FavoriteEntry[]): Promise<void> {
    const { error } = await supabase
      .from('personal_profile')
      .update({ favorite_foods: entries })
      .eq('id', userId);

    if (error) {
      const msg = error.message ?? 'Unknown error';
      throw new Error(`Failed to update favorite_foods: ${msg}`);
    }
  }

  static async getUserFavorites(userId: string): Promise<Food[]> {
    try {
      const entries = await this.getFavoriteEntries(userId);
      return entries.map(e => e.food_data);
    } catch (error) {
      logger.error('Error in getUserFavorites:', error);
      return [];
    }
  }

  static async addToFavorites(userId: string, food: Food): Promise<void> {
    try {
      const foodId = food.id || food.name;
      const entries = await this.getFavoriteEntries(userId);

      if (entries.some(e => e.food_id === foodId)) return;

      entries.push({ food_id: foodId, food_data: food });
      await this.setFavoriteEntries(userId, entries);
    } catch (error) {
      logger.error('Error in addToFavorites:', error);
      throw error;
    }
  }

  static async removeFromFavorites(userId: string, foodId: string): Promise<void> {
    try {
      const entries = await this.getFavoriteEntries(userId);
      const filtered = entries.filter(e => e.food_id !== foodId);

      if (filtered.length === entries.length) return;

      await this.setFavoriteEntries(userId, filtered);
    } catch (error) {
      logger.error('Error in removeFromFavorites:', error);
      throw error;
    }
  }

  static async isFavorite(userId: string, foodId: string): Promise<boolean> {
    try {
      const entries = await this.getFavoriteEntries(userId);
      return entries.some(e => e.food_id === foodId);
    } catch (error) {
      logger.error('Error in isFavorite:', error);
      return false;
    }
  }

  static async toggleFavorite(userId: string, food: Food): Promise<boolean> {
    try {
      const foodId = food.id || food.name;
      const isCurrentlyFavorite = await this.isFavorite(userId, foodId);

      if (isCurrentlyFavorite) {
        await this.removeFromFavorites(userId, foodId);
        return false;
      } else {
        await this.addToFavorites(userId, food);
        return true;
      }
    } catch (error) {
      logger.error('Error in toggleFavorite:', error);
      throw error;
    }
  }
}
