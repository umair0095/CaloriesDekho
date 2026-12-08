import { Food, FoodEntry, DailyLog, Nutrition, NutritionInsights, User } from '../types';
import { calculateBMR, calculateTdeeFromStepsAndGym, DEFAULT_STEPS_PER_WEEK, DEFAULT_GYM_HOURS_PER_WEEK } from '../utils/calculations';
import { normalizeMacroRow } from '../utils/nutritionNumbers';

export class NutritionService {
  /**
   * Calculate nutrition for a specific amount of food
   */
  static calculateNutritionForAmount(food: Food, amount: number): Nutrition {
    const multiplier = amount / 100;
    const n0 = normalizeMacroRow(food.nutrition);
    const nutrition: Nutrition = {
      calories: Math.round(n0.calories * multiplier * 100) / 100,
      protein: Math.round(n0.protein * multiplier * 100) / 100,
      carbs: Math.round(n0.carbs * multiplier * 100) / 100,
      fat: Math.round(n0.fat * multiplier * 100) / 100,
    };

    // Add micronutrients if available
    if (n0.fiber) nutrition.fiber = Math.round(n0.fiber * multiplier * 100) / 100;
    if (food.nutrition.sugar) nutrition.sugar = Math.round(food.nutrition.sugar * multiplier * 100) / 100;
    if (food.nutrition.sodium) nutrition.sodium = Math.round(food.nutrition.sodium * multiplier * 100) / 100;
    if (food.nutrition.cholesterol) nutrition.cholesterol = Math.round(food.nutrition.cholesterol * multiplier * 100) / 100;
    if (food.nutrition.saturatedFat) nutrition.saturatedFat = Math.round(food.nutrition.saturatedFat * multiplier * 100) / 100;

    return nutrition;
  }

  /**
   * Calculate total nutrition for a list of food entries
   */
  static calculateTotalNutrition(entries: FoodEntry[]): Nutrition {
    return entries.reduce((total, entry) => {
      const entryNutrition = this.calculateNutritionForAmount(entry.food, entry.amount);
      
      return {
        calories: total.calories + entryNutrition.calories,
        protein: total.protein + entryNutrition.protein,
        carbs: total.carbs + entryNutrition.carbs,
        fat: total.fat + entryNutrition.fat,
        fiber: (total.fiber || 0) + (entryNutrition.fiber || 0),
        sugar: (total.sugar || 0) + (entryNutrition.sugar || 0),
        sodium: (total.sodium || 0) + (entryNutrition.sodium || 0),
        cholesterol: (total.cholesterol || 0) + (entryNutrition.cholesterol || 0),
        saturatedFat: (total.saturatedFat || 0) + (entryNutrition.saturatedFat || 0),
      };
    }, {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      sodium: 0,
      cholesterol: 0,
      saturatedFat: 0,
    });
  }

  /**
   * Total nutrition for a day (food entries + manual nutrition, no food entry).
   */
  static getDayTotalNutrition(log: DailyLog): Nutrition {
    const fromEntries = this.calculateTotalNutrition(log.entries);
    const manual = log.manualNutrition;
    if (!manual) return fromEntries;
    return {
      calories: fromEntries.calories + (manual.calories ?? 0),
      protein: fromEntries.protein + (manual.protein ?? 0),
      carbs: fromEntries.carbs + (manual.carbs ?? 0),
      fat: fromEntries.fat + (manual.fat ?? 0),
      fiber: fromEntries.fiber,
      sugar: fromEntries.sugar,
      sodium: fromEntries.sodium,
      cholesterol: fromEntries.cholesterol,
      saturatedFat: fromEntries.saturatedFat,
    };
  }

  /**
   * True when the user logged food entries or manual macros for the day.
   * Used by Progress averages and weekly recap so weight-only / empty days are not counted.
   */
  static isDayWithFoodOrManualMacros(log: DailyLog | undefined | null): boolean {
    if (!log) return false;
    if (log.entries?.length) return true;
    const m = log.manualNutrition;
    return !!m && ((m.calories ?? 0) > 0 || (m.protein ?? 0) > 0 || (m.carbs ?? 0) > 0 || (m.fat ?? 0) > 0);
  }

