/**
 * Supabase Auth wrapper – sign in, sign up, sign out, session, OAuth.
 * Never log passwords.
 */

import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from './supabase';
import { clearCachedProfile } from './profilePersistence';
import logger from '../utils/logger';
import { sanitizeEmail, sanitizeName, sanitizeOtp, sanitizePassword } from '../utils/sanitize';

WebBrowser.maybeCompleteAuthSession();

export type { Session, SupabaseUser };

const redirectTo = makeRedirectUri({
  scheme: 'caloriesdekho',
  path: 'auth/callback',
});

export function getAuthRedirectUri(): string {
  return redirectTo;
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    logger.error('getSession error:', error.message);
    return null;
  }
  return data.session;
}

export interface SignUpResult {
  user: SupabaseUser | null;
  session: Session | null;
  needsEmailConfirmation: boolean;
  error: Error | null;
}

export async function signUp(
  email: string,
  password: string,
  fullName?: string | null,
): Promise<SignUpResult> {
  const trimmedEmail = sanitizeEmail(email);
  const safePassword = sanitizePassword(password);
  const safeName = fullName ? sanitizeName(fullName) : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: trimmedEmail,
    password: safePassword,
    options: safeName ? { data: { full_name: safeName } } : undefined,
  });
  if (error) {
    return {
      user: data?.user ?? null,
      session: data?.session ?? null,
      needsEmailConfirmation: false,
      error,
    };
  }
  return {
    user: data.user,
    session: data.session,
    needsEmailConfirmation: !!data.user && !data.session,
    error: null,
  };
}

export interface SignInResult {
  user: SupabaseUser | null;
  session: Session | null;
  error: Error | null;
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const trimmedEmail = sanitizeEmail(email);
  const safePassword = sanitizePassword(password);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: trimmedEmail,
    password: safePassword,
  });
  if (error) {
    return { user: null, session: null, error };
  }
  return {
    user: data.user,
    session: data.session,
    error: null,
  };
}

export async function signOut(): Promise<{ error: Error | null }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.id) {
    const { setFirebaseUserId } = await import('./observability');
    void setFirebaseUserId(null);
  }
  await clearCachedProfile();
  const { error } = await supabase.auth.signOut();
  if (error) {
    logger.error('signOut error:', error.message);
    return { error };
  }
  return { error: null };
}

/**
 * Emails a one-time reset code. The Supabase "Reset password" email template
 * must include {{ .Token }} for the code to appear.
 */
export async function resetPasswordForEmail(email: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.auth.resetPasswordForEmail(sanitizeEmail(email));
  return { error };
}

/** Checks the emailed reset code. On success the user is signed in. */
export async function verifyPasswordResetCode(
  email: string,
  code: string,
): Promise<{ error: Error | null }> {
  const { error } = await supabase.auth.verifyOtp({
    email: sanitizeEmail(email),
    token: sanitizeOtp(code, 8),
    type: 'recovery',
  });
  return { error };
}

/** Sets a new password for the signed-in user. */
export async function updatePassword(password: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.auth.updateUser({ password: sanitizePassword(password) });
  return { error };
}

export async function signInWithMagicLink(email: string): Promise<{ error: Error | null }> {
  const trimmedEmail = sanitizeEmail(email);
  const { error } = await supabase.auth.signInWithOtp({
    email: trimmedEmail,
    options: { shouldCreateUser: true },
  });
  if (error) return { error };
  return { error: null };
}

export interface VerifyEmailOtpResult {
  user: SupabaseUser | null;
  session: Session | null;
  error: Error | null;
}

export async function verifyEmailOtp(email: string, code: string): Promise<VerifyEmailOtpResult> {
  const trimmedEmail = sanitizeEmail(email);
  const trimmedCode = sanitizeOtp(code, 8);
  const { data, error } = await supabase.auth.verifyOtp({
    email: trimmedEmail,
    token: trimmedCode,
    type: 'signup',
  });
  if (error) {
    return { user: null, session: null, error };
  }
  return {
    user: data.user ?? null,
    session: data.session ?? null,
    error: null,
  };
}

/**
 * Native "Sign in with Apple" (iOS only) — the standard system sheet every iOS
 * app uses. Exchanges Apple's identity token for a Supabase session via
 * signInWithIdToken, using the documented hashed-nonce flow. Apple returns the
 * user's name only on the very first authorization, so we surface it for the
 * caller to seed the profile.
 */
export async function signInWithApple(): Promise<{
  error: Error | null;
  userId?: string;
  fullName?: string;
  cancelled?: boolean;
}> {
  try {
    if (Platform.OS !== 'ios') {
      return { error: new Error('Apple sign in is only available on iOS.') };
    }

    const AppleAuthentication = await import('expo-apple-authentication');
    const Crypto = await import('expo-crypto');

    if (!(await AppleAuthentication.isAvailableAsync())) {
      return { error: new Error('Apple sign in is not available on this device.') };
    }

    // Secure nonce: send the SHA-256 hash to Apple, the raw value to Supabase.
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce,
    );

    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });

    if (!credential.identityToken) {
      return { error: new Error('Apple did not return an identity token.') };
    }

    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    if (error) return { error };

    const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
      .filter(Boolean)
      .join(' ')
      .trim();

    return { error: null, userId: data.user?.id, fullName: fullName || undefined };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED') {
      return { error: new Error('Sign in was cancelled'), cancelled: true };
    }
    logger.error('signInWithApple:', e);
    return { error: e instanceof Error ? e : new Error('Apple sign in failed') };
  }
}

/**
 * OAuth via Supabase (Google / Apple) with in-app browser and deep-link callback.
 */
export async function signInWithOAuth(provider: 'google' | 'apple'): Promise<{ error: Error | null }> {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error) return { error };
    if (!data?.url) {
      return { error: new Error('OAuth URL not returned from Supabase') };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

    if (result.type !== 'success' || !result.url) {
      return { error: new Error('Sign in was cancelled') };
    }

    const parsed = Linking.parse(result.url);
    const code =
      typeof parsed.queryParams?.code === 'string' ? parsed.queryParams.code : null;

    if (code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) return { error: exchangeError };
      return { error: null };
    }

    // Implicit / hash flow fallback
    if (result.url.includes('access_token=')) {
      const hash = result.url.split('#')[1] ?? '';
      const params = new URLSearchParams(hash);
      const access_token = params.get('access_token');
      const refresh_token = params.get('refresh_token');
      if (access_token && refresh_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });
        if (sessionError) return { error: sessionError };
        return { error: null };
      }
    }

    return { error: new Error('Could not complete sign in. Try email instead.') };
  } catch (e) {
    logger.error('signInWithOAuth:', e);
    return { error: e instanceof Error ? e : new Error('OAuth sign in failed') };
  }
}
