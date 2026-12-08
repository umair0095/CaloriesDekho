import { sanitizeProfileForServer } from '../../lib/sanitizeProfileForServer';
import type { User } from '../../types';

const baseUser = (): User => ({
  id: 'u1',
  email: 'a@b.com',
  name: 'Test User',
  age: 30,
  sex: 'male',
  height: 175,
  weight: 80,
  stepsPerWeek: 50000,
  gymHoursPerWeek: 3,
  goal: 'lose',
  targetWeight: 75,
  bmr: 1800,
  tdee: 2400,
  dailyCalories: 2000,
  proteinTarget: 400,
  carbsTarget: 400,
  fatTarget: 250,
});

describe('sanitizeProfileForServer', () => {
  it('clamps fat target to server max (200g)', () => {
    const u = sanitizeProfileForServer(baseUser());
    expect(u.fatTarget).toBe(200);
    expect(u.macros?.fat).toBe(200);
  });
});