  /** True when the day has food/manual macros and total calories are at or under the calorie target. */
  static isDayAtOrUnderCalorieGoal(
    log: DailyLog | undefined | null,
    calorieTarget: number,
  ): boolean {
    if (!calorieTarget || calorieTarget <= 0) return false;
    if (!this.isDayWithFoodOrManualMacros(log)) return false;
    const total = this.getDayTotalNutrition(log!);
    return total.calories <= calorieTarget;
  }

  /**
   * Calculate nutrition by meal for a given date
   */
  static calculateMealNutrition(entries: FoodEntry[], meal: string): Nutrition {
    const mealEntries = entries.filter(entry => entry.meal === meal);
    return this.calculateTotalNutrition(mealEntries);
  }

  /**
   * Calculate daily nutrition summary
   */
  static calculateDailyNutrition(dailyLog: DailyLog): {
    total: Nutrition;
    byMeal: Record<string, Nutrition>;
    remaining: Nutrition;
  } {
    const total = this.calculateTotalNutrition(dailyLog.entries);
    
    const meals = ['breakfast', 'lunch', 'snack', 'dinner'];
    const byMeal: Record<string, Nutrition> = {};
    
    meals.forEach(meal => {
      byMeal[meal] = this.calculateMealNutrition(dailyLog.entries, meal);
    });

    // Calculate remaining based on user goals (would need user data)
    const remaining: Nutrition = {
      calories: 0, // Would be user.dailyCalories - total.calories
      protein: 0,
      carbs: 0,
      fat: 0,
    };

    return { total, byMeal, remaining };
  }

  /**
   * Calculate weekly nutrition averages
   */
  static calculateWeeklyAverages(dailyLogs: DailyLog[]): Nutrition {
    if (dailyLogs.length === 0) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    }

    const weeklyTotal = dailyLogs.reduce((total, log) => {
      const dayNutrition = this.calculateTotalNutrition(log.entries);
      return {
        calories: total.calories + dayNutrition.calories,
        protein: total.protein + dayNutrition.protein,
        carbs: total.carbs + dayNutrition.carbs,
        fat: total.fat + dayNutrition.fat,
      };
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

    return {
      calories: Math.round(weeklyTotal.calories / dailyLogs.length),
      protein: Math.round(weeklyTotal.protein / dailyLogs.length * 10) / 10,
      carbs: Math.round(weeklyTotal.carbs / dailyLogs.length * 10) / 10,
      fat: Math.round(weeklyTotal.fat / dailyLogs.length * 10) / 10,
    };
  }

  /**
   * Generate nutrition insights and recommendations
   */
  static generateNutritionInsights(dailyLogs: DailyLog[], user: User): NutritionInsights {
    const averageNutrition = this.calculateWeeklyAverages(dailyLogs);
    
    // Find most consumed foods
    const foodFrequency: Map<string, { food: Food; frequency: number; totalAmount: number }> = new Map();
    
    dailyLogs.forEach(log => {
      log.entries.forEach(entry => {
        const existing = foodFrequency.get(entry.foodId);
        if (existing) {
          existing.frequency += 1;
          existing.totalAmount += entry.amount;
        } else {
          foodFrequency.set(entry.foodId, {
            food: entry.food,
            frequency: 1,
            totalAmount: entry.amount,
          });
        }
      });
    });

    const mostConsumedFoods = Array.from(foodFrequency.values())
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 5);

    // Generate nutrition trends (last 7 days)
    const recentLogs = dailyLogs.slice(-7);
    const nutritionTrends = {
      calories: recentLogs.map(log => this.calculateTotalNutrition(log.entries).calories),
      protein: recentLogs.map(log => this.calculateTotalNutrition(log.entries).protein),
      carbs: recentLogs.map(log => this.calculateTotalNutrition(log.entries).carbs),
      fat: recentLogs.map(log => this.calculateTotalNutrition(log.entries).fat),
    };

    // Generate recommendations
    const recommendations: string[] = [];
    
    if (averageNutrition.calories < user.dailyCalories * 0.9) {
      recommendations.push('Consider increasing your calorie intake to meet your daily goal');
    } else if (averageNutrition.calories > user.dailyCalories * 1.1) {
      recommendations.push('You might be consuming more calories than your goal');
    }

    if (averageNutrition.protein < user.macros.protein * 0.8) {
      recommendations.push('Try to increase your protein intake with lean meats, eggs, or legumes');
    }

    if (averageNutrition.fat && averageNutrition.fat > user.macros.fat * 1.2) {
      recommendations.push('Consider reducing high-fat foods and opt for leaner options');
    }

    if (mostConsumedFoods.length > 0 && mostConsumedFoods[0].food.category === 'snack') {
      recommendations.push('Try to include more whole foods and vegetables in your diet');
    }

    return {
      averageDailyCalories: averageNutrition.calories,
      averageMacros: {
        protein: averageNutrition.protein,
        carbs: averageNutrition.carbs,
        fat: averageNutrition.fat,
      },
      mostConsumedFoods,
      nutritionTrends,
      recommendations,
    };
  }

