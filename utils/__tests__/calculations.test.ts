import {
  calculateBMR,
  calculateBmrFromInput,
  calculateTdeeFromStepsAndGym,
  activityLevelToStepsAndGym,
  KCAL_PER_STEP,
  KCAL_PER_GYM_HOUR,
  KCAL_PER_TRAINING_HOUR,
  TEF_MULTIPLIER,
  DEFAULT_STEPS_PER_WEEK,
  DEFAULT_GYM_HOURS_PER_WEEK,
} from '../calculations';

describe('calculateBMR (Katch-McArdle everywhere)', () => {
  it('uses measured body fat when supplied', () => {
    // Katch-McArdle: 370 + 21.6 × (70 × (1−0.20)) = 370 + 21.6×56 = 1579.6 → 1580
    expect(calculateBMR(70, 175, 25, 'male', 20)).toBe(1580);
  });

  it('estimates body fat (Deurenberg) when none is given — male', () => {
    // BMI 22.857 → BF 16.98% → LBM 58.115 → 370 + 21.6×58.115 = 1625.28 → 1625
    expect(calculateBMR(70, 175, 25, 'male')).toBe(1625);
    // 0 / invalid body fat behaves the same as "not set"
    expect(calculateBMR(70, 175, 25, 'male', 0)).toBe(1625);
  });

  it('estimates body fat (Deurenberg) when none is given — female', () => {
    // BMI 22.039 → BF 27.95% → LBM 43.232 → 370 + 21.6×43.232 = 1303.82 → 1304
    expect(calculateBMR(60, 165, 30, 'female')).toBe(1304);
  });

  it('the typed input path also uses Katch-McArdle', () => {
    expect(calculateBmrFromInput({
      weightKg: 70, heightCm: 175, age: 25, sex: 'male', bodyFatPercent: 20,
    })).toBe(1580);
    expect(calculateBmrFromInput({
      weightKg: 70, heightCm: 175, age: 25, sex: 'male',
    })).toBe(1625); // body fat estimated
  });
});

