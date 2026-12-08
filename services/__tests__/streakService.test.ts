import {
  buildStreakSnapshotFromLogs,
  computeCurrentLoggingStreak,
  computeLoggingRatePercent,
  computeWeekLoggingStats,
  getDatesWithFoodFromLogs,
  getStreakSocialProof,
  getStreakModalHeadline,
  getStreakShareSubtitle,
} from '../streakMath';

const snap = (overrides: Partial<Parameters<typeof getStreakModalHeadline>[0]> = {}) => ({
  currentStreak: 0,
  longestStreak: 0,
  loggedToday: false,
  totalLoggedDays: 0,
  loggingRatePercent: 0,
  weekLoggedDays: 0,
  weekElapsedDays: 0,
  firstName: 'Sam',
  today: '2026-06-01',
  ...overrides,
});
import type { DailyLog } from '../../types';

function logWithFood(date: string): DailyLog {
  return {
    date,
    entries: [],
    manualNutrition: { calories: 500, protein: 30, carbs: 40, fat: 15 },
  };
}

describe('streakService', () => {
  describe('getDatesWithFoodFromLogs', () => {
    it('includes days with food entries', () => {
      const dates = getDatesWithFoodFromLogs([
        logWithFood('2026-06-01'),
        { date: '2026-06-02', entries: [] },
      ]);
      expect(dates.has('2026-06-01')).toBe(true);
      expect(dates.has('2026-06-02')).toBe(false);
    });
  });

  describe('computeCurrentLoggingStreak', () => {
    it('returns 0 when no dates', () => {
      expect(computeCurrentLoggingStreak(new Set(), '2026-06-01')).toBe(0);
    });

    it('includes today when today is logged', () => {
      const dates = new Set(['2026-05-30', '2026-05-31', '2026-06-01']);
      expect(computeCurrentLoggingStreak(dates, '2026-06-01')).toBe(3);
    });

    it('continues from yesterday when today is unlogged', () => {
      const dates = new Set(['2026-05-30', '2026-05-31']);
      expect(computeCurrentLoggingStreak(dates, '2026-06-01')).toBe(2);
    });

    it('returns 0 when gap before today and yesterday', () => {
      const dates = new Set(['2026-05-28', '2026-05-29']);
      expect(computeCurrentLoggingStreak(dates, '2026-06-01')).toBe(0);
    });

    it('returns 1 when only today is logged', () => {
      const dates = new Set(['2026-06-01']);
      expect(computeCurrentLoggingStreak(dates, '2026-06-01')).toBe(1);
    });

    it('handles 30+ day streak', () => {
      const dates = new Set<string>();
      for (let i = 0; i < 35; i++) {
        const d = new Date(2026, 4, 1 + i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        dates.add(`${y}-${m}-${day}`);
      }
      expect(computeCurrentLoggingStreak(dates, '2026-06-04')).toBe(35);
    });
  });

  describe('computeWeekLoggingStats', () => {
    it('counts only elapsed days in the week through today (Mon–Sun week)', () => {
      // Week Mon 2026-06-08 .. Sun 2026-06-14; today Wed 2026-06-10 → 3 days elapsed
      const dates = new Set(['2026-06-07', '2026-06-08', '2026-06-10']);
      const stats = computeWeekLoggingStats(
        dates,
        '2026-06-08',
        '2026-06-14',
        '2026-06-10'
      );
      expect(stats.elapsedDays).toBe(3);
      expect(stats.loggedDays).toBe(2);
      expect(stats.ratePercent).toBe(67);
    });

    it('returns 100% when every elapsed day in the week is logged', () => {
      const dates = new Set(['2026-06-08', '2026-06-09', '2026-06-10']);
      const stats = computeWeekLoggingStats(
        dates,
        '2026-06-08',
        '2026-06-14',
        '2026-06-10'
      );
      expect(stats.loggedDays).toBe(3);
      expect(stats.elapsedDays).toBe(3);
      expect(stats.ratePercent).toBe(100);
      expect(computeLoggingRatePercent(dates, '2026-06-08', '2026-06-14', '2026-06-10')).toBe(
        100
      );
    });

    it('returns 0 when no days logged in range', () => {
      expect(
        computeLoggingRatePercent(new Set(), '2026-06-01', '2026-06-07', '2026-06-04')
      ).toBe(0);
    });
  });

  describe('buildStreakSnapshotFromLogs', () => {
    it('derives all fields from the same logs', () => {
      const logs = [
        logWithFood('2026-06-07'),
        logWithFood('2026-06-08'),
        logWithFood('2026-06-09'),
        logWithFood('2026-06-10'),
      ];
      const snapshot = buildStreakSnapshotFromLogs(
        logs,
        '2026-05-12',
        '2026-06-10',
        'Sam',
        '2026-06-10'
      );
      expect(snapshot.currentStreak).toBe(4);
      expect(snapshot.longestStreak).toBe(4);
      expect(snapshot.loggedToday).toBe(true);
      // Mon 8 – Wed 10: three elapsed days, all logged (Sun 7 is prior week)
      expect(snapshot.weekLoggedDays).toBe(3);
      expect(snapshot.weekElapsedDays).toBe(3);
      expect(snapshot.loggingRatePercent).toBe(100);
      expect(snapshot.totalLoggedDays).toBe(4);
    });
  });

  describe('copy helpers', () => {
    it('milestone subtitle at 7 days', () => {
      expect(
        getStreakShareSubtitle(
          snap({ currentStreak: 7, longestStreak: 7, loggedToday: true, totalLoggedDays: 7 })
        )
      ).toBe('One week strong — keep it going!');
    });

    it('modal headline for active streak', () => {
      expect(
        getStreakModalHeadline(
          snap({ currentStreak: 5, longestStreak: 10, loggedToday: true, totalLoggedDays: 20 })
        )
      ).toBe("Day 5 — you're on fire");
    });

    it('modal headline when streak is zero and not logged', () => {
      expect(
        getStreakModalHeadline(
          snap({ currentStreak: 0, longestStreak: 3, loggedToday: false, totalLoggedDays: 10 })
        )
      ).toBe('Log a meal to start your streak');
    });

    it('social proof by streak tier', () => {
      expect(getStreakSocialProof(snap({ currentStreak: 100 }))).toBe(
        "You're in the top 1% of users for daily logging."
      );
      expect(getStreakSocialProof(snap({ currentStreak: 30 }))).toBe(
        "You're in the top 5% of users for daily logging."
      );
      expect(getStreakSocialProof(snap({ currentStreak: 7 }))).toBe(
        "You're in the top 25% of users for daily logging."
      );
      expect(getStreakSocialProof(snap({ currentStreak: 1 }))).toBe(
        "You're in the top 50% of users for daily logging."
      );
    });
  });
});
