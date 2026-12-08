import { Food, FoodEntry, DailyLog } from '../types';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { NutritionService } from './nutritionService';
import { SupabaseFoodService } from './supabaseFoodService';
import { FavoriteService } from './favoriteService';

export class FoodService {
  /**
   * Search foods by query
   */
  static async searchFoods(query: string): Promise<Food[]> {
    if (!query.trim()) return [];
    return await SupabaseFoodService.searchFoods(query);
  }

  /**
   * Get foods by category
   */
  static async getFoodsByCategory(category: string): Promise<Food[]> {
    return await SupabaseFoodService.getFoodsByCategory(category);
  }

  /**
   * Get all available categories
   */
  static async getCategories(): Promise<string[]> {
    return await SupabaseFoodService.getCategories();
  }

  /**
   * Get popular foods
   */
  static async getPopularFoods(): Promise<Food[]> {
    return await SupabaseFoodService.getPopularFoods();
  }

  /**
   * Get foods suitable for specific dietary restrictions
   */
  static async getFoodsByDietaryRestriction(restriction: string): Promise<Food[]> {
    return await SupabaseFoodService.getFoodsByDietaryRestriction(restriction);
  }

  /**
   * Get food by ID
   */
  static async getFoodById(id: string): Promise<Food | null> {
    return await SupabaseFoodService.getFoodById(id);
  }

  /**
   * Get similar foods based on category and nutrition
   */
  static async getSimilarFoods(food: Food, limit: number = 5): Promise<Food[]> {
    return await SupabaseFoodService.getSimilarFoods(food, limit);
  }

  /**
   * Get user's favorite foods
   */
  static async getUserFavorites(userId: string): Promise<Food[]> {
    return await FavoriteService.getUserFavorites(userId);
  }

  static async addToFavorites(userId: string, food: Food): Promise<void> {
    await FavoriteService.addToFavorites(userId, food);
  }

  static async removeFromFavorites(userId: string, foodId: string): Promise<void> {
    await FavoriteService.removeFromFavorites(userId, foodId);
  }

  static async isFavorite(userId: string, foodId: string): Promise<boolean> {
    return await FavoriteService.isFavorite(userId, foodId);
  }

  /**
   * Add food entry to daily log
   */
  static addFoodEntry(dailyLogs: DailyLog[], foodEntry: FoodEntry): DailyLog[] {
    const today = toLocalCalendarDate();
    const existingLogIndex = dailyLogs.findIndex(log => log.date === today);
    
    if (existingLogIndex >= 0) {
      // Update existing log
      const updatedLogs = [...dailyLogs];
      updatedLogs[existingLogIndex] = {
        ...updatedLogs[existingLogIndex],
        entries: [...updatedLogs[existingLogIndex].entries, foodEntry]
      };
      return updatedLogs;
    } else {
      // Create new log
      const newLog: DailyLog = {
        date: today,
        entries: [foodEntry]
      };
      return [...dailyLogs, newLog];
    }
  }

  /**
   * Update food entry in daily log
   */
  static updateFoodEntry(dailyLogs: DailyLog[], entryId: string, updates: Partial<FoodEntry>): DailyLog[] {
    return dailyLogs.map(log => ({
      ...log,
      entries: log.entries.map(entry => 
        entry.id === entryId ? { ...entry, ...updates } : entry
      )
    }));
  }

  /**
   * Delete food entry from daily log
   */
  static deleteFoodEntry(dailyLogs: DailyLog[], entryId: string): DailyLog[] {
    return dailyLogs.map(log => ({
      ...log,
      entries: log.entries.filter(entry => entry.id !== entryId)
    }));
  }

  /**
   * Get daily log for specific date
   */
  static getDailyLog(dailyLogs: DailyLog[], date: string): DailyLog | null {
    return dailyLogs.find(log => log.date === date) || null;
  }

  /**
   * Get total nutrition for a specific date
   */
  static getTotalNutritionForDate(dailyLogs: DailyLog[], date: string) {
    const log = this.getDailyLog(dailyLogs, date);
    if (!log) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    return NutritionService.calculateTotalNutrition(log.entries);
  }

  /**
   * Get nutrition breakdown by meal for a specific date
   */
  static getNutritionByMeal(dailyLogs: DailyLog[], date: string) {
    const log = this.getDailyLog(dailyLogs, date);
    if (!log) return {};

    const meals = ['breakfast', 'lunch', 'snack', 'dinner'];
    const nutritionByMeal: { [key: string]: any } = {};

    meals.forEach(meal => {
      const mealEntries = log.entries.filter(entry => entry.meal === meal);
      nutritionByMeal[meal] = NutritionService.calculateTotalNutrition(mealEntries);
    });

    return nutritionByMeal;
  }
}