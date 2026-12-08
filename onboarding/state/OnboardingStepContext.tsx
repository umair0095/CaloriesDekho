import React, { createContext, useContext } from 'react';

export type OnboardingStepMeta = {
  step: number;
  total: number;
};

const OnboardingStepContext = createContext<OnboardingStepMeta>({ step: 1, total: 1 });

export function OnboardingStepProvider({
  step,
  total,
  children,
}: {
  step: number;
  total: number;
  children: React.ReactNode;
}) {
  return <OnboardingStepContext.Provider value={{ step, total }}>{children}</OnboardingStepContext.Provider>;
}

export function useOnboardingStep(): OnboardingStepMeta {
  return useContext(OnboardingStepContext);
}
