import { validateProfile, isValid } from '../profileValidation';

describe('validateProfile', () => {
  const valid = {
    name: 'Umair',
    sex: 'male' as const,
    age: 25,
    heightCm: 175,
    weightKg: 80,
    goal: 'lose' as const,
    goalWeightKg: 72,
    stepsPerWeek: 56000,
    gymHoursPerWeek: 3,
  };

  it('returns no errors for valid input', () => {
    const errors = validateProfile(valid);
    expect(isValid(errors)).toBe(true);
  });

  it('requires name', () => {
    const errors = validateProfile({ ...valid, name: '' });
    expect(errors.name).toBeTruthy();
  });

  it('validates age range', () => {
    expect(validateProfile({ ...valid, age: 12 }).age).toBeTruthy();
    expect(validateProfile({ ...valid, age: 91 }).age).toBeTruthy();
    expect(validateProfile({ ...valid, age: 13 }).age).toBeUndefined();
    expect(validateProfile({ ...valid, age: 90 }).age).toBeUndefined();
  });

  it('validates height range', () => {
    expect(validateProfile({ ...valid, heightCm: 99 }).heightCm).toBeTruthy();
    expect(validateProfile({ ...valid, heightCm: 231 }).heightCm).toBeTruthy();
    expect(validateProfile({ ...valid, heightCm: 100 }).heightCm).toBeUndefined();
  });

  it('validates weight range', () => {
    expect(validateProfile({ ...valid, weightKg: 29 }).weightKg).toBeTruthy();
    expect(validateProfile({ ...valid, weightKg: 301 }).weightKg).toBeTruthy();
  });

  it('validates goal type', () => {
    expect(validateProfile({ ...valid, goal: 'invalid' }).goal).toBeTruthy();
  });

  it('lose goal: goalWeight must be < weightKg', () => {
    const errors = validateProfile({ ...valid, goal: 'lose', goalWeightKg: 85, weightKg: 80 });
    expect(errors.goalWeightKg).toMatch(/less than/i);
  });

  it('gain goal: goalWeight must be > weightKg', () => {
    const errors = validateProfile({ ...valid, goal: 'gain', goalWeightKg: 70, weightKg: 80 });
    expect(errors.goalWeightKg).toMatch(/greater than/i);
  });

  it('maintain goal: goalWeight not required', () => {
    const errors = validateProfile({ ...valid, goal: 'maintain', goalWeightKg: null });
    expect(isValid(errors)).toBe(true);
  });

  it('phone optional but validates length if provided', () => {
    expect(validateProfile({ ...valid, phoneNumber: '123' }).phoneNumber).toBeTruthy();
    expect(validateProfile({ ...valid, phoneNumber: '1234567890' }).phoneNumber).toBeUndefined();
  });
});
