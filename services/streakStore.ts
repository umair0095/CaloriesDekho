import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { subtractCalendarDays, parseLocalCalendarDate } from '../utils/calendarDate';
import { computeCurrentLoggingStreak } from './streakMath';
import logger from '../utils/logger';

/**
 * Persistent streak counter — decoupled from the 30-day daily-log retention window
 * so the streak can grow without any cap.
 *
 * Daily logs are pruned after 30 days, so a streak derived purely from them can
 * never exceed 30. This store keeps a running count (`current`) with the date it
 * last covered (`last`); on each reconcile we extend it using whatever logs are
 * still retained to verify continuity, and carry the total beyond the window.
 */
interface StreakState {
  current: number;
  longest: number;
  /** Most recent calendar day the streak was counted through (YYYY-MM-DD). */
  last: string | null;
}

const keyFor = (userId: string | null) => `streak_state_${userId ?? 'guest'}`;

/** Signed calendar-day difference `to - from`. */
function daysBetween(from: string, to: string): number {
  return Math.round(
    (parseLocalCalendarDate(to).getTime() - parseLocalCalendarDate(from).getTime()) / 86_400_000,
  );
}

async function readState(key: string): Promise<StreakState | null> {
  try {
    const raw = Platform.OS === 'web' ? localStorage.getItem(key) : await AsyncStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (v && typeof v.current === 'number') {
      return { current: v.current, longest: typeof v.longest === 'number' ? v.longest : v.current, last: v.last ?? null };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeState(key: string, s: StreakState): Promise<void> {
  try {
    const raw = JSON.stringify(s);
    if (Platform.OS === 'web') localStorage.setItem(key, raw);
    else await AsyncStorage.setItem(key, raw);
  } catch (e) {
    logger.warn('streakStore write failed (non-fatal):', e);
  }
}

/**
 * Advance/repair the persisted streak from the days-with-food set and persist it.
 * Returns the uncapped current + longest streak.
 */
export async function reconcileStreak(
  userId: string | null,
  datesWithFood: Set<string>,
  today: string,
): Promise<{ current: number; longest: number }> {
  const key = keyFor(userId);
  const rec = await readState(key);

  // Exact streak within the retained window (caps at the window length).
  const derived = computeCurrentLoggingStreak(datesWithFood, today);
  const yesterday = subtractCalendarDays(today, 1);
  // The last day the current run reaches — today if logged, else yesterday, else the run is broken.
  const end = datesWithFood.has(today) ? today : datesWithFood.has(yesterday) ? yesterday : null;

  let current: number;
  let last: string | null;

  if (end == null) {
    current = 0;
    last = null;
  } else {
    const runStart = subtractCalendarDays(end, Math.max(0, derived - 1));
    // The persisted carry connects to the retained run when its last covered day
    // sits inside (or immediately before) the run — i.e. no missed day in between.
    const connects =
      rec?.last != null && daysBetween(rec.last, end) >= 0 && daysBetween(rec.last, runStart) <= 1;
    // `derived` is exact for any streak that fits the retention window, so never
    // fall below it — this covers backfilling earlier days. The persisted carry
    // only adds when the true streak is longer than the window.
    const extended = connects && rec ? rec.current + daysBetween(rec.last!, end) : 0;
    current = Math.max(derived, extended);
    last = end;
  }

  const longest = Math.max(rec?.longest ?? 0, current);
  await writeState(key, { current, longest, last });
  return { current, longest };
}

/** Clear the persisted streak (e.g. on account deletion / sign-out to a new user). */
export async function clearStreakState(userId: string | null): Promise<void> {
  try {
    const key = keyFor(userId);
    if (Platform.OS === 'web') localStorage.removeItem(key);
    else await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}
