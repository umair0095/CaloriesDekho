import {
  computeBmr,
  computeTdee,
  computeTargets,
  computeTimeToGoal,
  computeAll,
} from '../fitnessCalculations';

describe('computeBmr', () => {
  it('computes male BMR (Mifflin-St Jeor)', () => {
    // 10*70 + 6.25*175 - 5*25 + 5 = 1673.75 → 1674
    expect(computeBmr({ sex: 'male', age: 25, heightCm: 175, weightKg: 70 })).toBe(1674);
  });

  it('computes female BMR', () => {
    // 10*60 + 6.25*165 - 5*30 - 161 = 1320.25 → 1320
    expect(computeBmr({ sex: 'female', age: 30, heightCm: 165, weightKg: 60 })).toBe(1320);
  });
});

describe('computeTdee', () => {
  const bmr = 1674;

  it('zero activity → TDEE = BMR * 1.10', () => {
    const r = computeTdee({ bmr, stepsPerWeek: 0, gymHoursPerWeek: 0 });
    expect(r.tdee).toBe(Math.round(bmr * 1.10));
    expect(r.neat).toBe(0);
    expect(r.eat).toBe(0);
  });

  it('typical activity (56k weekly steps, 3 gym hrs)', () => {
    const r = computeTdee({ bmr, stepsPerWeek: 56000, gymHoursPerWeek: 3 });
    // NEAT = (56000/7)*0.04 = 320, EAT = (3*350)/7 = 150
    expect(r.neat).toBe(320);
    expect(r.eat).toBe(150);
    // base = 1674 + 320 + 150 = 2144, TDEE = 2144 * 1.10 = 2358.4 → 2358
    expect(r.tdee).toBe(2358);
  });

  it('all outputs are integers', () => {
    const r = computeTdee({ bmr: 1500, stepsPerWeek: 54321, gymHoursPerWeek: 2.5 });
    expect(Number.isInteger(r.neat)).toBe(true);
    expect(Number.isInteger(r.eat)).toBe(true);
    expect(Number.isInteger(r.tef)).toBe(true);
    expect(Number.isInteger(r.tdee)).toBe(true);
  });
});

describe('computeTargets', () => {
  it('lose → deficit of 400', () => {
    const r = computeTargets({ tdee: 2400, weightKg: 80, goal: 'lose' });
    expect(r.calorieTarget).toBe(2000);
    expect(r.proteinTarget).toBe(160); // 80 * 2.0
    expect(r.fatTarget).toBe(Math.round((2000 * 0.275) / 9)); // 61
    const expectedCarbs = Math.round((2000 - 160 * 4 - r.fatTarget * 9) / 4);
    expect(r.carbsTarget).toBe(expectedCarbs);
  });

  it('gain → surplus of 250', () => {
    const r = computeTargets({ tdee: 2400, weightKg: 70, goal: 'gain' });
    expect(r.calorieTarget).toBe(2650);
    expect(r.proteinTarget).toBe(140); // 70 * 2.0
  });

  it('maintain → TDEE unchanged', () => {
    const r = computeTargets({ tdee: 2400, weightKg: 75, goal: 'maintain' });
    expect(r.calorieTarget).toBe(2400);
  });

  it('macro calories roughly sum to calorie target', () => {
    const r = computeTargets({ tdee: 2500, weightKg: 80, goal: 'lose' });
    const totalCals = r.proteinTarget * 4 + r.carbsTarget * 4 + r.fatTarget * 9;
    // allow ±5 kcal rounding tolerance
    expect(Math.abs(totalCals - r.calorieTarget)).toBeLessThanOrEqual(5);
  });
});

describe('computeTimeToGoal', () => {
  it('maintain → null', () => {
    const r = computeTimeToGoal({ weightKg: 80, goalWeightKg: 75, goal: 'maintain' });
    expect(r.timeToGoalDays).toBeNull();
    expect(r.estimatedGoalDate).toBeNull();
  });

  it('null goalWeightKg → null', () => {
    const r = computeTimeToGoal({ weightKg: 80, goalWeightKg: null, goal: 'lose' });
    expect(r.timeToGoalDays).toBeNull();
  });

  it('lose 5 kg at 0.5 kg/week = 10 weeks = 70 days', () => {
    const r = computeTimeToGoal({ weightKg: 80, goalWeightKg: 75, goal: 'lose' });
    expect(r.timeToGoalDays).toBe(70);
    expect(r.estimatedGoalDate).toBeTruthy();
  });

  it('gain 4 kg at 0.4 kg/week = 10 weeks = 70 days', () => {
    const r = computeTimeToGoal({ weightKg: 70, goalWeightKg: 74, goal: 'gain' });
    expect(r.timeToGoalDays).toBe(70);
  });

  it('difference < 0.5 kg → null (already at goal)', () => {
    const r = computeTimeToGoal({ weightKg: 80, goalWeightKg: 80.3, goal: 'gain' });
    expect(r.timeToGoalDays).toBeNull();
  });
});

describe('computeAll', () => {
  it('computes full pipeline without throwing', () => {
    const r = computeAll({
      sex: 'male',
      age: 25,
      heightCm: 175,
      weightKg: 80,
      stepsPerWeek: 56000,
      gymHoursPerWeek: 3,
      goal: 'lose',
      goalWeightKg: 72,
    });

    expect(r.bmr).toBeGreaterThan(0);
    expect(r.tdee).toBeGreaterThan(r.bmr);
    expect(r.targets.calorieTarget).toBeLessThan(r.tdee);
    expect(r.targets.proteinTarget).toBe(160);
    expect(r.timeToGoal.timeToGoalDays).toBeGreaterThan(0);
  });

  it('maintain goal → null time to goal', () => {
    const r = computeAll({
      sex: 'female',
      age: 30,
      heightCm: 165,
      weightKg: 60,
      stepsPerWeek: 42000,
      gymHoursPerWeek: 0,
      goal: 'maintain',
      goalWeightKg: null,
    });
    expect(r.timeToGoal.timeToGoalDays).toBeNull();
    expect(r.targets.calorieTarget).toBe(r.tdee);
  });
});
