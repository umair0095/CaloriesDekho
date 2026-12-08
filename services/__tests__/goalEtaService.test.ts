/**
 * Unit tests for GoalEtaService (computeGoalEta).
 * Run: npm test -- goalEtaService
 *
 * Covers: losing with deficit, gaining with surplus, maintenance, insufficient data, trending away.
 */

import { computeGoalEta } from '../goalEtaService';
import type { DailyLog, FoodEntry } from '../../types';

function mkEntry(calories: number, protein: number, carbs: number, fat: number, amount = 100): FoodEntry {
  return {
    id: '1',
    foodId: 'f1',
    food: { id: 'f1', name: 'x', description: '', category: '', tags: [], aliases: [], nutrition: { calories, protein, carbs, fat } },
    amount,
    meal: 'breakfast',
    date: '2025-01-01',
  } as FoodEntry;
}

function mkLog(date: string, calories: number, protein: number, carbs: number, fat: number): DailyLog {
  return {
    date,
    entries: [mkEntry(calories, protein, carbs, fat)],
  };
}

describe('computeGoalEta', () => {
  const base = {
    calorieTarget: 2000,
    proteinTarget: 150,
    carbsTarget: 200,
    fatTarget: 70,
    goalWeight: 80,
    currentWeight: 90,
    weightUnit: 'kg' as const,
    asOfDate: '2025-01-22',
  };

  it('insufficient data: < 3 days', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-20', 1800, 140, 190, 65),
      mkLog('2025-01-21', 1900, 145, 195, 68),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'lose' });
    expect(r.status).toBe('insufficient_data');
    expect(r.message).toContain('Log at least 3 days');
    expect(r.days).toBeNull();
    expect(r.windowDays).toBe(2);
  });

  it('losing weight with deficit', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 1500, 140, 160, 50),
      mkLog('2025-01-19', 1600, 145, 170, 55),
      mkLog('2025-01-20', 1550, 142, 165, 52),
      mkLog('2025-01-21', 1500, 148, 158, 50),
      mkLog('2025-01-22', 1550, 146, 162, 53),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'lose' });
    expect(r.status).toBe('on_track');
    expect(r.days).not.toBeNull();
    expect(r.days!).toBeGreaterThan(0);
    expect(r.avgDailyDeficit).toBeGreaterThan(0);
    expect(r.message).toMatch(/Estimated time to reach goal/);
  });

  it('gaining weight with surplus', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 2400, 160, 220, 80),
      mkLog('2025-01-19', 2500, 165, 230, 85),
      mkLog('2025-01-20', 2450, 162, 225, 82),
      mkLog('2025-01-21', 2480, 164, 228, 84),
      mkLog('2025-01-22', 2420, 158, 218, 78),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'gain', goalWeight: 95, currentWeight: 90 });
    expect(r.status).toBe('on_track');
    expect(r.days).not.toBeNull();
    expect(r.days!).toBeGreaterThan(0);
    expect(r.avgDailyDeficit).toBeLessThan(0);
    expect(r.message).toMatch(/Estimated time to reach goal/);
  });

  it('maintenance / near-zero deficit', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 1990, 148, 198, 68),
      mkLog('2025-01-19', 2005, 150, 200, 70),
      mkLog('2025-01-20', 1995, 149, 199, 69),
      mkLog('2025-01-21', 2010, 151, 201, 71),
      mkLog('2025-01-22', 2000, 150, 200, 70),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'lose' });
    expect(r.status).toBe('maintaining');
    expect(r.message).toMatch(/very slow|maintaining/i);
    expect(r.days).toBeNull();
  });

  it('trending away: lose goal but surplus', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 2400, 160, 220, 80),
      mkLog('2025-01-19', 2500, 165, 230, 85),
      mkLog('2025-01-20', 2450, 162, 225, 82),
      mkLog('2025-01-21', 2480, 164, 228, 84),
      mkLog('2025-01-22', 2420, 158, 218, 78),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'lose' });
    expect(r.status).toBe('trending_away');
    expect(r.message).toMatch(/trending away/i);
    expect(r.hint).toBeDefined();
    expect(r.days).toBeNull();
  });

  it('trending away: gain goal but deficit', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 1500, 140, 160, 50),
      mkLog('2025-01-19', 1600, 145, 170, 55),
      mkLog('2025-01-20', 1550, 142, 165, 52),
    ];
    const r = computeGoalEta({
      ...base,
      dailyLogs: logs,
      direction: 'gain',
      goalWeight: 95,
      currentWeight: 90,
    });
    expect(r.status).toBe('trending_away');
    expect(r.message).toMatch(/trending away/i);
    expect(r.days).toBeNull();
  });

  it('goal reached: remaining <= 0 (lose)', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 1500, 140, 160, 50),
      mkLog('2025-01-19', 1600, 145, 170, 55),
      mkLog('2025-01-20', 1550, 142, 165, 52),
    ];
    const r = computeGoalEta({
      ...base,
      dailyLogs: logs,
      direction: 'lose',
      goalWeight: 90,
      currentWeight: 90,
    });
    expect(r.status).toBe('goal_reached');
    expect(r.message).toMatch(/Goal reached/i);
    expect(r.days).toBeNull();
  });

  it('goal reached: remaining <= 0 (gain)', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 2400, 160, 220, 80),
      mkLog('2025-01-19', 2500, 165, 230, 85),
      mkLog('2025-01-20', 2450, 162, 225, 82),
    ];
    const r = computeGoalEta({
      ...base,
      dailyLogs: logs,
      direction: 'gain',
      goalWeight: 90,
      currentWeight: 92,
    });
    expect(r.status).toBe('goal_reached');
    expect(r.message).toMatch(/at or above goal/i);
    expect(r.days).toBeNull();
  });

  it('ignores days without food or manual macros in the window', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 1500, 140, 160, 50),
      mkLog('2025-01-19', 1600, 145, 170, 55),
      { date: '2025-01-20', entries: [] },
      mkLog('2025-01-21', 1580, 144, 168, 54),
      mkLog('2025-01-22', 1520, 141, 162, 51),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'lose' });
    expect(r.status).toBe('on_track');
    expect(r.windowDays).toBe(4);
    expect(r.days).toBeLessThanOrEqual(999);
  });

  it('returns confidence and windowDays', () => {
    const logs: DailyLog[] = [
      mkLog('2025-01-18', 1500, 140, 160, 50),
      mkLog('2025-01-19', 1600, 145, 170, 55),
      mkLog('2025-01-20', 1550, 142, 165, 52),
      mkLog('2025-01-21', 1580, 144, 168, 54),
      mkLog('2025-01-22', 1520, 141, 162, 51),
    ];
    const r = computeGoalEta({ ...base, dailyLogs: logs, direction: 'lose' });
    expect(['high', 'medium', 'low']).toContain(r.confidence);
    expect(r.windowDays).toBeGreaterThanOrEqual(3);
    expect(r.windowDays).toBeLessThanOrEqual(7);
  });
});
