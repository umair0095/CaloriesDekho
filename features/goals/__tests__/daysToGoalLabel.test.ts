import { resolveDaysToGoalLabel } from '../daysToGoalLabel';
import type { GoalProgressResult } from '../goalProgress';
import type { GoalEtaResult } from '../../../services/goalEtaService';

const baseProgress: GoalProgressResult = {
  progress01: 0.2,
  percent: 20,
  daysRemaining: 120,
  daysLabel: '120',
  status: 'ok',
  message: 'Based on your current calorie target and profile.',
};

describe('resolveDaysToGoalLabel', () => {
  it('returns Maintenance for maintain goal', () => {
    expect(
      resolveDaysToGoalLabel({
        goal: 'maintain',
        goalProgress: null,
        goalEtaFromLogs: null,
        fallbackDaysFromCalorieGoal: null,
      })
    ).toBe('Maintenance');
  });

  it('prefers planned days over wild log ETA', () => {
    const eta: GoalEtaResult = {
      status: 'on_track',
      message: 'x',
      days: 900,
      confidence: 'high',
      windowDays: 5,
      avgDailyDeficit: 80,
    };
    expect(
      resolveDaysToGoalLabel({
        goal: 'lose',
        goalProgress: baseProgress,
        goalEtaFromLogs: eta,
        fallbackDaysFromCalorieGoal: null,
      })
    ).toBe('120 days');
  });

  it('uses log ETA when close to planned estimate', () => {
    const eta: GoalEtaResult = {
      status: 'on_track',
      message: 'x',
      days: 100,
      confidence: 'medium',
      windowDays: 5,
      avgDailyDeficit: 400,
    };
    expect(
      resolveDaysToGoalLabel({
        goal: 'lose',
        goalProgress: baseProgress,
        goalEtaFromLogs: eta,
        fallbackDaysFromCalorieGoal: null,
      })
    ).toBe('100 days');
  });
});
