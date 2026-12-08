import * as Sentry from '@sentry/react-native';
import { SENTRY_DSN, OBSERVABILITY_RELEASE } from './config';
import { APP_ENV } from '../../constants/launch';

let initialized = false;

export function initSentry(): void {
  if (initialized || !SENTRY_DSN) return;

  Sentry.init({
    dsn: SENTRY_DSN,
    environment: APP_ENV,
    release: OBSERVABILITY_RELEASE,
    enableAutoSessionTracking: true,
    tracesSampleRate: APP_ENV === 'production' ? 0.2 : 1.0,
    attachStacktrace: true,
  });
  initialized = true;
}

export function isSentryEnabled(): boolean {
  return initialized && !!SENTRY_DSN;
}

export function captureException(
  error: unknown,
  context?: { refCode?: string; tags?: Record<string, string>; extra?: Record<string, unknown> },
): void {
  if (!isSentryEnabled()) return;

  Sentry.withScope((scope) => {
    if (context?.refCode) scope.setTag('ref_code', context.refCode);
    if (context?.tags) {
      Object.entries(context.tags).forEach(([k, v]) => scope.setTag(k, v));
    }
    if (context?.extra) scope.setExtras(context.extra);
    Sentry.captureException(error instanceof Error ? error : new Error(String(error)));
  });
}

export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info'): void {
  if (!isSentryEnabled()) return;
  Sentry.captureMessage(message, level);
}

export { Sentry };
