import Constants from 'expo-constants';
import { APP_ENV, APP_VERSION } from '../../constants/launch';

export const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() ?? '';

export const FIREBASE_ENABLED =
  process.env.EXPO_PUBLIC_FIREBASE_ENABLED === '1' ||
  process.env.EXPO_PUBLIC_FIREBASE_ENABLED === 'true';

export const OBSERVABILITY_RELEASE = `${APP_VERSION}+${APP_ENV}`;

export function getEasProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
}
