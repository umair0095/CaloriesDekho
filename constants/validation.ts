/**
 * Shared validation constants used by AccountTab and any server-side rules.
 * Keep in sync with any backend validation.
 */
export const VALIDATION = {
  calories: { min: 500, max: 5000 },
  protein:  { min: 0,   max: 500 },
  carbs:    { min: 0,   max: 500 },
  fat:      { min: 0,   max: 200 },
  weight:   { min: 20,  max: 300 }, // kg
  height:   { min: 100, max: 250 }, // cm
  age:      { min: 13,  max: 120 },
  name:     { minLength: 2, maxLength: 80 },
  /** Optional short note with a weigh-in (Progress tab). */
  weightNote: { maxLength: 200 },
  sleepHours: { min: 0.5, max: 24 },
  /** Optional short note with a sleep log (Progress tab). */
  sleepNote: { maxLength: 200 },
  /** Daily steps logged on Progress tab. */
  dailySteps: { min: 1, max: 100_000 },
  /** Minutes exercised, logged on Progress tab. */
  exerciseMinutes: { min: 1, max: 1440 },
  /** Exercise name/title (Progress tab). */
  exerciseTitle: { maxLength: 60 },
  /** Optional short comment with an exercise log (Progress tab). */
  exerciseNote: { maxLength: 200 },
  subject: { maxLength: 100 },
  message: { maxLength: 2000 },
  searchQuery: { maxLength: 120 },
  promoCode: { maxLength: 32 },
  dishName: { maxLength: 120 },
} as const;
