import {
  adjustMacrosWithDriver,
  balanceMacrosToCalorieGoal,
  macroKcalFromGrams,
  scaleMacrosToCalorieGoal,
} from '../../lib/macroCalorieBudget';

describe('adjustMacrosWithDriver', () => {
  it('keeps the driver macro and shifts kcal to companions', () => {
    const cal = 2000;
    const base = balanceMacrosToCalorieGoal(cal, 150, 200, 67, 500);
    expect(macroKcalFromGrams(base.protein, base.carbs, base.fat)).toBe(cal);

    const up = adjustMacrosWithDriver(cal, base, 'protein', 160, 500);
    expect(up.protein).toBe(160);
    expect(macroKcalFromGrams(up.protein, up.carbs, up.fat)).toBe(cal);
    expect(up.carbs + up.fat).toBeLessThan(base.carbs + base.fat);
  });

  it('adds kcal to companions when the driver decreases', () => {
    const cal = 2000;
    const base = balanceMacrosToCalorieGoal(cal, 150, 200, 67, 500);
    const down = adjustMacrosWithDriver(cal, base, 'protein', 140, 500);
    expect(down.protein).toBe(140);
    expect(macroKcalFromGrams(down.protein, down.carbs, down.fat)).toBe(cal);
    expect(down.carbs + down.fat).toBeGreaterThan(base.carbs + base.fat);
  });
});

describe('scaleMacrosToCalorieGoal', () => {
  it('scales macros to a new calorie goal', () => {
    const base = balanceMacrosToCalorieGoal(2000, 150, 200, 67, 500);
    const scaled = scaleMacrosToCalorieGoal(2500, base.protein, base.carbs, base.fat, 500);
    expect(macroKcalFromGrams(scaled.protein, scaled.carbs, scaled.fat)).toBe(2500);
  });
});
