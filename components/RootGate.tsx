import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces';
import { AUTH } from '../auth/authTheme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../auth/AuthProvider';
import { getOrCreateProfile, getProfile } from '../lib/profileService';
import { useTheme } from '../theme/useTheme';
import { SignInScreen } from '../auth/SignInScreen';
import { SignUpScreen } from '../auth/SignUpScreen';
import { ResetPasswordScreen } from '../auth/ResetPasswordScreen';
import OnboardingNavigator from '../onboarding/OnboardingNavigator';
import WelcomeScreen from '../auth/WelcomeScreen';
import AuthHeroScreen from '../auth/AuthHeroScreen';
import { ForceLightTheme } from '../theme/ThemeProvider';
import { NotificationService } from '../services/notificationService';
import type { User } from '../types';
import logger from '../utils/logger';
import { formatAppError } from '../lib/formatAppError';
import { reportIssue } from '../utils/reportIssue';
import { AnalyticsService } from '../services/analyticsService';
import LoadingSplash from './paper/LoadingSplash';

const NOTIF_PROMPT_SEEN_KEY = 'notif_prompt_seen_v1';

interface RootGateProps {
  renderMain: (initialProfile: User) => React.ReactNode;
}

/**
 * Launch / loading screen — Revolut-minimal: just the wordmark, centered on the
 * dark field. Set in Fraunces italic (the brand serif from the marketing site),
 * two-tone with a gold full stop, gently fading + settling in.
 */
function BrandedSplash() {
  const [fontsLoaded, fontsError] = useFonts({ Fraunces_600SemiBold_Italic });
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1.06)).current;
  const ready = fontsLoaded || !!fontsError;

  useEffect(() => {
    if (!ready) return;
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 520, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 9, tension: 50, useNativeDriver: true }),
    ]).start();
  }, [ready, fade, scale]);

  const serif = fontsLoaded ? 'Fraunces_600SemiBold_Italic' : undefined;

  return (
    <LinearGradient colors={AUTH.gradient} style={splashStyles.root}>
      {ready ? (
        <Animated.View style={[splashStyles.center, { opacity: fade, transform: [{ scale }] }]}>
          <Text style={[splashStyles.wordmark, { fontFamily: serif }]}>
            Calories<Text style={splashStyles.wordmarkAccent}>Dekho</Text>
            <Text style={splashStyles.wordmarkDot}>.</Text>
          </Text>
          <View style={splashStyles.rule} />
        </Animated.View>
      ) : null}
    </LinearGradient>
  );
}

const splashStyles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center' },
  wordmark: {
    color: AUTH.text,
    fontSize: 42,
    letterSpacing: -0.5,
  },
  wordmarkAccent: {
    color: AUTH.accent,
  },
  wordmarkDot: {
    color: AUTH.gold,
  },
  rule: {
    width: 44,
    height: 3,
    borderRadius: 2,
    backgroundColor: AUTH.gold,
    marginTop: 18,
    opacity: 0.85,
  },
});

