import { computeGoalProgress } from '../goalProgress';

describe('computeGoalProgress', () => {
  const base = {
    currentWeightKg: 90,
    goalWeightKg: 80,
    startWeightKg: 95,
    tdee: 2500,
    dailyCalorieTarget: 2000,
    sex: 'male' as const,
    age: 30,
    heightCm: 180,
    stepsPerWeek: 63000,
    gymHoursPerWeek: 3,
  };

  it('returns missing_weights when current or goal is missing', () => {
    const r = computeGoalProgress({ ...base, currentWeightKg: undefined });
    expect(r.status).toBe('missing_weights');
  });

  it('losing scenario with deficit', () => {
    const r = computeGoalProgress(base);
    expect(r.status).toBe('ok');
    expect(r.progress01).not.toBeNull();
    expect(r.percent).toBeGreaterThanOrEqual(0);
    expect(r.daysRemaining).not.toBeNull();
    expect(r.daysRemaining!).toBeGreaterThan(0);
  });

  it('gaining scenario with surplus', () => {
    const r = computeGoalProgress({
      ...base,
      currentWeightKg: 80,
      goalWeightKg: 90,
      startWeightKg: 75,
      dailyCalorieTarget: 3000, // surplus
    });
    expect(r.status).toBe('ok');
    expect(r.progress01).not.toBeNull();
    expect(r.percent).toBeGreaterThanOrEqual(0);
    expect(r.daysRemaining).not.toBeNull();
  });

  it('goal reached within tolerance', () => {
    const r = computeGoalProgress({
      ...base,
      currentWeightKg: 80.05,
      goalWeightKg: 80,
      startWeightKg: 90,
    });
    expect(r.status).toBe('goal_reached');
    expect(r.percent).toBe(100);
    expect(r.daysRemaining).toBe(0);
  });

  it('missing calorie target', () => {
    const r = computeGoalProgress({
      ...base,
      dailyCalorieTarget: undefined,
    });
    expect(r.status).toBe('missing_calorie_target');
    expect(r.daysRemaining).toBeNull();
  });

  it('direction mismatch for losing with surplus', () => {
    const r = computeGoalProgress({
      ...base,
      dailyCalorieTarget: 3000, // surplus (gain) while goal < current
    });
    expect(r.status).toBe('direction_mismatch');
  });

  it('direction mismatch for gaining with deficit', () => {
    const r = computeGoalProgress({
      ...base,
      currentWeightKg: 80,
      goalWeightKg: 90,
      startWeightKg: 75,
      dailyCalorieTarget: 2000, // deficit while trying to gain
    });
    expect(r.status).toBe('direction_mismatch');
  });

  it('near-zero kgPerDay -> not_estimable', () => {
    const r = computeGoalProgress({
      ...base,
      tdee: 2000,
      dailyCalorieTarget: 1999.99, // extremely small deficit
    });
    expect(r.status).toBe('not_estimable');
  });

  it('uses fallback TDEE when tdee is missing and fields are available', () => {
    const r = computeGoalProgress({
      ...base,
      tdee: undefined,
    });
    expect(['ok', 'goal_reached']).toContain(r.status);
  });

  it('returns negative progress when weight regressed on a loss goal', () => {
    const r = computeGoalProgress({
      ...base,
      currentWeightKg: 97,
      goalWeightKg: 80,
      startWeightKg: 95,
    });
    expect(r.percent).toBeLessThan(0);
    expect(r.progress01).toBeLessThan(0);
  });

  it('returns negative progress when weight regressed on a gain goal', () => {
    const r = computeGoalProgress({
      ...base,
      currentWeightKg: 72,
      goalWeightKg: 90,
      startWeightKg: 75,
      dailyCalorieTarget: 3000,
    });
    expect(r.percent).toBeLessThan(0);
  });
});

