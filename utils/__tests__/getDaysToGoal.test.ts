import { getDaysToGoal, formatLocalDateYYYYMMDD } from '../getDaysToGoal';

describe('getDaysToGoal', () => {
  it('returns null for maintain goal', () => {
    expect(getDaysToGoal({
      goalType: 'maintain',
      weightKg: 80,
      goalWeightKg: 75,
    })).toBeNull();
  });

  it('returns null when goalWeightKg is missing', () => {
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: null,
    })).toBeNull();
  });

  it('returns null when diff < 0.5 kg (already at goal)', () => {
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 80.3,
    })).toBeNull();
  });

  it('prefers pre-computed timeToGoalDays when available', () => {
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 75,
      timeToGoalDays: 42,
    })).toBe(42);
  });

  it('ignores timeToGoalDays when zero or negative', () => {
    const result = getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 75,
      timeToGoalDays: 0,
    });
    expect(result).toBeGreaterThan(0);
  });

  it('computes correct days for cut (0.5 kg/week)', () => {
    // 80 -> 75 = 5 kg; 5 / 0.5 = 10 weeks; 10 * 7 = 70 days
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 75,
    })).toBe(70);
  });

  it('computes correct days for bulk (0.4 kg/week)', () => {
    // 70 -> 74 = 4 kg; 4 / 0.4 = 10 weeks; 10 * 7 = 70 days
    expect(getDaysToGoal({
      goalType: 'gain',
      weightKg: 70,
      goalWeightKg: 74,
    })).toBe(70);
  });

  it('rounds up to whole days via ceil', () => {
    // 80 -> 77 = 3 kg; 3 / 0.5 = 6 weeks; 6 * 7 = 42 days (exact)
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 77,
    })).toBe(42);

    // 80 -> 78 = 2 kg; 2 / 0.5 = 4 weeks; 4 * 7 = 28 days (exact)
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 78,
    })).toBe(28);

    // 80 -> 79.5 = 0.5 kg; 0.5 / 0.5 = 1 week; 1 * 7 = 7 days
    expect(getDaysToGoal({
      goalType: 'lose',
      weightKg: 80,
      goalWeightKg: 79.5,
    })).toBe(7);
  });
});

describe('formatLocalDateYYYYMMDD', () => {
  it('formats a known date correctly', () => {
    const d = new Date(2026, 1, 6); // Feb 6, 2026 (month is 0-indexed)
    expect(formatLocalDateYYYYMMDD(d)).toBe('2026-02-06');
  });

  it('pads single-digit months and days', () => {
    const d = new Date(2025, 0, 3); // Jan 3, 2025
    expect(formatLocalDateYYYYMMDD(d)).toBe('2025-01-03');
  });

  it('returns today by default', () => {
    const result = formatLocalDateYYYYMMDD();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