export default function RootGate({ renderMain }: RootGateProps) {
  const { commonStyles, colors } = useTheme();
  const { user: authUser, isLoading: authLoading } = useAuth();
  const [profileResult, setProfileResult] = useState<{ user: User; needsOnboarding: boolean } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileErrorRef, setProfileErrorRef] = useState<string | null>(null);
  const [showAuthPage, setShowAuthPage] = useState(false);
  const [authMode, setAuthMode] = useState<'signIn' | 'signUp'>('signUp');
  // Email to start a password reset with; null when not resetting.
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  const [introReady, setIntroReady] = useState(false);
  // One-time notifications ask, shown right after onboarding (Revolut-style hero).
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);

  useEffect(() => {
    if (authUser) {
      setShowAuthPage(false);
      setIntroReady(true);
      return;
    }
    let isMounted = true;
    (async () => {
      try {
        const seen = await AsyncStorage.getItem('caloriesdekho_intro_seen_v2');
        if (!isMounted) return;
        setShowAuthPage(!!seen);
      } catch {
        if (!isMounted) return;
        setShowAuthPage(false);
      } finally {
        if (isMounted) setIntroReady(true);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [authUser?.id]);

  useEffect(() => {
    if (!authUser) {
      setProfileResult(null);
      setProfileError(null);
      setProfileErrorRef(null);
      return;
    }
    let isMounted = true;
    setProfileLoading(true);
    setProfileError(null);
    setProfileErrorRef(null);

    (async () => {
      try {
        const nameFromMeta = (authUser as any)?.user_metadata?.full_name ?? undefined;
        // Cold starts (esp. over Wi-Fi in Expo Go) sometimes drop the very first
        // request with a transient "Network request failed". Retry with backoff
        // instead of hard-failing into the error screen.
        const isTransientNetworkError = (err: unknown): boolean => {
          const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
          return (
            msg.includes('network request failed') ||
            msg.includes('failed to fetch') ||
            msg.includes('network error') ||
            msg.includes('timeout') ||
            msg.includes('timed out')
          );
        };
        let result: Awaited<ReturnType<typeof getProfile>> | null = null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            await getOrCreateProfile(authUser.id, authUser.email ?? undefined, nameFromMeta);
            if (!isMounted) return;
            result = await getProfile(authUser.id);
            break;
          } catch (attemptErr) {
            if (!isTransientNetworkError(attemptErr) || attempt === 2) throw attemptErr;
            await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
            if (!isMounted) return;
          }
        }
        if (!isMounted || !result) return;

        void AnalyticsService.flushLocalQueue();

        setProfileResult(result);
      } catch (e) {
        if (!isMounted) return;
        logger.error('RootGate profile load:', e);
        const formatted = formatAppError(e, 'RootGate.profile');
        reportIssue(formatted.refCode, formatted.detail, e instanceof Error ? e : new Error(String(e)));
        setProfileErrorRef(formatted.refCode);
        setProfileError(e instanceof Error ? e.message : 'Failed to load profile');
      } finally {
        if (isMounted) setProfileLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [authUser?.id]);

  const handleAuthSuccess = (userId?: string) => {
    void userId;
  };

  // Must come before the signed-in checks: verifying the reset code signs the
  // user in, but they still need to choose a new password.
  if (resetEmail !== null) {
    return <ResetPasswordScreen initialEmail={resetEmail} onClose={() => setResetEmail(null)} />;
  }

  if (authLoading || (authUser && profileLoading) || !introReady) {
    return <LoadingSplash />;
  }

  if (!authUser) {
    if (!showAuthPage) {
      return (
        <WelcomeScreen
          onGetStarted={async () => {
            setAuthMode('signUp');
            setShowAuthPage(true);
            await AsyncStorage.setItem('caloriesdekho_intro_seen_v2', '1');
          }}
          onLogin={async () => {
            setAuthMode('signIn');
            setShowAuthPage(true);
            await AsyncStorage.setItem('caloriesdekho_intro_seen_v2', '1');
          }}
        />
      );
    }
    return authMode === 'signIn' ? (
      <SignInScreen
        onGoToSignUp={() => setAuthMode('signUp')}
        onSuccess={() => handleAuthSuccess()}
        onForgotPassword={setResetEmail}
        onBack={() => setShowAuthPage(false)}
      />
    ) : (
      <SignUpScreen
        onGoToSignIn={() => setAuthMode('signIn')}
        onSuccess={(userId) => handleAuthSuccess(userId)}
        onBack={() => setShowAuthPage(false)}
      />
    );
  }

  if (profileError) {
    return (
      <SafeAreaView style={[commonStyles.container, commonStyles.center]}>
        <View style={styles.retryBox}>
          <Text style={[commonStyles.text, { textAlign: 'center', marginBottom: 16 }]}>
            We couldn't load your profile. Please check your connection and try again.
          </Text>
          <Text
            style={[
              commonStyles.textSmall,
              {
                color: colors.error,
                textAlign: 'center',
                marginBottom: profileErrorRef ? 8 : 24,
              },
            ]}
          >
            {profileError}
          </Text>
          {profileErrorRef ? (
            <Text style={[commonStyles.textSmall, { color: colors.textLight, textAlign: 'center', marginBottom: 24 }]}>
              Ref: {profileErrorRef}
            </Text>
          ) : null}
          <TouchableOpacity
            onPress={() => {
              setProfileError(null);
              setProfileErrorRef(null);
              setProfileLoading(true);
                getOrCreateProfile(authUser.id, authUser.email ?? undefined, (authUser as any)?.user_metadata?.full_name)
                .then(() => getProfile(authUser.id))
                .then(setProfileResult)
                .catch((e) => {
                  const formatted = formatAppError(e, 'RootGate.profile.retry');
                  reportIssue(formatted.refCode, formatted.detail, e instanceof Error ? e : new Error(String(e)));
                  setProfileErrorRef(formatted.refCode);
                  setProfileError(e instanceof Error ? e.message : 'Failed');
                })
                .finally(() => setProfileLoading(false));
            }}
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.retryButtonText, { color: colors.backgroundAlt }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (profileResult && profileResult.needsOnboarding) {
    return (
      <ForceLightTheme>
        <OnboardingNavigator
          onComplete={async (userId, savedUser) => {
            if (savedUser) {
              setProfileResult({ user: savedUser, needsOnboarding: false });
            } else {
              const result = await getProfile(userId);
              setProfileResult(result);
            }
            setShowNotifPrompt(true);
          }}
        />
      </ForceLightTheme>
    );
  }

  if (profileResult && showNotifPrompt) {
    const finishNotifPrompt = () => {
      setShowNotifPrompt(false);
      AsyncStorage.setItem(NOTIF_PROMPT_SEEN_KEY, '1').catch(() => {});
    };
    return (
      <AuthHeroScreen
        icon="notifications-outline"
        title={'Stay on\ntrack'}
        body="Get gentle meal reminders, weekly progress recaps, and a nudge when you forget to log — never spam."
        primaryLabel="Enable notifications"
        onPrimary={async () => {
          try {
            await NotificationService.requestPermissions();
            await NotificationService.scheduleNotifications(profileResult.user.id);
          } catch (e) {
            logger.warn('Notification permission request failed:', e);
          }
          finishNotifPrompt();
        }}
        secondaryLabel="Not now"
        onSecondary={finishNotifPrompt}
      />
    );
  }

  if (profileResult) {
    return <>{renderMain(profileResult.user)}</>;
  }

  return (
    <SafeAreaView style={[commonStyles.container, commonStyles.center]}>
      <Text style={[commonStyles.text, { marginTop: 16 }]}>Loading...</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  retryBox: {
    padding: 24,
    maxWidth: 400,
  },
  retryButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    alignItems: 'center',
  },
  retryButtonText: {
    fontSize: 17,
    fontWeight: '700',
  },
});
