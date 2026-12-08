import React, { useMemo, useState } from 'react';
import { OnboardingProvider, useOnboarding } from './state/OnboardingContext';
import { OnboardingStepProvider } from './state/OnboardingStepContext';
import { SliderEditProvider } from './state/SliderEditContext';
import WelcomeScreen from './screens/WelcomeScreen';
import GoalScreen from './screens/GoalScreen';
import SafetyScreen from './screens/SafetyScreen';
import SummaryScreen from './screens/SummaryScreen';
import {
  AgeStepScreen,
  BmrOnlyStepScreen,
  CalorieTargetStepScreen,
  GymStepScreen,
  HeightStepScreen,
  MaintainPlanStepScreen,
  SexStepScreen,
  StepsStepScreen,
  TargetWeightStepScreen,
  TdeeOnlyStepScreen,
  WeightStepScreen,
} from './screens/oneFieldSteps';
import type { User } from '../types';
import type { OnboardingState } from './state/OnboardingContext';

type StepKey =
  | 'welcome'
  | 'sex'
  | 'age'
  | 'height'
  | 'weight'
  | 'steps'
  | 'gym'
  | 'bmr'
  | 'tdee'
  | 'goal'
  | 'maintainPlan'
  | 'targetWeight'
  | 'calories'
  | 'safety'
  | 'summary';

type StepEntry = {
  key: StepKey;
  Component: React.ComponentType<{
    onNext: () => void;
    onBack: () => void;
    onComplete?: (userId: string, savedUser?: User) => void | Promise<void>;
  }>;
};

const PREFIX: StepEntry[] = [
  { key: 'welcome', Component: WelcomeScreen },
  { key: 'sex', Component: SexStepScreen },
  { key: 'age', Component: AgeStepScreen },
  { key: 'height', Component: HeightStepScreen },
  { key: 'weight', Component: WeightStepScreen },
  { key: 'steps', Component: StepsStepScreen },
  { key: 'gym', Component: GymStepScreen },
  { key: 'bmr', Component: BmrOnlyStepScreen },
  { key: 'tdee', Component: TdeeOnlyStepScreen },
  { key: 'goal', Component: GoalScreen },
];

const TAIL_MAINTAIN: StepEntry[] = [
  { key: 'maintainPlan', Component: MaintainPlanStepScreen },
  { key: 'safety', Component: SafetyScreen },
  { key: 'summary', Component: SummaryScreen },
];

const TAIL_CHANGE: StepEntry[] = [
  { key: 'targetWeight', Component: TargetWeightStepScreen },
  { key: 'calories', Component: CalorieTargetStepScreen },
  { key: 'safety', Component: SafetyScreen },
  { key: 'summary', Component: SummaryScreen },
];

function buildScreens(tail: 'none' | 'maintain' | 'change'): StepEntry[] {
  if (tail === 'none') return PREFIX;
  return [...PREFIX, ...(tail === 'maintain' ? TAIL_MAINTAIN : TAIL_CHANGE)];
}

interface OnboardingNavigatorProps {
  onComplete: (userId: string, savedUser?: User) => void | Promise<void>;
  /** Optional pre-fill when resuming (e.g. measurements). */
  prefill?: Partial<OnboardingState>;
}

function OnboardingFlowInner({ onComplete }: { onComplete: OnboardingNavigatorProps['onComplete'] }) {
  const { state } = useOnboarding();
  const [tail, setTail] = useState<'none' | 'maintain' | 'change'>('none');
  const [step, setStep] = useState(0);

  const screens = useMemo(() => buildScreens(tail), [tail]);

  const stepDisplay = Math.min(step + 1, Math.max(1, screens.length));
  const total = screens.length;

  const handleBack = () => {
    if (step === PREFIX.length && tail !== 'none') {
      setTail('none');
      setStep(PREFIX.length - 1);
      return;
    }
    if (step < PREFIX.length && tail !== 'none') {
      setTail('none');
    }
    if (step > 0) setStep((s) => s - 1);
  };

  const handleNext = () => {
    const key = screens[step]?.key;
    if (key === 'goal') {
      const nextTail = state.goal === 'maintain' ? 'maintain' : 'change';
      setTail(nextTail);
      const list = buildScreens(nextTail);
      setStep((prev) => Math.min(prev + 1, list.length - 1));
      return;
    }
    setStep((prev) => Math.min(prev + 1, screens.length - 1));
  };

  const entry = screens[step];
  const Current = entry?.Component ?? WelcomeScreen;
  const isSummary = entry?.key === 'summary';

  return (
    <OnboardingStepProvider step={stepDisplay} total={total}>
      <Current onNext={handleNext} onBack={handleBack} onComplete={isSummary ? onComplete : undefined} />
    </OnboardingStepProvider>
  );
}

export default function OnboardingNavigator({ onComplete, prefill }: OnboardingNavigatorProps) {
  return (
    <OnboardingProvider prefill={prefill}>
      <SliderEditProvider>
        <OnboardingFlowInner onComplete={onComplete} />
      </SliderEditProvider>
    </OnboardingProvider>
  );
}
