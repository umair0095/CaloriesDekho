import React, { createContext, useContext, type ReactNode } from 'react';

const OnboardingFieldCenteredContext = createContext(false);

export function OnboardingFieldLayoutProvider({ children }: { children: ReactNode }) {
  return <OnboardingFieldCenteredContext.Provider value={true}>{children}</OnboardingFieldCenteredContext.Provider>;
}

/** True inside onboarding step scroll content (centered field layout). False elsewhere (e.g. health profile). */
export function useOnboardingFieldCentered(): boolean {
  return useContext(OnboardingFieldCenteredContext);
}
