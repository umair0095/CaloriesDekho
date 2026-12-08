import {
  workoutBurnFor, stepBurn, dayEnergy, dayActivityBurn, activityMet,
  estimateWorkoutBurn, findWorkoutSubtype, workoutBurn,
} from '../energyService';
import type { DailyLog, User } from '../../types';

const baseUser = { weight: 80, height: 178, bmr: 1700 } as Pick<User, 'weight' | 'height' | 'bmr'>;

function logWith(partial: Partial<DailyLog>): DailyLog {
  return { date: '2026-06-01', entries: [], ...partial } as DailyLog;
}

describe('energyService', () => {
  describe('activityMet', () => {
    it('maps known activities and gym prefixes', () => {
      expect(activityMet('Cardio')).toBe(7);
      expect(activityMet('Gym: Chest, Back')).toBe(5);
      expect(activityMet('Unknown')).toBe(5); // fallback
      expect(activityMet(undefined)).toBe(5);
    });
  });

  describe('workoutBurnFor', () => {
    it('uses minutes × MET × kg × 0.0175', () => {
      // 30 min strength (MET 5) at 80 kg = 30*5*80*0.0175 = 210
      expect(Math.round(workoutBurnFor(30, 'Strength', 80))).toBe(210);
    });
    it('is 0 for no duration or no weight', () => {
      expect(workoutBurnFor(0, 'Cardio', 80)).toBe(0);
      expect(workoutBurnFor(30, 'Cardio', 0)).toBe(0);
    });
  });

  describe('stepBurn', () => {
    it('scales with steps, weight and height-derived stride', () => {
      // stride = 178*0.415/100 = 0.7387 m; 10000 steps = 7.387 km; ×80×0.53 ≈ 313
      expect(Math.round(stepBurn(10000, 80, 178))).toBe(313);
    });
    it('falls back to a default stride without height', () => {
      // stride 0.71 m; 10000 steps = 7.1 km; ×80×0.53 ≈ 301
      expect(Math.round(stepBurn(10000, 80, 0))).toBe(301);
    });
    it('is 0 for no steps', () => {
      expect(stepBurn(0, 80, 178)).toBe(0);
    });
  });

  describe('dayEnergy', () => {
    it('builds out = BMR + steps + workouts and net = intake − out', () => {
      const log = logWith({
        steps: 10000,
        exerciseMinutes: 30,
        exerciseTitle: 'Strength',
        manualNutrition: { calories: 2000, protein: 0, carbs: 0, fat: 0 },
      });
      const e = dayEnergy(log, baseUser);
      expect(e.stepsBurn).toBe(313);
      expect(e.workoutBurn).toBe(210);
      expect(e.activityBurn).toBe(523);
      expect(e.bmr).toBe(1700);
      expect(e.out).toBe(2223);
      expect(e.intake).toBe(2000);
      expect(e.net).toBe(2000 - 2223); // −223, a deficit
      expect(e.hasBmr).toBe(true);
    });

    it('flags missing BMR', () => {
      const e = dayEnergy(logWith({ steps: 5000 }), { ...baseUser, bmr: 0 });
      expect(e.hasBmr).toBe(false);
      expect(e.bmr).toBe(0);
    });

    it('honours a weight override', () => {
      const log = logWith({ exerciseMinutes: 60, exerciseTitle: 'Cardio' });
      const profile = dayEnergy(log, baseUser).workoutBurn;
      const override = dayEnergy(log, baseUser, 100).workoutBurn;
      expect(override).toBeGreaterThan(profile);
    });
  });

  describe('dayActivityBurn', () => {
    it('sums steps + workout burn', () => {
      const log = logWith({ steps: 10000, exerciseMinutes: 30, exerciseTitle: 'Strength' });
      expect(dayActivityBurn(log, baseUser)).toBe(523);
    });
    it('is 0 with no activity', () => {
      expect(dayActivityBurn(logWith({}), baseUser)).toBe(0);
    });
  });

  describe('estimateWorkoutBurn (detailed)', () => {
    it('scales base MET by intensity for non-distance subtypes', () => {
      const light = estimateWorkoutBurn({ activity: 'Strength', subtype: 'freeweights', intensity: 'light', minutes: 30, weightKg: 80 });
      const vigorous = estimateWorkoutBurn({ activity: 'Strength', subtype: 'freeweights', intensity: 'vigorous', minutes: 30, weightKg: 80 });
      // base 5: light 0.75×5=3.75 → 30×3.75×80×0.0175=157.5; vigorous 1.25×5=6.25 → 262.5
      expect(light).toBe(158);
      expect(vigorous).toBe(263);
    });

    it('uses speed→MET for distance subtypes (running)', () => {
      // 10 km in 60 min = 10 km/h → MET ≈ 0.98×10 = 9.8 → 60×9.8×80×0.0175 = 823
      expect(estimateWorkoutBurn({ activity: 'Cardio', subtype: 'running', minutes: 60, distanceKm: 10, weightKg: 80 })).toBe(823);
    });

    it('running cost is distance-driven (~1 kcal/kg/km), so pace barely changes a fixed distance', () => {
      const slow = estimateWorkoutBurn({ activity: 'Cardio', subtype: 'running', minutes: 60, distanceKm: 8, weightKg: 80 });
      const fast = estimateWorkoutBurn({ activity: 'Cardio', subtype: 'running', minutes: 40, distanceKm: 8, weightKg: 80 });
      expect(fast).toBe(slow);
    });

    it('a longer run burns more', () => {
      const short = estimateWorkoutBurn({ activity: 'Cardio', subtype: 'running', minutes: 30, distanceKm: 5, weightKg: 80 });
      const long = estimateWorkoutBurn({ activity: 'Cardio', subtype: 'running', minutes: 60, distanceKm: 10, weightKg: 80 });
      expect(long).toBeGreaterThan(short);
    });

    it('falls back to plain activity MET without a subtype', () => {
      expect(estimateWorkoutBurn({ activity: 'Cardio', minutes: 30, weightKg: 80 })).toBe(Math.round(workoutBurnFor(30, 'Cardio', 80)));
    });

    it('workoutBurn(log) reads stored subtype/intensity/distance', () => {
      const log = logWith({ exerciseTitle: 'Cardio', exerciseSubtype: 'running', exerciseMinutes: 60, exerciseDistanceKm: 10 });
      expect(workoutBurn(log, 80)).toBe(823);
    });

    it('findWorkoutSubtype resolves within an activity', () => {
      expect(findWorkoutSubtype('Cardio', 'running')?.distance).toBe(true);
      expect(findWorkoutSubtype('Strength', 'machines')?.baseMet).toBe(4);
      expect(findWorkoutSubtype('Cardio', 'nope')).toBeUndefined();
    });
  });
});
