import React, { useState } from 'react';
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
import {
  resetPasswordForEmail,
  signOut,
  updatePassword,
  verifyPasswordResetCode,
} from '../lib/supabaseAuth';
import { sanitizeOtp } from '../utils/sanitize';
import logger from '../utils/logger';
import AuthInput from './components/AuthInput';
import Icon from '../components/Icon';
import SmoothScrollView from '../components/ui/SmoothScrollView';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function friendlyResetError(raw: string): string {
  const msg = raw.toLowerCase();
  if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('security purposes'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (msg.includes('expired') || msg.includes('invalid'))
    return 'That code is wrong or has expired. Check it or request a new one.';
  if (msg.includes('different from the old'))
    return 'Choose a password you haven’t used before.';
  if (msg.includes('password'))
    return 'That password isn’t strong enough. Try a longer one.';
  if (msg.includes('network') || msg.includes('fetch'))
    return 'Network error. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

type Props = {
  initialEmail: string;
  /** Called when the password has been changed or the user backs out. */
  onClose: () => void;
};

export const ResetPasswordScreen: React.FC<Props> = ({ initialEmail, onClose }) => {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  // A code only works once, so remember when it has been accepted.
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    code?: string;
    password?: string;
    confirm?: string;
  }>({});

  const clearErrors = () => {
    setError('');
    setFieldErrors({});
  };

  /** Runs a request with the buttons disabled, showing any error it throws. */
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    clearErrors();
    setNotice('');
    try {
      await action();
    } catch (e) {
      logger.warn('Password reset failed:', e);
      setError(friendlyResetError(e instanceof Error ? e.message : ''));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () => {
    const trimmed = email.trim();
    if (!EMAIL_REGEX.test(trimmed)) {
      setFieldErrors({ email: trimmed ? 'Invalid email' : 'Required' });
      return;
    }
    void run(async () => {
      const result = await resetPasswordForEmail(trimmed);
      if (result.error) throw result.error;
      setCode('');
      setStep('code');
      // Same message whether or not the account exists, so emails can't be probed.
      setNotice(`If ${trimmed} has an account, we’ve emailed it a reset code.`);
    });
  };

  const changePassword = () => {
    clearErrors();
    if (!verified && code.length < 6) {
      setFieldErrors({ code: 'Enter the code from the email' });
      return;
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setFieldErrors({ password: '8+ chars, 1 letter, 1 number' });
      return;
    }
    if (confirm !== password) {
      setFieldErrors({ confirm: 'Doesn’t match' });
      return;
    }
    void run(async () => {
      if (!verified) {
        const check = await verifyPasswordResetCode(email, code);
        if (check.error) throw check.error;
        setVerified(true);
      }
      const result = await updatePassword(password);
      if (result.error) throw result.error;
      onClose();
    });
  };

  const goBack = () => {
    if (busy) return;
    if (verified) {
      // The code signed them in; leaving without a new password signs them out.
      void run(async () => {
        const result = await signOut();
        if (result.error) throw result.error;
        onClose();
      });
      return;
    }
    if (step === 'code') {
      clearErrors();
      setNotice('');
      setStep('email');
      return;
    }
    onClose();
  };

  return (
    <LinearGradient colors={AUTH.gradient} style={s.fill}>
      <SafeAreaView style={s.fill} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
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
            style={s.fill}
            contentContainerStyle={s.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={s.title}>
              Reset your{'\n'}<Text style={{ color: AUTH.accent }}>password</Text>
            </Text>
            <Text style={s.subtitle}>
              {step === 'email'
                ? 'Enter your email and we’ll send you a reset code.'
                : 'Enter the code and choose a new password.'}
            </Text>

            {error ? (
              <View style={[s.feedbackBox, { backgroundColor: AUTH.errorSurface }]}>
                <Icon name="alert-circle" size={16} color={AUTH.error} />
                <Text style={[s.feedbackText, { color: AUTH.error }]}>{error}</Text>
              </View>
            ) : null}
            {notice ? (
              <View style={[s.feedbackBox, { backgroundColor: AUTH.surface }]}>
                <Icon name="mail-outline" size={16} color={AUTH.text} />
                <Text style={[s.feedbackText, { color: AUTH.text }]}>{notice}</Text>
              </View>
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
                returnKeyType="send"
                onSubmitEditing={sendCode}
                value={email}
                onChangeText={(t) => { setEmail(t); clearErrors(); }}
                error={fieldErrors.email}
              />
            ) : (
              <>
                {!verified ? (
                  <AuthInput
                    dark
                    label="Reset code"
                    placeholder="Code from the email"
                    iconName="key-outline"
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    value={code}
                    onChangeText={(t) => { setCode(sanitizeOtp(t)); clearErrors(); }}
                    error={fieldErrors.code}
                  />
                ) : null}
                <AuthInput
                  dark
                  label="New password"
                  placeholder="8+ chars, 1 letter, 1 number"
                  iconName="lock-closed-outline"
                  secureTextEntry={!passwordVisible}
                  secureToggle
                  secureVisible={passwordVisible}
                  onToggleSecure={() => setPasswordVisible((v) => !v)}
                  autoCapitalize="none"
                  textContentType="newPassword"
                  sanitizeAs="password"
                  value={password}
                  onChangeText={(t) => { setPassword(t); clearErrors(); }}
                  error={fieldErrors.password}
                />
                <AuthInput
                  dark
                  label="Confirm new password"
                  placeholder="Enter it again"
                  iconName="lock-closed-outline"
                  secureTextEntry={!passwordVisible}
                  autoCapitalize="none"
                  textContentType="newPassword"
                  sanitizeAs="password"
                  value={confirm}
                  onChangeText={(t) => { setConfirm(t); clearErrors(); }}
                  error={fieldErrors.confirm}
                />
                {!verified ? (
                  <TouchableOpacity style={s.linkBtn} onPress={sendCode} disabled={busy} accessibilityRole="button">
                    <Text style={s.linkText}>Send a new code</Text>
                  </TouchableOpacity>
                ) : null}
              </>
            )}
          </SmoothScrollView>

          <View style={s.footer}>
            <TouchableOpacity
              style={[s.primaryBtn, busy && { opacity: 0.6 }]}
              onPress={step === 'email' ? sendCode : changePassword}
              disabled={busy}
              activeOpacity={0.9}
              accessibilityRole="button"
            >
              <LinearGradient
                colors={[AUTH.accent, AUTH.accentDeep]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFillObject}
              />
              {busy
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.primaryText}>{step === 'email' ? 'Send code' : 'Change password'}</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const s = StyleSheet.create({
  fill: { flex: 1 },
  navRow: { height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -4 },
  scroll: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 24 },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: AUTH.text,
    letterSpacing: -0.9,
    lineHeight: 39,
    marginBottom: 8,
  },
  subtitle: { fontSize: 15, color: AUTH.textMuted, lineHeight: 21, marginBottom: 22 },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
  },
  feedbackText: { flex: 1, fontSize: 13, fontWeight: '500' },
  linkBtn: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '600', color: AUTH.accent },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
  },
  primaryBtn: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  primaryText: { fontSize: 17, fontWeight: '600', color: '#fff' },
});
