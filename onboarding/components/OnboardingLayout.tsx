import React, { ReactNode, useEffect, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, KeyboardAvoidingView,
  Platform, Keyboard,
} from 'react-native';
import SmoothScrollView from '../../components/ui/SmoothScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/useTheme';
import Icon from '../../components/Icon';
import { useSliderEdit } from '../state/SliderEditContext';
import { OnboardingFieldLayoutProvider } from '../state/OnboardingFieldLayoutContext';
import { hapticSelection } from '../../utils/haptics';

interface OnboardingLayoutProps {
  currentStep: number;
  totalSteps: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  showBack?: boolean;
  showNext?: boolean;
  /** Vertically center the content area (good for single-input steps). Default true. */
  centerContent?: boolean;
  /** Show the slim step-progress bar. Default true (off when reused outside the flow). */
  showProgress?: boolean;
}

/**
 * Apple-inspired onboarding chrome: a slim continuous progress bar, a borderless
 * top-left back chevron, a large left-aligned title with a quiet subtitle, and a
 * single full-width primary button pinned to the bottom.
 */
export default function OnboardingLayout({
  currentStep,
  totalSteps,
  title,
  subtitle,
  children,
  onBack,
  onNext,
  nextLabel = 'Continue',
  nextDisabled = false,
  showBack = true,
  showNext = true,
  centerContent = true,
  showProgress = true,
}: OnboardingLayoutProps) {
  const { colors } = useTheme();
  const sliderEdit = useSliderEdit();
  const isEditing = sliderEdit?.isEditing ?? false;
  const editHandlers = sliderEdit?.handlers ?? null;
  const showEditFooter = isEditing && editHandlers;

  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const completedSteps = Math.max(0, Math.min(totalSteps, currentStep));

  const s = useMemo(
    () => ({
      navRow: {
        height: 44,
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        paddingHorizontal: 12,
      },
      backBtn: {
        width: 44,
        height: 44,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        marginLeft: -4,
      },
      segmentRow: {
        flexDirection: 'row' as const,
        gap: 5,
        marginHorizontal: 24,
      },
      segment: {
        flex: 1,
        height: 4,
        borderRadius: 2,
      },
      segmentFilled: {
        backgroundColor: colors.primary,
      },
      segmentEmpty: {
        backgroundColor: colors.divider,
      },
      titleWrap: {
        paddingHorizontal: 24,
        paddingTop: 22,
        paddingBottom: 6,
      },
      title: {
        fontSize: 34,
        fontWeight: '800' as const,
        color: colors.text,
        letterSpacing: -0.9,
        lineHeight: 39,
      },
      subtitle: {
        fontSize: 16,
        fontWeight: '400' as const,
        color: colors.textSecondary,
        lineHeight: 22,
        marginTop: 10,
      },
      footer: {
        position: 'absolute' as const,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: colors.background,
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: Platform.OS === 'ios' ? 34 : 18,
        flexDirection: 'row' as const,
        gap: 12,
      },
      primaryBtn: {
        flex: 1,
        height: 54,
        borderRadius: 27,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        backgroundColor: colors.primary,
      },
      primaryBtnDisabled: {
        backgroundColor: colors.divider,
      },
      primaryText: {
        fontSize: 17,
        fontWeight: '600' as const,
        color: '#fff',
        letterSpacing: 0.1,
      },
      primaryTextDisabled: {
        color: colors.textMuted,
      },
      secondaryBtn: {
        height: 54,
        paddingHorizontal: 22,
        borderRadius: 27,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        backgroundColor: colors.surfaceElevated,
      },
      secondaryText: {
        fontSize: 16,
        fontWeight: '600' as const,
        color: colors.textSecondary,
      },
    }),
    [colors],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1 }}>
          {/* ── Nav: back chevron ── */}
          <View style={s.navRow}>
            {showBack && onBack ? (
              <TouchableOpacity
                onPress={() => {
                  void hapticSelection();
                  onBack();
                }}
                style={s.backBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Icon name="chevron-back" size={28} color={colors.text} />
              </TouchableOpacity>
            ) : (
              <View style={s.backBtn} />
            )}
          </View>

          {/* ── Segmented completion marks ── */}
          {showProgress ? (
            <View style={s.segmentRow}>
              {Array.from({ length: totalSteps }).map((_, i) => (
                <View
                  key={i}
                  style={[s.segment, i < completedSteps ? s.segmentFilled : s.segmentEmpty]}
                />
              ))}
            </View>
          ) : null}

          {/* ── Title block ── */}
          <View style={s.titleWrap}>
            <Text style={s.title}>{title}</Text>
            {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
          </View>

          {/* ── Scrollable content ── */}
          <SmoothScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: 120,
              paddingTop: 16,
              flexGrow: 1,
              justifyContent: keyboardVisible || !centerContent ? 'flex-start' : 'center',
            }}
            showsVerticalScrollIndicator={false}
            bounces
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            <OnboardingFieldLayoutProvider>
              <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}>{children}</View>
            </OnboardingFieldLayoutProvider>
          </SmoothScrollView>

          {/* ── Footer ── */}
          {!keyboardVisible && (
            <View style={s.footer}>
              {showEditFooter ? (
                <>
                  <TouchableOpacity onPress={editHandlers.onCancel} style={s.secondaryBtn} activeOpacity={0.8}>
                    <Text style={s.secondaryText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={editHandlers.onConfirm} style={s.primaryBtn} activeOpacity={0.9}>
                    <Text style={s.primaryText}>Confirm</Text>
                  </TouchableOpacity>
                </>
              ) : (
                showNext && onNext && (
                  <TouchableOpacity
                    onPress={onNext}
                    disabled={nextDisabled}
                    accessibilityRole="button"
                    style={[s.primaryBtn, nextDisabled && s.primaryBtnDisabled]}
                    activeOpacity={0.9}
                  >
                    <Text style={[s.primaryText, nextDisabled && s.primaryTextDisabled]}>{nextLabel}</Text>
                  </TouchableOpacity>
                )
              )}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
