/**
 * Daily streak celebration — shows once per calendar day on first app open,
 * and can be reopened manually from Account > Preferences.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useProfileStore } from '../store/profileStore';
import { formatLocalDateYYYYMMDD } from '../utils/getDaysToGoal';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { loadStreakSnapshot, type StreakSnapshot } from '../services/streakService';
import { AnalyticsService } from '../services/analyticsService';
import logger from '../utils/logger';

const STORAGE_KEY = 'caloriesdekho_last_streak_celebration_date';
const LEGACY_STORAGE_KEY = 'caloriesdekho_last_welcome_date';

export type StreakCelebrationSource = 'daily' | 'account';

async function readLastShownDate(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage === 'undefined') return null;
      return (
        localStorage.getItem(STORAGE_KEY) ??
        localStorage.getItem(LEGACY_STORAGE_KEY)
      );
    }
    const current = await AsyncStorage.getItem(STORAGE_KEY);
    if (current) return current;
    return AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  } catch {
    return null;
  }
}

async function persistShownDate(todayKey: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, todayKey);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
      return;
    }
    await AsyncStorage.setItem(STORAGE_KEY, todayKey);
    await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* non-critical */
  }
}

type UseDailyStreakCelebrationOptions = {
  authUserId: string | null | undefined;
  /** When true, defer auto-show until trial modals are dismissed. */
  blockAutoShow: boolean;
  /** Bumped whenever the user logs something — re-checks whether to celebrate. */
  logSignal?: number;
};

export function useDailyStreakCelebration({
  authUserId,
  blockAutoShow,
  logSignal,
}: UseDailyStreakCelebrationOptions) {
  const user = useProfileStore((s) => s.user);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<StreakSnapshot | null>(null);
  const [source, setSource] = useState<StreakCelebrationSource>('daily');

  const hasAutoRunThisSession = useRef(false);
  const pendingAutoShow = useRef(false);
  const lastKnownDate = useRef(toLocalCalendarDate());

  const loadAndShow = useCallback(
    async (showSource: StreakCelebrationSource, persistDaily: boolean) => {
      if (!authUserId || !user) return;

      setSource(showSource);
      setLoading(true);
      setVisible(true);

      try {
        const data = await loadStreakSnapshot(authUserId, user);
        setSnapshot(data);

        if (persistDaily) {
          await persistShownDate(formatLocalDateYYYYMMDD());
          hasAutoRunThisSession.current = true;
        }

        void AnalyticsService.track('streak_celebration_shown', { source: showSource });
      } catch (e) {
        logger.warn('useDailyStreakCelebration load failed:', e);
        setVisible(false);
      } finally {
        setLoading(false);
      }
    },
    [authUserId, user]
  );

  const tryAutoShow = useCallback(async () => {
    if (!authUserId || !user) return;
    if (hasAutoRunThisSession.current) return;
    if (blockAutoShow) {
      pendingAutoShow.current = true;
      return;
    }

    try {
      const todayKey = formatLocalDateYYYYMMDD();
      const lastDate = await readLastShownDate();
      if (lastDate === todayKey) {
        hasAutoRunThisSession.current = true;
        return;
      }
      // Wait until the user has actually logged something today — the celebration
      // should reward a log, not just opening the app. Loading the snapshot tells
      // us whether today is logged yet; if not, bail without marking done so a
      // later log re-triggers this.
      const data = await loadStreakSnapshot(authUserId, user);
      if (!data.loggedToday) return;

      setSource('daily');
      setSnapshot(data);
      setVisible(true);
      await persistShownDate(todayKey);
      hasAutoRunThisSession.current = true;
      void AnalyticsService.track('streak_celebration_shown', { source: 'daily' });
    } catch {
      /* silent */
    }
  }, [authUserId, user, blockAutoShow]);

  // Initial mount + profile ready
  useEffect(() => {
    void tryAutoShow();
  }, [tryAutoShow]);

  // Re-check after the user logs something (they may have just logged today's
  // first entry, which is what unlocks the celebration).
  useEffect(() => {
    if (logSignal === undefined) return;
    void tryAutoShow();
  }, [logSignal, tryAutoShow]);

  // When trial modals unblock, show pending celebration
  useEffect(() => {
    if (!blockAutoShow && pendingAutoShow.current) {
      pendingAutoShow.current = false;
      void tryAutoShow();
    }
  }, [blockAutoShow, tryAutoShow]);

  // AppState: new calendar day while app was backgrounded
  useEffect(() => {
    if (!authUserId || !user) return;

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      const today = toLocalCalendarDate();
      if (today === lastKnownDate.current) return;
      lastKnownDate.current = today;
      hasAutoRunThisSession.current = false;
      void tryAutoShow();
    });

    return () => sub.remove();
  }, [authUserId, user, tryAutoShow]);

  const openManually = useCallback(() => {
    void loadAndShow('account', false);
  }, [loadAndShow]);

  const dismiss = useCallback(() => {
    setVisible(false);
  }, []);

  return {
    visible,
    loading,
    snapshot,
    source,
    dismiss,
    openManually,
  };
}
