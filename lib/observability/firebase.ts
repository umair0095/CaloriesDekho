import { Platform } from 'react-native';
import { FIREBASE_ENABLED } from './config';
import logger from '../../utils/logger';

type AnalyticsModule = {
  logEvent: (name: string, params?: Record<string, string | number>) => Promise<void>;
  setUserId: (id: string | null) => Promise<void>;
};

let analytics: AnalyticsModule | null = null;
let initAttempted = false;

function loadAnalytics(): AnalyticsModule | null {
  if (!FIREBASE_ENABLED || Platform.OS === 'web') return null;
  try {
    // Optional native module — requires google-services.json / GoogleService-Info.plist + prebuild.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-firebase/analytics').default as AnalyticsModule;
    return mod;
  } catch {
    return null;
  }
}

export function initFirebase(): void {
  if (initAttempted) return;
  initAttempted = true;
  analytics = loadAnalytics();
  if (FIREBASE_ENABLED && !analytics) {
    logger.warn(
      'Firebase enabled in env but native module unavailable. Add google-services files and run expo prebuild.',
    );
  }
}

export function isFirebaseAnalyticsReady(): boolean {
  return analytics != null;
}

export async function logFirebaseEvent(
  name: string,
  params?: Record<string, string | number>,
): Promise<void> {
  if (!analytics) return;
  try {
    const safeName = name.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 40);
    const safeParams: Record<string, string | number> = {};
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null) continue;
        safeParams[k.slice(0, 40)] = typeof v === 'number' ? v : String(v).slice(0, 100);
      }
    }
    await analytics.logEvent(safeName, safeParams);
  } catch (e) {
    logger.warn('Firebase logEvent failed:', e);
  }
}

export async function setFirebaseUserId(userId: string | null): Promise<void> {
  if (!analytics) return;
  try {
    await analytics.setUserId(userId);
  } catch (e) {
    logger.warn('Firebase setUserId failed:', e);
  }
}
