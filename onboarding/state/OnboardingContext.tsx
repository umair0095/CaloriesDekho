import React, { createContext, useContext, useState, ReactNode } from 'react';
import { DEFAULT_STEPS_PER_WEEK, DEFAULT_GYM_HOURS_PER_WEEK } from '../../utils/calculations';

export interface OnboardingState {
  // Basic Info
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  heightUnit: 'cm' | 'ft';
  weightKg: number;
  weightUnit: 'kg' | 'lb';
  stepsPerWeek: number;
  gymHoursPerWeek: number;
  
  // Calculated values
  bmr: number;
  tdee: number;
  
  // Goal
  goal: 'lose' | 'maintain' | 'gain';
  targetWeightKg: number;
  paceKgPerWeek: number;
  calorieTarget: number;
  
  // Safety
  hasConfirmedOverride: boolean;
}

interface OnboardingContextType {
  state: OnboardingState;
  setSex: (sex: 'male' | 'female') => void;
  setAge: (age: number) => void;
  setHeightCm: (cm: number) => void;
  setHeightUnit: (unit: 'cm' | 'ft') => void;
  setWeightKg: (kg: number) => void;
  setWeightUnit: (unit: 'kg' | 'lb') => void;
  setStepsPerWeek: (steps: number) => void;
  setGymHoursPerWeek: (hours: number) => void;
  setBmr: (bmr: number) => void;
  setTdee: (tdee: number) => void;
  setGoal: (goal: OnboardingState['goal']) => void;
  setTargetWeightKg: (kg: number) => void;
  setPaceKgPerWeek: (pace: number) => void;
  setCalorieTarget: (calories: number) => void;
  setHasConfirmedOverride: (confirmed: boolean) => void;
  reset: () => void;
}

const initialState: OnboardingState = {
  sex: 'male',
  age: 25,
  heightCm: 175,
  heightUnit: 'cm',
  weightKg: 70,
  weightUnit: 'kg',
  stepsPerWeek: DEFAULT_STEPS_PER_WEEK,
  gymHoursPerWeek: DEFAULT_GYM_HOURS_PER_WEEK,
  bmr: 0,
  tdee: 0,
  goal: 'maintain',
  targetWeightKg: 70,
  paceKgPerWeek: 0.5,
  calorieTarget: 0,
  hasConfirmedOverride: false,
};

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export const OnboardingProvider: React.FC<{
  children: ReactNode;
  /** Pre-fill the form when re-editing an existing profile. */
  prefill?: Partial<OnboardingState>;
}> = ({ children, prefill }) => {
  const [state, setState] = useState<OnboardingState>({
    ...initialState,
    ...prefill,
  });

  const setSex = (sex: 'male' | 'female') => setState(prev => ({ ...prev, sex }));
  const setAge = (age: number) => setState(prev => ({ ...prev, age }));
  const setHeightCm = (heightCm: number) => setState(prev => ({ ...prev, heightCm }));
  const setHeightUnit = (heightUnit: 'cm' | 'ft') => setState(prev => ({ ...prev, heightUnit }));
  const setWeightKg = (weightKg: number) => setState(prev => ({ ...prev, weightKg }));
  const setWeightUnit = (weightUnit: 'kg' | 'lb') => setState(prev => ({ ...prev, weightUnit }));
  const setStepsPerWeek = (stepsPerWeek: number) => setState(prev => ({ ...prev, stepsPerWeek }));
  const setGymHoursPerWeek = (gymHoursPerWeek: number) => setState(prev => ({ ...prev, gymHoursPerWeek }));
  const setBmr = (bmr: number) => setState(prev => ({ ...prev, bmr }));
  const setTdee = (tdee: number) => setState(prev => ({ ...prev, tdee }));
  const setGoal = (goal: OnboardingState['goal']) => setState(prev => ({ ...prev, goal }));
  const setTargetWeightKg = (targetWeightKg: number) => setState(prev => ({ ...prev, targetWeightKg }));
  const setPaceKgPerWeek = (paceKgPerWeek: number) => setState(prev => ({ ...prev, paceKgPerWeek }));
  const setCalorieTarget = (calorieTarget: number) => setState(prev => ({ ...prev, calorieTarget }));
  const setHasConfirmedOverride = (hasConfirmedOverride: boolean) => 
    setState(prev => ({ ...prev, hasConfirmedOverride }));
  const reset = () => setState(initialState);

  return (
    <OnboardingContext.Provider
      value={{
        state,
        setSex,
        setAge,
        setHeightCm,
        setHeightUnit,
        setWeightKg,
        setWeightUnit,
        setStepsPerWeek,
        setGymHoursPerWeek,
        setBmr,
        setTdee,
        setGoal,
        setTargetWeightKg,
        setPaceKgPerWeek,
        setCalorieTarget,
        setHasConfirmedOverride,
        reset,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within OnboardingProvider');
  }
  return context;
};
