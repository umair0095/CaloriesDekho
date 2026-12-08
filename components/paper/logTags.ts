/**
 * Display labels for the Log Entry sheet's descriptor tags. Tags are stored as
 * slugs (e.g. 'wokeoften'); this maps them back to their human label for read-only
 * surfaces like the Progress tiles.
 */
export const LOG_TAG_LABELS: Record<string, string> = {
  // weight
  bloated: 'Bloated', lean: 'Lean', sore: 'Sore', energized: 'Energized', sluggish: 'Sluggish', ontrack: 'On track',
  // sleep
  tired: 'Tired', groggy: 'Groggy', wokeoften: 'Woke often', restless: 'Restless',
  refreshed: 'Refreshed', deepsleep: 'Deep sleep', nightmares: 'Nightmares', wellrested: 'Well rested',
  // workout
  exhausted: 'Exhausted', strong: 'Strong', motivated: 'Motivated', drained: 'Drained', pumped: 'Pumped',
};

export function tagLabel(key?: string): string {
  if (!key) return '';
  return LOG_TAG_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

/** Descriptor words for the 1–10 rating scale (index = rating − 1). */
export const SLEEP_WORDS = [
  'Terrible sleep', 'Very poor', 'Bad sleep', 'Poor sleep', 'So-so',
  'Decent', 'Good sleep', 'Great sleep', 'Excellent', 'Amazing sleep',
];
export const WORKOUT_WORDS = [
  'Terrible', 'Very rough', 'Rough', 'Below average', 'So-so',
  'Decent', 'Good session', 'Great session', 'Excellent', 'Best ever',
];

export function ratingWord(metric: 'sleep' | 'workout', rating: number): string {
  const words = metric === 'sleep' ? SLEEP_WORDS : WORKOUT_WORDS;
  return words[Math.min(Math.max(1, Math.round(rating)), 10) - 1];
}
