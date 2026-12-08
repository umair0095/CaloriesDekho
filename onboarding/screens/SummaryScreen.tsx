import React, { useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import OnboardingLayout from '../components/OnboardingLayout';
import { useTheme } from '../../theme/useTheme';
import { useOnboarding } from '../state/OnboardingContext';
import { useOnboardingStep } from '../state/OnboardingStepContext';
import { saveOnboardingProfile } from '../../lib/profilePersistence';
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth';
import { kgToLbs, cmToFeet, getGoalDescription } from '../../lib/healthCalculations';
import Icon from '../../components/Icon';
import logger from '../../utils/logger';
import { appAlert } from '../../lib/appAlert';

interface SummaryScreenProps {
  onNext?: () => void;
  onComplete?: (userId: string, savedUser?: import('../../types').User) => void | Promise<void>;
  onBack: () => void;
}

export default function SummaryScreen({ onComplete, onBack }: SummaryScreenProps) {
  const { colors, commonStyles } = useTheme();
  const { state, reset } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const { user: authUser } = useSupabaseAuth();
  const [isSaving, setIsSaving] = useState(false);

  const handleFinish = async () => {
    if (!authUser) {
      appAlert('Error', 'No authenticated user found. Please sign in again.');
      return;
    }

    setIsSaving(true);
    try {
      const savedUser = await saveOnboardingProfile({
        userId: authUser.id,
        sex: state.sex,
        age: state.age,
        heightCm: state.heightCm,
        weightKg: state.weightKg,
        stepsPerWeek: state.stepsPerWeek,
        gymHoursPerWeek: state.gymHoursPerWeek,
        goal: state.goal,
        targetWeightKg: state.targetWeightKg,
        bmr: state.bmr,
        tdee: state.tdee,
        calorieTarget: state.calorieTarget,
      });

      reset(); // Clear onboarding state
      if (!onComplete) {
        logger.error('SummaryScreen: onComplete missing');
        return;
      }
      await onComplete(authUser.id, savedUser);
    } catch (error) {
      logger.error('Error saving profile:', error);
      appAlert(
        'Save Failed',
        'We couldn\'t save your profile. Please check your connection and try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsSaving(false);
    }
  };

  const { feet, inches } = cmToFeet(state.heightCm);

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Your plan is ready"
      subtitle="Take a final look before we save. You can change any of this later."
      onBack={onBack}
      onNext={handleFinish}
      nextLabel={isSaving ? 'Saving...' : 'Get Started'}
      nextDisabled={isSaving}
      centerContent={false}
    >
      {isSaving && (
        <View style={{ alignItems: 'center', marginBottom: 24 }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[commonStyles.text, { marginTop: 12 }]}>Saving your profile...</Text>
        </View>
      )}

      {/* Calorie Target — hero */}
      <View
        style={{
          backgroundColor: colors.primaryMuted,
          borderRadius: 24,
          alignItems: 'center',
          paddingVertical: 28,
          paddingHorizontal: 24,
          marginBottom: 16,
        }}
      >
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.primary, letterSpacing: 0.2 }}>
          Daily calorie target
        </Text>
        <Text style={{ fontSize: 60, lineHeight: 66, fontWeight: '700', color: colors.primary, letterSpacing: -1.5, includeFontPadding: false, marginTop: 6 }}>
          {state.calorieTarget}
        </Text>
        <Text style={{ fontSize: 14, color: colors.primary, opacity: 0.8, fontWeight: '500', marginTop: 2 }}>
          calories per day
        </Text>
        {state.goal !== 'maintain' && (
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 12 }}>
            {state.goal === 'lose' ? 'Daily deficit' : 'Daily surplus'}:{' '}
            <Text style={{ fontWeight: '700', color: colors.text }}>
              {Math.abs(state.tdee - state.calorieTarget)} kcal
            </Text>
          </Text>
        )}
      </View>

      {/* Basic Info Card */}
      <View style={[commonStyles.card, { marginBottom: 16, borderRadius: 22 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
          <Icon name="person-outline" size={28} color={colors.primary} />
          <Text style={[commonStyles.h3, { marginLeft: 12, marginBottom: 0 }]}>Basics</Text>
        </View>

        <View style={{ gap: 12 }}>
          <SummaryRow label="Sex" value={state.sex === 'male' ? 'Male' : 'Female'} />
          <SummaryRow label="Age" value={`${state.age} years`} />
          <SummaryRow
            label="Height"
            value={`${state.heightCm} cm (${feet}' ${inches}")`}
          />
          <SummaryRow
            label="Weight"
            value={`${state.weightKg} kg (${Math.round(kgToLbs(state.weightKg))} lbs)`}
          />
          <SummaryRow
            label="Weekly Steps"
            value={`${state.stepsPerWeek.toLocaleString()} steps`}
          />
          <SummaryRow
            label="Weekly Training"
            value={`${state.gymHoursPerWeek} hrs/week`}
          />
        </View>
      </View>

      {/* Metabolism Card */}
      <View style={[commonStyles.card, { marginBottom: 16, borderRadius: 22 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
          <Icon name="flame-outline" size={28} color={colors.primary} />
          <Text style={[commonStyles.h3, { marginLeft: 12, marginBottom: 0 }]}>Metabolism</Text>
        </View>

        <View style={{ gap: 12 }}>
          <SummaryRow label="BMR (Basal Metabolic Rate)" value={`${state.bmr} kcal/day`} />
          <SummaryRow label="TDEE (Maintenance Calories)" value={`${state.tdee} kcal/day`} />
        </View>
      </View>

      {/* Goal Card */}
      <View style={[commonStyles.card, { marginBottom: 16, borderRadius: 22 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
          <Icon name="flag-outline" size={28} color={colors.primary} />
          <Text style={[commonStyles.h3, { marginLeft: 12, marginBottom: 0 }]}>Goal</Text>
        </View>

        <View style={{ gap: 12 }}>
          <SummaryRow
            label="Goal Type"
            value={state.goal === 'lose' ? 'Lose Weight' : state.goal === 'gain' ? 'Gain Weight' : 'Maintain Weight'}
            subtitle={getGoalDescription(state.goal)}
          />
          {state.goal !== 'maintain' && (
            <>
              <SummaryRow
                label="Target Weight"
                value={`${state.targetWeightKg} kg (${Math.round(kgToLbs(state.targetWeightKg))} lbs)`}
              />
              <SummaryRow
                label="Pace"
                value={`${state.paceKgPerWeek.toFixed(2)} kg/week (${(kgToLbs(state.paceKgPerWeek)).toFixed(2)} lbs/week)`}
              />
            </>
          )}
        </View>
      </View>

    </OnboardingLayout>
  );
}

// Helper component for summary rows
function SummaryRow({
  label,
  value,
  subtitle,
}: {
  label: string;
  value: string;
  subtitle?: string;
}) {
  const { colors, commonStyles } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: subtitle ? 'flex-start' : 'center',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={[commonStyles.text, { color: colors.textSecondary }]}>{label}</Text>
        {subtitle && (
          <Text style={[commonStyles.textSmall, { color: colors.textLight, marginTop: 4 }]}>
            {subtitle}
          </Text>
        )}
      </View>
      <Text style={[commonStyles.text, { fontWeight: '600', color: colors.text, textAlign: 'right' }]}>
        {value}
      </Text>
    </View>
  );
}
