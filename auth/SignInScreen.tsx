import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AUTH } from './authTheme';
import { signIn, signInWithOAuth, signInWithApple } from '../lib/supabaseAuth';
import { getOrCreateProfile } from '../lib/profileService';
import logger from '../utils/logger';
import AuthInput from './components/AuthInput';
import { AnalyticsService } from '../services/analyticsService';
import Icon from '../components/Icon';
import SmoothScrollView from '../components/ui/SmoothScrollView';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function friendlyAuthError(raw: string | undefined): string {
  if (!raw) return 'Sign in failed. Please try again.';
  const msg = raw.toLowerCase();
  if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('wrong password'))
    return 'Incorrect email or password.';
  if (msg.includes('email not confirmed') || msg.includes('not confirmed'))
    return 'Please verify your email before signing in.';
  if (msg.includes('too many requests') || msg.includes('rate limit'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (msg.includes('user not found') || msg.includes('no user'))
    return 'No account found for that email.';
  if (msg.includes('network') || msg.includes('fetch'))
    return 'Network error. Check your connection and try again.';
  return 'Sign in failed. Please try again.';
}

type Props = {
  onGoToSignUp: () => void;
  onSuccess: () => void;
  onBack?: () => void;
  onForgotPassword: (email: string) => void;
};

export const SignInScreen: React.FC<Props> = ({ onGoToSignUp, onSuccess, onBack, onForgotPassword }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [oauthLoading, setOauthLoading] = useState<'google' | 'apple' | null>(null);

  const resetErrors = () => { setError(''); setEmailError(''); setPasswordError(''); };

  const validate = () => {
    resetErrors();
    const t = email.trim();
    if (!t) { setEmailError('Required'); return false; }
    if (!EMAIL_REGEX.test(t)) { setEmailError('Invalid email'); return false; }
    if (!password) { setPasswordError('Required'); return false; }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      void AnalyticsService.track('auth_sign_in');
      const result = await signIn(email.trim(), password);
      if (result.error) { setError(friendlyAuthError(result.error.message)); return; }
      if (result.session) onSuccess();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialAuth = async (provider: 'google' | 'apple') => {
    if (oauthLoading) return;
    setOauthLoading(provider);
    setError('');
    try {
      // iOS uses the native Apple sheet; everything else uses the web OAuth flow.
      if (provider === 'apple' && Platform.OS === 'ios') {
        const { error: appleError, userId, fullName, cancelled } = await signInWithApple();
        if (cancelled) return;
        if (appleError) { setError(friendlyAuthError(appleError.message)); return; }
        void AnalyticsService.track('auth_social_tap', { provider });
        if (userId) {
          try {
            await getOrCreateProfile(userId, undefined, fullName?.trim() || undefined);
          } catch (e) {
            logger.error('Profile ensure after Apple sign in failed:', e);
          }
        }
        onSuccess();
        return;
      }

      const { error: oauthError } = await signInWithOAuth(provider);
      if (oauthError) { setError(friendlyAuthError(oauthError.message)); return; }
      void AnalyticsService.track('auth_social_tap', { provider });
    } finally {
      setOauthLoading(null);
    }
  };

  const s = useMemo(
    () =>
      StyleSheet.create({
        navRow: { height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
        backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -4 },
        scroll: {
          paddingHorizontal: 24,
          paddingTop: 6,
          paddingBottom: 24,
        },
        title: {
          fontSize: 34,
          fontWeight: '800',
          color: AUTH.text,
          letterSpacing: -0.9,
          lineHeight: 39,
          marginBottom: 8,
        },
        subtitle: {
          fontSize: 15,
          color: AUTH.textMuted,
          lineHeight: 21,
          marginBottom: 22,
        },
        footer: {
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 30 : 16,
        },
        footerBtn: {
          height: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          shadowColor: AUTH.accent,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 16,
          elevation: 5,
        },
        primaryGradient: { ...StyleSheet.absoluteFillObject },
        socialBtn: {
          height: 52,
          borderRadius: 26,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          marginBottom: 12,
        },
        appleBtn: {
          backgroundColor: '#FFFFFF',
        },
        appleText: {
          fontSize: 16,
          fontWeight: '600',
          color: '#000000',
        },
        googleBtn: {
          backgroundColor: AUTH.surface,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: AUTH.border,
        },
        googleText: {
          fontSize: 16,
          fontWeight: '600',
          color: AUTH.text,
        },
        dividerRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          marginVertical: 18,
        },
        dividerLine: {
          flex: 1,
          height: StyleSheet.hairlineWidth,
          backgroundColor: AUTH.border,
        },
        dividerText: {
          fontSize: 12,
          color: AUTH.textFaint,
          fontWeight: '500',
        },
        forgotBtn: {
          alignSelf: 'flex-end',
          minHeight: 40,
          justifyContent: 'center',
        },
        forgotText: {
          fontSize: 14,
          fontWeight: '600',
          color: AUTH.accent,
        },
        primaryBtnDisabled: {
          opacity: 0.6,
        },
        primaryText: {
          fontSize: 17,
          fontWeight: '600',
          color: '#fff',
        },
        feedbackBox: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 11,
          marginBottom: 12,
        },
        errorBox: { backgroundColor: AUTH.errorSurface },
        feedbackText: { flex: 1, fontSize: 13, fontWeight: '500' },
      }),
    [],
  );

  return (
    <LinearGradient colors={AUTH.gradient} style={{ flex: 1 }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {/* ── Back ── */}
          <View style={s.navRow}>
            {onBack ? (
              <TouchableOpacity
                onPress={onBack}
                style={s.backBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Icon name="chevron-back" size={28} color={AUTH.text} />
              </TouchableOpacity>
            ) : (
              <View style={s.backBtn} />
            )}
          </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Title ── */}
          <Text style={s.title}>Welcome{'\n'}<Text style={{ color: AUTH.accent }}>back</Text></Text>
          <Text style={s.subtitle}>Sign in to keep tracking your meals and goals.</Text>

          {/* ── Social ── */}
          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={[s.socialBtn, s.appleBtn, oauthLoading === 'apple' && { opacity: 0.6 }]}
              onPress={() => handleSocialAuth('apple')}
              activeOpacity={0.9}
              disabled={!!oauthLoading}
              accessibilityRole="button"
              accessibilityLabel="Sign in with Apple"
            >
              {oauthLoading === 'apple'
                ? <ActivityIndicator size="small" color="#000000" />
                : <Icon name="logo-apple" size={19} color="#000000" />}
              <Text style={s.appleText}>Sign in with Apple</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[s.socialBtn, s.googleBtn, oauthLoading === 'google' && { opacity: 0.6 }]}
            onPress={() => handleSocialAuth('google')}
            activeOpacity={0.85}
            disabled={!!oauthLoading}
            accessibilityRole="button"
            accessibilityLabel="Sign in with Google"
          >
            {oauthLoading === 'google'
              ? <ActivityIndicator size="small" color={AUTH.text} />
              : <Icon name="logo-google" size={18} color={AUTH.text} />}
            <Text style={s.googleText}>Sign in with Google</Text>
          </TouchableOpacity>

          <View style={s.dividerRow}>
            <View style={s.dividerLine} />
            <Text style={s.dividerText}>or</Text>
            <View style={s.dividerLine} />
          </View>

          {/* ── Form ── */}
          {error ? (
            <View style={[s.feedbackBox, s.errorBox]}>
              <Icon name="alert-circle" size={16} color={AUTH.error} />
              <Text style={[s.feedbackText, { color: AUTH.error }]}>{error}</Text>
            </View>
          ) : null}

          <AuthInput
            dark
            label="Email"
            placeholder="you@example.com"
            iconName="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            textContentType="emailAddress"
            sanitizeAs="email"
            value={email}
            onChangeText={(t) => { setEmail(t); setEmailError(''); setError(''); }}
            error={emailError}
          />

          <AuthInput
            dark
            label="Password"
            placeholder="Enter password"
            iconName="lock-closed-outline"
            secureTextEntry={!passwordVisible}
            secureToggle
            secureVisible={passwordVisible}
            onToggleSecure={() => setPasswordVisible((v) => !v)}
            textContentType="password"
            sanitizeAs="password"
            value={password}
            onChangeText={(t) => { setPassword(t); setPasswordError(''); setError(''); }}
            error={passwordError}
          />

          <TouchableOpacity
            style={s.forgotBtn}
            onPress={() => onForgotPassword(email.trim())}
            accessibilityRole="button"
          >
            <Text style={s.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

        </SmoothScrollView>

        {/* ── Pinned primary action ── */}
        <View style={s.footer}>
          <TouchableOpacity
            style={[s.footerBtn, submitting && s.primaryBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.9}
            accessibilityRole="button"
          >
            <LinearGradient
              colors={[AUTH.accent, AUTH.accentDeep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={s.primaryGradient}
            />
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>Sign In</Text>}
          </TouchableOpacity>
        </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </LinearGradient>
  );
};
