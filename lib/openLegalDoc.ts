import { router } from 'expo-router';

export function openPrivacyPolicy(): void {
  router.push('/privacy-policy');
}

export function openTermsOfService(): void {
  router.push('/terms-of-service');
}

export function openUserAgreement(): void {
  router.push('/user-agreement');
}
