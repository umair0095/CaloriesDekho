/**
 * Field-level validation for profile & fitness editing.
 *
 * Returns a Record<string, string> keyed by field name.
 * Empty record = all valid.
 */

export type GoalType = 'lose' | 'maintain' | 'gain';

export interface ProfileFields {
  name?: string;
  phoneNumber?: string;
  age?: number | string;
  sex?: string;
  heightCm?: number;
  weightKg?: number;
  goal?: string;
  goalWeightKg?: number | null;
  stepsPerWeek?: number;
  gymHoursPerWeek?: number;
}

export type ProfileErrors = Record<string, string>;

/** Validate all editable profile fields. Returns field-keyed errors. */
export function validateProfile(fields: ProfileFields): ProfileErrors {
  const errors: ProfileErrors = {};

  // Name
  const name = (fields.name ?? '').trim();
  if (!name) {
    errors.name = 'Name is required';
  }

  // Phone (optional but basic length check if provided)
  const phone = (fields.phoneNumber ?? '').trim();
  if (phone && (phone.length < 7 || phone.length > 20)) {
    errors.phoneNumber = 'Phone number should be 7–20 characters';
  }

  // Age
  const age = Number(fields.age);
  if (!Number.isFinite(age) || age < 13 || age > 90) {
    errors.age = 'Age must be between 13 and 90';
  }

  // Sex
  if (fields.sex !== 'male' && fields.sex !== 'female') {
    errors.sex = 'Select male or female';
  }

  // Height
  const h = Number(fields.heightCm);
  if (!Number.isFinite(h) || h < 100 || h > 230) {
    errors.heightCm = 'Height must be between 100 and 230 cm';
  }

  // Weight
  const w = Number(fields.weightKg);
  if (!Number.isFinite(w) || w < 30 || w > 300) {
    errors.weightKg = 'Weight must be between 30 and 300 kg';
  }

  // Goal type
  const validGoals: string[] = ['lose', 'maintain', 'gain'];
  if (!fields.goal || !validGoals.includes(fields.goal)) {
    errors.goal = 'Select a valid goal (lose / maintain / gain)';
  }

  // Goal weight (only required if not maintain)
  if (fields.goal && fields.goal !== 'maintain') {
    const gw = fields.goalWeightKg;
    if (gw == null) {
      errors.goalWeightKg = 'Goal weight is required for lose/gain goals';
    } else {
      const gwNum = Number(gw);
      if (!Number.isFinite(gwNum) || gwNum < 30 || gwNum > 300) {
        errors.goalWeightKg = 'Goal weight must be between 30 and 300 kg';
      } else if (Number.isFinite(w)) {
        if (fields.goal === 'lose' && gwNum >= w) {
          errors.goalWeightKg = 'Goal weight must be less than current weight for a cut goal';
        }
        if (fields.goal === 'gain' && gwNum <= w) {
          errors.goalWeightKg = 'Goal weight must be greater than current weight for a bulk goal';
        }
      }
    }
  }

  // Steps
  const steps = Number(fields.stepsPerWeek);
  if (Number.isFinite(steps) && (steps < 0 || steps > 280000)) {
    errors.stepsPerWeek = 'Weekly steps must be 0–280,000';
  }

  // Gym hours
  const gym = Number(fields.gymHoursPerWeek);
  if (Number.isFinite(gym) && (gym < 0 || gym > 25)) {
    errors.gymHoursPerWeek = 'Gym hours must be 0–25 per week';
  }

  return errors;
}

/** Returns true if the errors object has no entries. */
export function isValid(errors: ProfileErrors): boolean {
  return Object.keys(errors).length === 0;
}
