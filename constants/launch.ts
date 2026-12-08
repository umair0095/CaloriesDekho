import Constants from 'expo-constants';
import { LEGAL_EMAIL } from './legalContent';

export const APP_SUPPORT_EMAIL = LEGAL_EMAIL;

/** Public marketing site — used for store listing privacy URL when deployed. */
export const APP_WEB_BASE_URL =
  (process.env.EXPO_PUBLIC_WEB_BASE_URL ?? 'https://caloriesdekho.com').replace(/\/$/, '');

export const PRIVACY_POLICY_WEB_URL = `${APP_WEB_BASE_URL}/privacy-policy`;
export const TERMS_WEB_URL = `${APP_WEB_BASE_URL}/terms-of-service`;

export const APP_VERSION =
  Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? '1.0.0';

export const APP_ENV = process.env.EXPO_PUBLIC_APP_ENV ?? 'development';
export const IS_PRODUCTION = APP_ENV === 'production';
