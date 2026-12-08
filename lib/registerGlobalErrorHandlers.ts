import * as ReactNative from 'react-native';
import { formatAppError } from './formatAppError';
import { pushErrorOverlay } from './errorOverlayStore';
import { reportIssue } from '../utils/reportIssue';

type ErrorUtilsType = {
  getGlobalHandler: () => (error: Error, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: Error, isFatal?: boolean) => void) => void;
};

/**
 * `ErrorUtils` exists on native RN; it is often undefined on web (react-native-web) or other runtimes.
 */
function getErrorUtils(): ErrorUtilsType | undefined {
  const g = globalThis as typeof globalThis & { ErrorUtils?: ErrorUtilsType };
  // RN attaches the real implementation to `global.ErrorUtils` (see vendor/core/ErrorUtils.js); the
  // root `react-native` export is often undefined for `ErrorUtils`, especially on web / some bundles.
  const utils = g.ErrorUtils ?? (ReactNative as { ErrorUtils?: ErrorUtilsType }).ErrorUtils;
  if (utils?.getGlobalHandler && utils?.setGlobalHandler) {
    return utils;
  }
  return undefined;
}

/**
 * Surfaces uncaught JS errors in a full-screen overlay with a reference code (prod + dev).
 * Still forwards to the default React Native handler so developers keep Metro / native traces when applicable.
 */
export function registerGlobalErrorHandlers(): () => void {
  const errorUtils = getErrorUtils();
  let defaultHandler: ((error: Error, isFatal?: boolean) => void) | undefined;

  if (errorUtils) {
    defaultHandler = errorUtils.getGlobalHandler();
    errorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
      try {
        const formatted = formatAppError(error, `Uncaught JS error (fatal=${Boolean(isFatal)})`);
        reportIssue(formatted.refCode, `global ${formatted.detail}`, error);
        pushErrorOverlay({
          ...formatted,
          context: 'global_js',
        });
      } catch {
        /* avoid recursive fault */
      }
      defaultHandler?.(error, isFatal);
    });
  }

  let prevRejection: ((ev: { reason: unknown }) => void) | undefined;
  let rejectionHookInstalled = false;
  try {
    const g = globalThis as typeof globalThis & {
      onunhandledrejection?: (ev: { reason: unknown }) => void;
    };
    prevRejection = g.onunhandledrejection;
    g.onunhandledrejection = (event: { reason: unknown }) => {
      try {
        const reason = event?.reason;
        const err = reason instanceof Error ? reason : new Error(String(reason));
        const formatted = formatAppError(err, 'Unhandled promise rejection');
        reportIssue(formatted.refCode, formatted.detail, err);
        pushErrorOverlay({ ...formatted, context: 'unhandled_rejection' });
      } catch {
        /* ignore */
      }
      if (typeof prevRejection === 'function') {
        prevRejection(event);
      }
    };
    rejectionHookInstalled = true;
  } catch {
    /* Hermes / RN may omit this hook */
  }

  return () => {
    if (errorUtils && defaultHandler) {
      errorUtils.setGlobalHandler(defaultHandler);
    }
    if (rejectionHookInstalled) {
      try {
        const g = globalThis as typeof globalThis & {
          onunhandledrejection?: (ev: { reason: unknown }) => void;
        };
        g.onunhandledrejection = prevRejection;
      } catch {
        /* ignore */
      }
    }
  };
}
