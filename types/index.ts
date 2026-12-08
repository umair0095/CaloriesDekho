
export type RequestTypeOption =
  | 'feedback'
  | 'suggestion'
  | 'request'
  | 'question'
  | 'dish_request'
  | 'dietitian_connect'
  | 'trainer_connect';

export interface User {
  id: string;
  email: string;
  name: string;
  phoneNumber?: string;
  age: number;
  sex: 'male' | 'female';
  height: number; // in cm
  weight: number; // in kg
  /** Estimated body-fat %. When set, BMR uses Katch-McArdle (lean-mass) instead of Mifflin-St Jeor. */
  bodyFatPercent?: number;
  /** Baseline weight when goal was first set; used for goal progress %. */
  startWeightKg?: number;
  /** Average weekly steps — drives NEAT calculation. */
  stepsPerWeek: number;
  /** Weekly gym/training hours — drives EAT calculation. */
  gymHoursPerWeek: number;
  goal: 'lose' | 'maintain' | 'gain';
  targetWeight?: number;
  bmr: number;
  tdee: number;
  dailyCalories: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  /** @deprecated Backward-compat alias for { protein: proteinTarget, fat: fatTarget, carbs: carbsTarget }. Prefer the flat fields. */
  macros?: {
    protein: number;
    fat: number;
    carbs: number;
  };
  preferences?: {
    unitSystem: 'metric' | 'imperial';
    /** App color theme (Account → Preferences). */
    theme?: 'light' | 'dark' | 'blue' | 'pink';
    mealReminders: boolean;
    /** Optional list of meal reminder time slots in HH:mm, e.g. '08:00', '12:00' */
    mealReminderSlots?: string[];
    /** Remind ~1h after the 2nd meal time when no food has been logged that day. */
    missedMealReminder?: boolean;
    /** @deprecated Daily “time to track” local notifications (no longer scheduled). */
    trackingReminders?: boolean;
    /** Weekly recap notification with last-7-days-style stats. */
    weeklyProgressSummary?: boolean;
    /** Gentle suggestions to refresh calorie/macro targets after weight change or ~2 weeks (local notifications). */
    macroUpdateNudges?: boolean;
    waterReminder: boolean;
    /** Sync daily steps from the device pedometer (iOS Health / Android motion). */
    autoStepSync?: boolean;
    weeklyGoal: 'lose_0.5' | 'lose_1' | 'maintain' | 'gain_0.5' | 'gain_1';
    dietaryRestrictions?: string[];
    allergies?: string[];
    /** Terms + Privacy acceptance (ISO timestamp). */
    legalConsentAt?: string;
    /** Explicit health-data processing consent (ISO timestamp, GDPR Art. 9). */
    healthDataConsentAt?: string;
    legalVersion?: string;
  };
  isDev?: boolean;
  /** Subscription tier from the backend. 'premium'/'trialing' unlock paid features. */
  subscriptionStatus?: 'free' | 'premium' | 'trialing' | 'expired' | 'cancelled';
  createdAt?: string;
}

