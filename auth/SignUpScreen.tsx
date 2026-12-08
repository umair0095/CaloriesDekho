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
import AuthHeroScreen from './AuthHeroScreen';
import { signUp, signInWithOAuth, signInWithApple, signInWithMagicLink, verifyEmailOtp } from '../lib/supabaseAuth';
import { getOrCreateProfile } from '../lib/profileService';
import { useAuth } from './AuthProvider';
import logger from '../utils/logger';
import AuthInput from './components/AuthInput';
import { AnalyticsService } from '../services/analyticsService';
import Icon from '../components/Icon';
import SmoothScrollView from '../components/ui/SmoothScrollView';
import { getPasswordStrength } from './authPasswordStrength';
import { openPrivacyPolicy, openTermsOfService } from '../lib/openLegalDoc';
import { recordLegalConsent } from '../lib/recordLegalConsent';
import { hapticSelection } from '../utils/haptics';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function friendlyAuthError(raw: string | undefined): string {
  if (!raw) return 'Sign up failed. Please try again.';
  const msg = raw.toLowerCase();
  if (msg.includes('already registered') || msg.includes('user already exists') || msg.includes('email address is already'))
    return 'An account with this email already exists. Try signing in.';
  if (msg.includes('weak password') || msg.includes('password should'))
    return 'Password is too weak. Use 8+ characters with a mix of letters and numbers.';
  if (msg.includes('too many requests') || msg.includes('rate limit'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (msg.includes('network') || msg.includes('fetch'))
    return 'Network error. Check your connection and try again.';
  return 'Sign up failed. Please try again.';
}

const STRENGTH_HINTS: Record<number, string> = {
  0: 'Enter a password',
  1: 'Weak — add length',
  2: 'Fair — add a number or symbol',
  3: 'Good — try adding a symbol',
  4: 'Strong password',
};

/** One field-set per screen, Revolut-style. */
type Step = 'name' | 'email' | 'password' | 'terms' | 'otp';
const STEP_ORDER: Step[] = ['name', 'email', 'password', 'terms'];

type Props = {
  onGoToSignIn: () => void;
  onSuccess: (userId?: string) => void;
  onBack?: () => void;
};

export const SignUpScreen: React.FC<Props> = ({ onGoToSignIn, onSuccess, onBack }) => {
  const { refreshSession } = useAuth();

  const [step, setStep] = useState<Step>('name');

  // form fields
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);

  // submission
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // per-field errors
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [nameError, setNameError] = useState('');

  // email confirmation flow
  const [checkingConfirmation, setCheckingConfirmation] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'apple' | null>(null);

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const strengthColorMap: Record<number, string> = {
    0: AUTH.textFaint,
    1: AUTH.error,
    2: AUTH.gold,
    3: AUTH.accent,
    4: AUTH.success,
  };
  const strengthColor = strengthColorMap[passwordStrength.score] ?? AUTH.accent;
  const strengthHint = STRENGTH_HINTS[passwordStrength.score] ?? '';

  const resetErrors = () => {
    setError('');
    setEmailError('');
    setPasswordError('');
    setConfirmError('');
    setNameError('');
  };

  /** Validate just the current step's fields. */
  const validateStep = (current: Step): boolean => {
    resetErrors();
    if (current === 'name') {
      const t = displayName.trim();
      if (!t) { setNameError('Required'); return false; }
      if (t.length < 2) { setNameError('At least 2 characters'); return false; }
      if (t.length > 80) { setNameError('Too long'); return false; }
      return true;
    }
    if (current === 'email') {
      const t = email.trim();
      if (!t) { setEmailError('Required'); return false; }
      if (!EMAIL_REGEX.test(t)) { setEmailError('Invalid email'); return false; }
      return true;
    }
    if (current === 'password') {
      if (!password) { setPasswordError('Required'); return false; }
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
        setPasswordError('8+ chars, 1 letter, 1 number');
        return false;
      }
      if (confirmPassword !== password) { setConfirmError("Doesn't match"); return false; }
      return true;
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    void hapticSelection();
    const idx = STEP_ORDER.indexOf(step);
    if (idx >= 0 && idx < STEP_ORDER.length - 1) setStep(STEP_ORDER[idx + 1]);
  };

  const goBack = () => {
    void hapticSelection();
    setError('');
    if (step === 'otp') { setStep('terms'); return; }
    const idx = STEP_ORDER.indexOf(step);
    if (idx > 0) setStep(STEP_ORDER[idx - 1]);
    else onBack?.();
  };

  /** Called from the terms hero — consent given, create the account. */
  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const trimmedName = displayName.trim();
      const trimmedEmail = email.trim();
      const result = await signUp(trimmedEmail, password, trimmedName);
      void AnalyticsService.track('auth_sign_up');
      if (result.error) { setError(friendlyAuthError(result.error.message)); return; }

      const userId = result.user?.id;

      if (userId) {
        try {
          await getOrCreateProfile(userId, result.user?.email ?? undefined, trimmedName);
          await recordLegalConsent(userId);
        } catch (e) {
          logger.error('Profile create after sign up failed:', e);
        }
      }

      if (result.session && userId) {
        onSuccess(userId);
        return;
      }
      if (result.needsEmailConfirmation) {
        setStep('otp');
      }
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
            await recordLegalConsent(userId);
          } catch (e) {
            logger.error('Profile create after Apple sign in failed:', e);
          }
          onSuccess(userId);
        } else {
          onSuccess();
        }
        return;
      }

      const { error: oauthError } = await signInWithOAuth(provider);
      if (oauthError) { setError(friendlyAuthError(oauthError.message)); return; }
      void AnalyticsService.track('auth_social_tap', { provider });
    } finally {
      setOauthLoading(null);
    }
  };

  const handleEmailConfirmed = async () => {
    setCheckingConfirmation(true);
    try {
      const session = await refreshSession();
      if (session) onSuccess();
    } finally {
      setCheckingConfirmation(false);
    }
  };

  const handleVerifyCode = async () => {
    const trimmedEmail = email.trim();
    const trimmedCode = verificationCode.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) { setEmailError('Enter a valid email first'); return; }
    if (trimmedCode.length < 6) { setError('Enter the 6-digit code sent to your email'); return; }
    setOtpSubmitting(true);
    setError('');
    try {
      const result = await verifyEmailOtp(trimmedEmail, trimmedCode);
      if (result.error) { setError(result.error.message || 'Invalid code. Please try again.'); return; }
      if (result.session) { onSuccess(result.user?.id); return; }
      const session = await refreshSession();
      if (session) onSuccess();
    } finally {
      setOtpSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) { setEmailError('Enter a valid email first'); return; }
    setResendingCode(true);
    setResendSent(false);
    setError('');
    try {
      const { error: resendError } = await signInWithMagicLink(trimmedEmail);
      if (resendError) { setError(resendError.message || 'Could not resend code.'); return; }
      setResendSent(true);
    } finally {
      setResendingCode(false);
    }
  };

  const s = styles;

  /* ── Terms consent — full-bleed hero, Revolut permission style ── */
  if (step === 'terms') {
    return (
      <AuthHeroScreen
        icon="shield-checkmark-outline"
        title={'One last\nthing'}
        body={
          'CaloriesDekho tracks the health data you enter — meals, weight and goals — to power your tracking. ' +
          'By continuing you agree to our Terms of Service and Privacy Policy.'
        }
        onBack={goBack}
        primaryLabel="Agree & create account"
        onPrimary={() => void handleSubmit()}
        primaryBusy={submitting}
        secondaryLabel="Read Terms & Privacy"
        onSecondary={() => openTermsOfService()}
      >
        <View style={s.heroLinksRow}>
          <Text style={s.heroLink} onPress={openTermsOfService}>Terms of Service</Text>
          <Text style={s.heroLinkDot}>·</Text>
          <Text style={s.heroLink} onPress={openPrivacyPolicy}>Privacy Policy</Text>
        </View>
        {error ? (
          <View style={[s.feedbackBox, s.errorBox, { marginTop: 18 }]}>
            <Icon name="alert-circle" size={16} color={AUTH.error} />
            <Text style={[s.feedbackText, { color: AUTH.error }]}>{error}</Text>
          </View>
        ) : null}
      </AuthHeroScreen>
    );
  }

  const stepIndex = step === 'otp' ? STEP_ORDER.length : STEP_ORDER.indexOf(step);
  const filledSegments = stepIndex + 1;

  const stepTitle =
    step === 'name' ? (
      <>What&apos;s your{'\n'}<Text style={s.titleAccent}>name</Text>?</>
    ) : step === 'email' ? (
      <>What&apos;s your{'\n'}<Text style={s.titleAccent}>email</Text>?</>
    ) : step === 'password' ? (
      <>Create a{'\n'}<Text style={s.titleAccent}>password</Text></>
    ) : (
      <>Verify your{'\n'}<Text style={s.titleAccent}>email</Text></>
    );

  const stepSubtitle =
    step === 'name'
      ? 'Tell us what to call you.'
      : step === 'email'
        ? 'We’ll use it to sign you in — no spam, promise.'
        : step === 'password'
          ? 'At least 8 characters, with a letter and a number.'
          : 'Enter the 6-digit code we sent to your inbox.';

  const continueDisabled =
    submitting ||
    (step === 'otp' && (otpSubmitting || verificationCode.length < 6));

  const onContinue = step === 'otp' ? () => void handleVerifyCode() : goNext;

  return (
    <LinearGradient colors={AUTH.gradient} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>
            {/* ── Segmented progress ── */}
            <View style={s.segmentRow}>
              {STEP_ORDER.map((k, i) => (
                <View key={k} style={[s.segment, i < filledSegments && s.segmentFilled]} />
              ))}
            </View>

            {/* ── Back ── */}
            <View style={s.navRow}>
              <TouchableOpacity
                onPress={goBack}
                style={s.backBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Icon name="chevron-back" size={28} color={AUTH.text} />
              </TouchableOpacity>
            </View>

            <SmoothScrollView
              style={{ flex: 1 }}
              contentContainerStyle={s.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={s.title}>{stepTitle}</Text>
              <Text style={s.subtitle}>{stepSubtitle}</Text>

              {step === 'name' ? (
                <>
                  <AuthInput
                    dark
                    label="Full name"
                    placeholder="Your name"
                    iconName="person-outline"
                    autoCapitalize="words"
                    textContentType="name"
                    sanitizeAs="name"
                    autoFocus
                    returnKeyType="next"
                    onSubmitEditing={goNext}
                    value={displayName}
                    onChangeText={(t) => { setDisplayName(t); setNameError(''); setError(''); }}
                    error={nameError}
                  />

                  <View style={s.dividerRow}>
                    <View style={s.dividerLine} />
                    <Text style={s.dividerText}>or continue with</Text>
                    <View style={s.dividerLine} />
                  </View>

                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={[s.socialBtn, s.appleBtn, oauthLoading === 'apple' && { opacity: 0.6 }]}
                      onPress={() => handleSocialAuth('apple')}
                      activeOpacity={0.9}
                      disabled={!!oauthLoading}
                      accessibilityRole="button"
                      accessibilityLabel="Sign up with Apple"
                    >
                      {oauthLoading === 'apple'
                        ? <ActivityIndicator size="small" color="#000000" />
                        : <Icon name="logo-apple" size={19} color="#000000" />}
                      <Text style={s.appleText}>Continue with Apple</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[s.socialBtn, s.googleBtn, oauthLoading === 'google' && { opacity: 0.6 }]}
                    onPress={() => handleSocialAuth('google')}
                    activeOpacity={0.85}
                    disabled={!!oauthLoading}
                    accessibilityRole="button"
                    accessibilityLabel="Sign up with Google"
                  >
                    {oauthLoading === 'google'
                      ? <ActivityIndicator size="small" color={AUTH.text} />
                      : <Icon name="logo-google" size={18} color={AUTH.text} />}
                    <Text style={s.googleText}>Continue with Google</Text>
                  </TouchableOpacity>

                  <Text style={s.socialLegal}>
                    By continuing you agree to our{' '}
                    <Text style={s.legalLink} onPress={openTermsOfService}>Terms</Text>
                    {' '}and{' '}
                    <Text style={s.legalLink} onPress={openPrivacyPolicy}>Privacy Policy</Text>.
                  </Text>
                </>
              ) : null}

              {step === 'email' ? (
                <AuthInput
                  dark
                  label="Email"
                  placeholder="you@example.com"
                  iconName="mail-outline"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  textContentType="emailAddress"
                  sanitizeAs="email"
                  autoFocus
                  returnKeyType="next"
                  onSubmitEditing={goNext}
                  value={email}
                  onChangeText={(t) => { setEmail(t); setEmailError(''); setError(''); }}
                  error={emailError}
                />
              ) : null}

              {step === 'password' ? (
                <>
                  <AuthInput
                    dark
                    label="Password"
                    placeholder="At least 8 characters"
                    iconName="lock-closed-outline"
                    secureTextEntry={!passwordVisible}
                    secureToggle
                    secureVisible={passwordVisible}
                    onToggleSecure={() => setPasswordVisible((v) => !v)}
                    textContentType="newPassword"
                    sanitizeAs="password"
                    autoFocus
                    value={password}
                    onChangeText={(t) => { setPassword(t); setPasswordError(''); setError(''); }}
                    error={passwordError}
                  />

                  {password.length > 0 && (
                    <View style={s.strengthWrap}>
                      <View style={s.strengthSegments}>
                        {[1, 2, 3, 4].map((seg) => (
                          <View
                            key={seg}
                            style={[s.strengthSegment, passwordStrength.score >= seg && { backgroundColor: strengthColor }]}
                          />
                        ))}
                      </View>
                      <View style={s.strengthRow}>
                        <Text style={s.strengthHint}>{strengthHint}</Text>
                        <Text style={[s.strengthLabel, { color: strengthColor }]}>{passwordStrength.label}</Text>
                      </View>
                    </View>
                  )}

                  <AuthInput
                    dark
                    label="Confirm password"
                    placeholder="Re-enter password"
                    iconName="shield-checkmark-outline"
                    secureTextEntry={!confirmVisible}
                    secureToggle
                    secureVisible={confirmVisible}
                    onToggleSecure={() => setConfirmVisible((v) => !v)}
                    textContentType="newPassword"
                    sanitizeAs="password"
                    returnKeyType="next"
                    onSubmitEditing={goNext}
                    value={confirmPassword}
                    onChangeText={(t) => { setConfirmPassword(t); setConfirmError(''); setError(''); }}
                    error={confirmError}
                  />
                </>
              ) : null}

              {step === 'otp' ? (
                <>
                  <View style={s.pendingBanner}>
                    <Icon name="mail-open-outline" size={22} color={AUTH.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.pendingTitle}>Check your inbox</Text>
                      <Text style={s.pendingText}>
                        Code sent to <Text style={{ fontWeight: '700', color: AUTH.text }}>{email.trim()}</Text>
                      </Text>
                    </View>
                  </View>

                  <AuthInput
                    dark
                    label="Verification code"
                    placeholder="6-digit code"
                    iconName="keypad-outline"
                    keyboardType="number-pad"
                    autoCapitalize="none"
                    textContentType="oneTimeCode"
                    autoFocus
                    value={verificationCode}
                    onChangeText={(t) => {
                      setVerificationCode(t.replace(/[^0-9]/g, '').slice(0, 6));
                      setError('');
                    }}
                  />

                  {resendSent && (
                    <View style={[s.feedbackBox, s.successBox]}>
                      <Icon name="checkmark-circle" size={16} color={AUTH.success} />
                      <Text style={[s.feedbackText, { color: AUTH.success }]}>A new code has been sent.</Text>
                    </View>
                  )}

                  <View style={s.linksRow}>
                    <TouchableOpacity onPress={handleResendCode} disabled={resendingCode} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      {resendingCode
                        ? <ActivityIndicator size="small" color={AUTH.accent} />
                        : <Text style={s.link}>Resend code</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleEmailConfirmed} disabled={checkingConfirmation} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      {checkingConfirmation
                        ? <ActivityIndicator size="small" color={AUTH.accent} />
                        : <Text style={s.link}>I already confirmed</Text>}
                    </TouchableOpacity>
                  </View>
                </>
              ) : null}

              {error ? (
                <View style={[s.feedbackBox, s.errorBox]}>
                  <Icon name="alert-circle" size={16} color={AUTH.error} />
                  <Text style={[s.feedbackText, { color: AUTH.error }]}>{error}</Text>
                </View>
              ) : null}

              {step === 'name' ? (
                <View style={s.switchFooter}>
                  <Text style={s.switchText}>Already have an account?</Text>
                  <TouchableOpacity onPress={() => { onGoToSignIn(); resetErrors(); }} activeOpacity={0.7}>
                    <Text style={s.switchLink}>Sign in</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </SmoothScrollView>

            {/* ── Pinned Continue ── */}
            <View style={s.footer}>
              <TouchableOpacity
                style={[s.footerBtn, continueDisabled && s.primaryBtnDisabled]}
                onPress={onContinue}
                disabled={continueDisabled}
                activeOpacity={0.9}
                accessibilityRole="button"
              >
                {otpSubmitting || submitting ? (
                  <ActivityIndicator color={AUTH.primaryBtnText} />
                ) : (
                  <Text style={s.primaryText}>{step === 'otp' ? 'Verify Code' : 'Continue'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  segmentRow: { flexDirection: 'row', gap: 5, marginTop: 8, marginHorizontal: 24 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: AUTH.border },
  segmentFilled: { backgroundColor: AUTH.text },
  navRow: { height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -4 },
  scroll: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 24 },
  title: { fontSize: 34, fontWeight: '800', color: AUTH.text, letterSpacing: -0.9, lineHeight: 39, marginBottom: 8 },
  titleAccent: { color: AUTH.accent },
  subtitle: { fontSize: 15, color: AUTH.textMuted, lineHeight: 21, marginBottom: 24 },

  socialBtn: {
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  appleBtn: { backgroundColor: '#FFFFFF' },
  appleText: { fontSize: 15.5, fontWeight: '600', color: '#000000' },
  googleBtn: { backgroundColor: AUTH.surface, borderWidth: 1, borderColor: AUTH.border },
  googleText: { fontSize: 15.5, fontWeight: '600', color: AUTH.text },
  socialLegal: {
    fontSize: 11.5,
    color: AUTH.textFaint,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 10,
    paddingHorizontal: 8,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: AUTH.border },
  dividerText: { fontSize: 12, color: AUTH.textFaint, fontWeight: '600', letterSpacing: 0.4 },

  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
  },
  footerBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: AUTH.primaryBtn,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: { opacity: 0.55 },
  primaryText: { fontSize: 17, fontWeight: '700', color: AUTH.primaryBtnText },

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
  successBox: { backgroundColor: 'rgba(74,222,128,0.14)' },
  feedbackText: { flex: 1, fontSize: 13, fontWeight: '500' },

  strengthWrap: { marginTop: -3, marginBottom: 12 },
  strengthSegments: { flexDirection: 'row', gap: 5, marginBottom: 6 },
  strengthSegment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: AUTH.surfaceStrong },
  strengthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  strengthHint: { fontSize: 12, color: AUTH.textMuted },
  strengthLabel: { fontSize: 12, fontWeight: '700' },

  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AUTH.surface,
    borderWidth: 1,
    borderColor: AUTH.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  pendingTitle: { fontSize: 14, fontWeight: '700', color: AUTH.text },
  pendingText: { fontSize: 12.5, color: AUTH.textMuted, marginTop: 2 },
  linksRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { fontSize: 13, fontWeight: '600', color: AUTH.accent },

  switchFooter: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 22 },
  switchText: { fontSize: 14, color: AUTH.textMuted },
  switchLink: { fontSize: 14, fontWeight: '700', color: AUTH.accent },

  heroLinksRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  heroLink: { color: AUTH.accent, fontSize: 13.5, fontWeight: '600' },
  heroLinkDot: { color: AUTH.textFaint, fontSize: 13.5 },
  legalLink: { color: AUTH.accent, fontWeight: '600' },
});