  /**
   * Calculate BMI
   */
  static calculateBMI(weight: number, height: number): number {
    const heightInMeters = height / 100;
    return Math.round((weight / (heightInMeters * heightInMeters)) * 10) / 10;
  }

  /**
   * Get BMI category
   */
  static getBMICategory(bmi: number): string {
    if (bmi < 18.5) return 'Underweight';
    if (bmi < 25) return 'Normal weight';
    if (bmi < 30) return 'Overweight';
    return 'Obese';
  }

  /**
   * Calculate weight change rate
   */
  static calculateWeightChangeRate(weightLogs: { date: string; weight: number }[]): {
    weeklyChange: number;
    monthlyChange: number;
    trend: 'gaining' | 'losing' | 'stable';
  } {
    if (weightLogs.length < 2) {
      return { weeklyChange: 0, monthlyChange: 0, trend: 'stable' };
    }

    const sortedLogs = weightLogs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const firstWeight = sortedLogs[0].weight;
    const lastWeight = sortedLogs[sortedLogs.length - 1].weight;
    
    const daysDiff = (new Date(sortedLogs[sortedLogs.length - 1].date).getTime() - new Date(sortedLogs[0].date).getTime()) / (1000 * 60 * 60 * 24);
    
    const weeklyChange = ((lastWeight - firstWeight) / daysDiff) * 7;
    const monthlyChange = ((lastWeight - firstWeight) / daysDiff) * 30;

    let trend: 'gaining' | 'losing' | 'stable' = 'stable';
    if (Math.abs(weeklyChange) > 0.1) {
      trend = weeklyChange > 0 ? 'gaining' : 'losing';
    }

    return {
      weeklyChange: Math.round(weeklyChange * 100) / 100,
      monthlyChange: Math.round(monthlyChange * 100) / 100,
      trend,
    };
  }

  /**
   * Calculate water intake progress
   */
  static calculateWaterProgress(currentIntake: number, targetIntake: number = 2500): {
    percentage: number;
    remaining: number;
    status: 'low' | 'good' | 'excellent';
  } {
    const percentage = Math.min((currentIntake / targetIntake) * 100, 100);
    const remaining = Math.max(targetIntake - currentIntake, 0);
    
    let status: 'low' | 'good' | 'excellent' = 'low';
    if (percentage >= 80) status = 'excellent';
    else if (percentage >= 60) status = 'good';

    return {
      percentage: Math.round(percentage),
      remaining,
      status,
    };
  }

  /**
   * Calculate BMR (Basal Metabolic Rate)
   */
  static calculateBMR(weight: number, height: number, age: number, gender: 'male' | 'female'): number {
    return calculateBMR(weight, height, age, gender);
  }

  /**
   * Calculate TDEE from steps and gym hours.
   */
  static calculateTDEE(bmr: number, stepsPerWeek: number = DEFAULT_STEPS_PER_WEEK, gymHoursPerWeek: number = DEFAULT_GYM_HOURS_PER_WEEK, weightKg = 0, heightCm = 0): number {
    return calculateTdeeFromStepsAndGym({ bmr, stepsPerWeek, gymHoursPerWeek, weightKg, heightCm }).tdee;
  }
}