export interface FeaturedContent {
  id: string;
  title: string;
  contentUrl: string;
  thumbnailUrl: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface Tip {
  id: string;
  title: string;
  content: string;
  detailedContent: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface Myth {
  id: string;
  title: string;
  content: string;
  detailedContent: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface Feedback {
  id: string;
  userId: string;
  type: RequestTypeOption;
  subject: string;
  message: string;
  createdAt: string;
}

export interface ContentSeen {
  id: string;
  userId: string;
  contentType: 'featured' | 'tip' | 'myth';
  contentId: string;
  seenAt: string;
}

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  sodium?: number;
  cholesterol?: number;
  saturatedFat?: number;
  vitaminA?: number; // mcg
  vitaminC?: number;
  vitaminD?: number; // mcg
  vitaminE?: number;
  vitaminK?: number; // mcg
  thiamin?: number;
  riboflavin?: number;
  niacin?: number;
  vitaminB6?: number;
  folate?: number; // mcg
  vitaminB12?: number; // mcg
  biotin?: number;
  pantothenicAcid?: number;
  choline?: number;
  calcium?: number;
  iron?: number;
  magnesium?: number;
  phosphorus?: number;
  potassium?: number;
  zinc?: number;
  copper?: number;
  manganese?: number;
  selenium?: number; // mcg
}

export interface Food {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  aliases: string[];
  nutrition: Nutrition;
  /** Optional metadata from the food database schema. */
  servingSize?: number;
  servingDescription?: string;
  foodType?: string;
  ingredients?: unknown[];
  cookingStyle?: string;
  cookedBy?: string;
  recipeUrl?: string;
  sourceUrl?: string;
  defaultPieceGrams?: number;
  servings?: {
    name?: string;
    grams?: number;
    description?: string;
    nutrition?: Nutrition;
  }[];
  youtubeLink?: string;
  brand?: string;
}

/** One food inside a saved meal (Add tab → Custom meal). */
export interface SavedMealItem {
  food: Food;
  /** Grams for one serving of the chosen option. */
  servingGrams: number;
  /** Display label for the chosen serving (e.g. "1 bowl (300 g)" or "100 g"). */
  servingLabel: string;
  /** Number of that serving in the recipe. */
  qty: number;
  /** This item's total contribution to the recipe (serving nutrition × qty). */
  nutrition?: Nutrition;
}

/** A user-built meal = several foods combined, saved for quick logging. */
export interface SavedMeal {
  id: string;
  name: string;
  /** Which meal it logs into by default. */
  logTo: 'breakfast' | 'lunch' | 'snack' | 'dinner';
  /** Servings the whole recipe yields (totals ÷ this = per-serving). */
  makesServings: number;
  items: SavedMealItem[];
  /** Total nutrition across every item (the whole recipe). */
  nutrition: Nutrition;
  createdAt: string;
}

export interface FoodEntry {
  id: string;
  foodId: string;
  food: Food;
  amount: number; // in grams
  meal: 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'favorite';
  date: string;
  /** Order within the same `meal` for a day; used for drag-and-drop and sync. */
  logOrder?: number;
  /**
   * Set when the entry was logged by serving rather than grams. The meal
   * section then shows the serving (e.g. "2 servings") instead of the gram
   * weight. `amount` still holds the resolved grams for all nutrition math.
   */
  servingCount?: number;
  servingLabel?: string;
}

/** Manual nutrition added without a food entry (e.g. quick-add from rings). */
export interface ManualNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DailyLog {
  date: string;
  entries: FoodEntry[];
  /** Manual consumed values for the day (no food entry). */
  manualNutrition?: ManualNutrition;
  weight?: number;
  /** Short optional note with a weigh-in (Progress tab); synced via `weight_logs.note`. */
  weightNote?: string;
  /** Context around the weigh-in — e.g. 'fasted', 'postmeal', 'bloated'. Stored locally. */
  weightFactors?: string[];
  /** Hours slept (Progress tab); synced via `sleep_logs.hours`. */
  sleepHours?: number;
  /** Short optional note with a sleep log; synced via `sleep_logs.note`. */
  sleepNote?: string;
  /**
   * How the user felt on waking (multi-select) — e.g. 'rested', 'tired',
   * 'sore', 'restless', 'stressed'. Powers the weight-fluctuation insights
   * (fatigue/soreness vs. next-morning weight). Stored locally.
   */
  sleepFactors?: string[];
  /** Subjective sleep quality 1–10 (Log Entry sheet). Stored locally. */
  sleepRating?: number;
  /** Daily step count (Progress tab); synced via `step_logs.step_count`. */
  steps?: number;
  /** How the day felt for activity — e.g. 'active', 'onfeet', 'sedentary'. Stored locally. */
  stepFactors?: string[];
  /** Minutes exercised on the day (Progress tab); stored locally. */
  exerciseMinutes?: number;
  /** Name/title the user gives the exercise (Progress tab); stored locally. */
  exerciseTitle?: string;
  /** Short optional comment with an exercise log (Progress tab); stored locally. */
  exerciseNote?: string;
  /** How the workout felt — e.g. 'easy', 'intense', 'sore', 'energized'. Powers soreness insights. Stored locally. */
  exerciseFactors?: string[];
  /** Subjective workout effort 1–10 (Log Entry sheet). Stored locally. */
  exerciseRating?: number;
  /** Muscle groups trained in a Gym session (Log Entry sheet). Stored locally. */
  exerciseMuscles?: string[];
  /** Chosen sub-type within an activity, e.g. 'running', 'circuit' (Log Entry sheet). Stored locally. */
  exerciseSubtype?: string;
  /** Effort/intensity for the burn estimate: 'light' | 'moderate' | 'vigorous' | 'max'. Stored locally. */
  exerciseIntensity?: string;
  /** Distance covered (km) for distance-based cardio; drives speed→MET burn. Stored locally. */
  exerciseDistanceKm?: number;
  waterIntake?: number; // in ml
  exercise?: {
    type: string;
    duration: number; // in minutes
    caloriesBurned: number;
  }[];
  notes?: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedDate?: string;
  category: 'nutrition' | 'consistency' | 'progress' | 'milestone';
  points: number;
}

export interface WeeklyProgress {
  weekStart: string;
  averageCalories: number;
  averageWeight: number;
  weightChange: number;
  goalProgress: number;
  achievements: Achievement[];
}

export interface NutritionInsights {
  averageDailyCalories: number;
  averageMacros: {
    protein: number;
    carbs: number;
    fat: number;
  };
  mostConsumedFoods: {
    food: Food;
    frequency: number;
    totalAmount: number;
  }[];
  nutritionTrends: {
    calories: number[];
    protein: number[];
    carbs: number[];
    fat: number[];
  };
  recommendations: string[];
}