describe('calculateTdeeFromStepsAndGym', () => {
  const bmr = 1674; // Male, 70 kg, 175 cm, 25 yrs

  it('with 0 steps and 0 gym, TDEE = BMR * 1.10', () => {
    const result = calculateTdeeFromStepsAndGym({ bmr, stepsPerWeek: 0, gymHoursPerWeek: 0 });
    expect(result.neat).toBe(0);
    expect(result.eat).toBe(0);
    // TEF = bmr * 0.10 = 167.4 → 167
    expect(result.tef).toBe(Math.round(bmr * (TEF_MULTIPLIER - 1)));
    // TDEE = 1674 * 1.10 = 1841.4 → 1841
    expect(result.tdee).toBe(Math.round(bmr * TEF_MULTIPLIER));
  });

  it('typical values: 56000 weekly steps (8k/day), 3 gym hrs/week', () => {
    const result = calculateTdeeFromStepsAndGym({ bmr, stepsPerWeek: 56000, gymHoursPerWeek: 3 });

    const expectedNeat = (56000 / 7) * KCAL_PER_STEP; // 8000 * 0.04 = 320
    const expectedEat = (3 * KCAL_PER_TRAINING_HOUR) / 7; // 150
    const base = bmr + expectedNeat + expectedEat; // 2144
    const expectedTdee = Math.round(base * TEF_MULTIPLIER); // 2358

    expect(result.neat).toBe(Math.round(expectedNeat));
    expect(result.eat).toBe(Math.round(expectedEat));
    expect(result.tdee).toBe(expectedTdee);
  });

  it('high values: 105000 weekly steps (15k/day), 10 gym hrs/week', () => {
    const result = calculateTdeeFromStepsAndGym({ bmr, stepsPerWeek: 105000, gymHoursPerWeek: 10 });

    const expectedNeat = (105000 / 7) * KCAL_PER_STEP; // 15000 * 0.04 = 600
    const expectedEat = (10 * KCAL_PER_TRAINING_HOUR) / 7; // 500
    const base = bmr + expectedNeat + expectedEat; // 2774
    const expectedTdee = Math.round(base * TEF_MULTIPLIER); // 3051

    expect(result.neat).toBe(Math.round(expectedNeat));
    expect(result.eat).toBe(Math.round(expectedEat));
    expect(result.tdee).toBe(expectedTdee);
  });

  it('extreme cap: 280000 weekly steps (40k/day), 25 gym hrs/week', () => {
    const result = calculateTdeeFromStepsAndGym({ bmr, stepsPerWeek: 280000, gymHoursPerWeek: 25 });

    const expectedNeat = (280000 / 7) * KCAL_PER_STEP; // 40000 * 0.04 = 1600
    const expectedEat = (25 * KCAL_PER_GYM_HOUR) / 7; // 1250
    const base = bmr + expectedNeat + expectedEat; // 4524
    const expectedTdee = Math.round(base * TEF_MULTIPLIER); // 4976

    expect(result.neat).toBe(Math.round(expectedNeat));
    expect(result.eat).toBe(Math.round(expectedEat));
    expect(result.tdee).toBe(expectedTdee);
  });

  it('returns whole-number rounded outputs', () => {
    const result = calculateTdeeFromStepsAndGym({ bmr: 1500, stepsPerWeek: 54439, gymHoursPerWeek: 2.5 });
    expect(Number.isInteger(result.neat)).toBe(true);
    expect(Number.isInteger(result.eat)).toBe(true);
    expect(Number.isInteger(result.tef)).toBe(true);
    expect(Number.isInteger(result.tdee)).toBe(true);
  });

  describe('body-aware (weight + height given)', () => {
    it('NEAT, EAT and TDEE scale with body size', () => {
      const light = calculateTdeeFromStepsAndGym({ bmr: 1500, stepsPerWeek: 56000, gymHoursPerWeek: 3, weightKg: 55, heightCm: 165 });
      const heavy = calculateTdeeFromStepsAndGym({ bmr: 1500, stepsPerWeek: 56000, gymHoursPerWeek: 3, weightKg: 100, heightCm: 185 });
      expect(heavy.neat).toBeGreaterThan(light.neat);
      expect(heavy.eat).toBeGreaterThan(light.eat);
      expect(heavy.tdee).toBeGreaterThan(light.tdee);
    });

    it('matches the body-aware formula for a known case', () => {
      const r = calculateTdeeFromStepsAndGym({ bmr: 1674, stepsPerWeek: 56000, gymHoursPerWeek: 3, weightKg: 70, heightCm: 175 });
      const strideM = (175 * 0.415) / 100;
      const neat = ((((56000 * strideM) / 1000) * 70 * 0.53)) / 7;
      const eat = (3 * 60 * 6 * 70 * 0.0175) / 7;
      expect(r.tdee).toBe(Math.round((1674 + neat + eat) * 1.10));
    });

    it('falls back to flat rates when no weight is given', () => {
      const flat = calculateTdeeFromStepsAndGym({ bmr: 1674, stepsPerWeek: 56000, gymHoursPerWeek: 3 });
      expect(flat.neat).toBe(320); // 8000 steps × 0.04
    });
  });
});

describe('activityLevelToStepsAndGym', () => {
  it('maps sedentary correctly', () => {
    expect(activityLevelToStepsAndGym('sedentary')).toEqual({ stepsPerWeek: 28000, gymHoursPerWeek: 0 });
  });

  it('maps light correctly', () => {
    expect(activityLevelToStepsAndGym('light')).toEqual({ stepsPerWeek: 49000, gymHoursPerWeek: 1.5 });
  });

  it('maps moderate correctly', () => {
    expect(activityLevelToStepsAndGym('moderate')).toEqual({ stepsPerWeek: 63000, gymHoursPerWeek: 3 });
  });

  it('maps active correctly', () => {
    expect(activityLevelToStepsAndGym('active')).toEqual({ stepsPerWeek: 84000, gymHoursPerWeek: 5 });
  });

  it('maps very_active correctly', () => {
    expect(activityLevelToStepsAndGym('very_active')).toEqual({ stepsPerWeek: 105000, gymHoursPerWeek: 7 });
  });

  it('falls back to defaults for unknown', () => {
    expect(activityLevelToStepsAndGym('invalid')).toEqual({ stepsPerWeek: DEFAULT_STEPS_PER_WEEK, gymHoursPerWeek: DEFAULT_GYM_HOURS_PER_WEEK });
  });

  it('falls back to defaults for undefined', () => {
    expect(activityLevelToStepsAndGym(undefined)).toEqual({ stepsPerWeek: DEFAULT_STEPS_PER_WEEK, gymHoursPerWeek: DEFAULT_GYM_HOURS_PER_WEEK });
  });
});
