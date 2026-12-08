import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import OnboardingLayout from '../components/OnboardingLayout';
import WarningBanner from '../components/WarningBanner';
import { useTheme } from '../../theme/useTheme';
import { useOnboarding } from '../state/OnboardingContext';
import { useOnboardingStep } from '../state/OnboardingStepContext';
import { checkCalorieSafety, getSafeCalorieRange } from '../../lib/healthCalculations';
import Icon from '../../components/Icon';
import { appAlert } from '../../lib/appAlert';

interface SafetyScreenProps {
  onNext: () => void;
  onBack: () => void;
}

export default function SafetyScreen({ onNext, onBack }: SafetyScreenProps) {
  const { colors, commonStyles } = useTheme();
  const { state, setCalorieTarget, setPaceKgPerWeek, setHasConfirmedOverride } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const [showOverrideOption, setShowOverrideOption] = useState(false);
  const [hasAgreed, setHasAgreed] = useState(false);

  const safety = checkCalorieSafety(
    state.calorieTarget,
    state.bmr,
    state.tdee,
    state.sex,
    state.goal
  );

  const safeRange = getSafeCalorieRange(state.bmr, state.sex);

  useEffect(() => {
    // Reset override when safety changes
    if (safety.isSafe) {
      setShowOverrideOption(false);
      setHasAgreed(false);
      setHasConfirmedOverride(false);
    } else {
      setShowOverrideOption(true);
    }
  }, [safety.isSafe]);

  const handleAdjustToSafe = () => {
    // Adjust to safe minimum/maximum
    let safeCalories: number;
    
    if (state.goal === 'lose') {
      safeCalories = Math.max(safeRange.recommendedMin, state.bmr);
    } else if (state.goal === 'gain') {
      safeCalories = Math.min(safeRange.recommendedMax, state.tdee + 500);
    } else {
      safeCalories = state.tdee;
    }

    setCalorieTarget(safeCalories);
    
    // Recalculate pace
    const dailyDelta = Math.abs(state.tdee - safeCalories);
    const weeklyKcal = dailyDelta * 7;
    const pace = weeklyKcal / 7700;
    setPaceKgPerWeek(Math.round(pace * 100) / 100);

    appAlert(
      'Adjusted to Safe Range',
      `Your calorie target has been adjusted to ${safeCalories} kcal/day, which is within the safe range.`
    );
  };

  const handleNext = () => {
    if (!safety.isSafe && !state.hasConfirmedOverride) {
      appAlert(
        'Unsafe Target',
        'Please adjust your target to a safe range or confirm that you understand the risks.',
        [{ text: 'OK' }]
      );
      return;
    }
    onNext();
  };

  const handleConfirmOverride = () => {
    if (!hasAgreed) {
      appAlert('Confirmation Required', 'Please check the box to confirm you understand the risks.');
      return;
    }
    setHasConfirmedOverride(true);
  };

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Safety Check"
      subtitle="We want your plan to be effective, realistic, and easy to sustain."
      onBack={onBack}
      onNext={handleNext}
      nextDisabled={!safety.isSafe && !state.hasConfirmedOverride}
    >
      {/* Current Target Card */}
      {(() => {
        const lvlColor = safety.level === 'safe' ? colors.success : safety.level === 'warning' ? colors.warning : colors.error;
        const lvlBg    = safety.level === 'safe' ? colors.successMuted : safety.level === 'warning' ? colors.warningMuted : colors.errorMuted;
        const lvlIcon  = safety.level === 'safe' ? 'checkmark-circle-outline' : safety.level === 'warning' ? 'warning-outline' : 'alert-circle-outline';
        return (
          <View style={{
            backgroundColor: colors.backgroundAlt,
            borderRadius: 24,
            padding: 20,
            marginBottom: 14,
            borderWidth: 1.5,
            borderColor: lvlColor + '30',
          }}>
            {/* Header badge */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: lvlBg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={lvlIcon as any} size={20} color={lvlColor} />
              </View>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>Your Target</Text>
            </View>

            {/* Big calorie number */}
            <View style={{ backgroundColor: lvlBg, borderRadius: 18, paddingVertical: 20, alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 52, fontWeight: '900', color: lvlColor, letterSpacing: -1.5, lineHeight: 58 }}>
                {state.calorieTarget}
              </Text>
              <Text style={{ fontSize: 14, color: lvlColor + 'AA', fontWeight: '600', marginTop: 2 }}>
                calories per day
              </Text>
            </View>

            {/* Reference rows */}
            {[
              { label: 'Your BMR',      value: `${state.bmr} kcal`,          color: colors.text },
              { label: 'Your TDEE',     value: `${state.tdee} kcal`,         color: colors.text },
              { label: 'Safe minimum',  value: `${safeRange.recommendedMin} kcal`, color: colors.success },
            ].map((row, i, arr) => (
              <View key={row.label} style={{
                flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                paddingVertical: 9,
                borderBottomWidth: i < arr.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}>
                <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>{row.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: row.color }}>{row.value}</Text>
              </View>
            ))}
          </View>
        );
      })()}

      {/* Warnings */}
      {safety.warnings.map((warning, index) => (
        <WarningBanner
          key={index}
          level={safety.level === 'danger' ? 'danger' : 'warning'}
          message={warning}
        />
      ))}

      {/* Safe - Show confirmation */}
      {safety.isSafe && (
        <View style={{
          backgroundColor: colors.backgroundAlt,
          borderRadius: 24,
          padding: 24,
          alignItems: 'center',
          marginTop: 6,
          borderWidth: 1.5,
          borderColor: colors.success + '30',
          gap: 12,
        }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.successMuted, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="shield-checkmark-outline" size={36} color={colors.success} />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.success, textAlign: 'center' }}>
            Your plan looks safe
          </Text>
          <Text style={{ fontSize: 14, lineHeight: 21, textAlign: 'center', color: colors.textSecondary }}>
            Your calorie target is within a healthy range for your current goal.
          </Text>
        </View>
      )}

      {/* Unsafe - Show options */}
      {!safety.isSafe && (
        <View style={{ marginTop: 16 }}>
          {/* Adjust to Safe button */}
          <TouchableOpacity
            onPress={handleAdjustToSafe}
            style={{
              backgroundColor: colors.success,
              paddingVertical: 16,
              paddingHorizontal: 24,
              borderRadius: 18,
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Icon name="shield-checkmark-outline" size={24} color={colors.backgroundAlt} />
              <Text
                style={[
                  commonStyles.text,
                  { marginLeft: 12, fontWeight: '700', color: colors.backgroundAlt },
                ]}
              >
                Adjust to Safe Range
              </Text>
            </View>
          </TouchableOpacity>

          {/* Override option */}
          {showOverrideOption && (
            <View
              style={{
                backgroundColor: colors.backgroundAlt,
                borderRadius: 22,
                padding: 20,
                borderWidth: 1.5,
                borderColor: colors.error,
              }}
            >
              <Text style={[commonStyles.h3, { marginBottom: 12, color: colors.error }]}>
                Override warning
              </Text>
              <Text style={[commonStyles.text, { marginBottom: 16, lineHeight: 22, color: colors.textSecondary }]}>
                We strongly recommend staying in the safe range. Extreme deficits or surpluses are harder to maintain and can affect recovery, energy, and consistency.
              </Text>

              {!state.hasConfirmedOverride && (
                <>
                  <TouchableOpacity
                    onPress={() => setHasAgreed(!hasAgreed)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      marginBottom: 16,
                      padding: 12,
                      backgroundColor: colors.background,
                      borderRadius: 14,
                    }}
                  >
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 6,
                        borderWidth: 2,
                        borderColor: hasAgreed ? colors.primary : colors.border,
                        backgroundColor: hasAgreed ? colors.primary : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12,
                      }}
                    >
                      {hasAgreed && <Icon name="checkmark" size={16} color={colors.background} />}
                    </View>
                    <Text style={[commonStyles.text, { flex: 1, lineHeight: 22 }]}>
                      I understand the risks and want to proceed anyway
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleConfirmOverride}
                    disabled={!hasAgreed}
                    style={{
                      backgroundColor: hasAgreed ? colors.error : colors.border,
                      paddingVertical: 14,
                      paddingHorizontal: 20,
                      borderRadius: 16,
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={[
                        commonStyles.text,
                        {
                          fontWeight: '600',
                          color: hasAgreed ? colors.backgroundAlt : colors.textLight,
                        },
                      ]}
                    >
                      Confirm Override
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {state.hasConfirmedOverride && (
                <View
                  style={{
                    backgroundColor: colors.error + '20',
                    padding: 16,
                    borderRadius: 14,
                    alignItems: 'center',
                  }}
                >
                  <Icon name="checkmark-circle-outline" size={32} color={colors.error} />
                  <Text style={[commonStyles.text, { marginTop: 8, fontWeight: '600', color: colors.error }]}>
                    Override Confirmed
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      )}
    </OnboardingLayout>
  );
}
