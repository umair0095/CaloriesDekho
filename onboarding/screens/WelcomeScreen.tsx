import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import OnboardingLayout from '../components/OnboardingLayout';
import { useTheme } from '../../theme/useTheme';
import { useOnboardingStep } from '../state/OnboardingStepContext';
import Icon from '../../components/Icon';

interface WelcomeScreenProps {
  onNext: () => void;
  onBack?: () => void;
}

const FEATURES = [
  { icon: 'calculator-outline', text: 'Your personalized calorie & macro target' },
  { icon: 'restaurant-outline', text: 'Hundreds of Pakistani foods with accurate macros' },
  { icon: 'trending-up-outline', text: 'Weight trends and progress analytics' },
  { icon: 'shield-checkmark-outline', text: 'A safe, realistic plan built for your lifestyle' },
];

export default function WelcomeScreen({ onNext }: WelcomeScreenProps) {
  const { colors } = useTheme();
  const { step, total } = useOnboardingStep();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        heroWrap: {
          alignItems: 'center',
          marginTop: 8,
          marginBottom: 28,
        },
        heroTile: {
          width: 96,
          height: 96,
          borderRadius: 28,
          backgroundColor: colors.primaryMuted,
          alignItems: 'center',
          justifyContent: 'center',
        },
        timeRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          marginTop: 14,
        },
        timeText: {
          fontSize: 13,
          color: colors.textSecondary,
          fontWeight: '500',
        },
        featureList: {
          width: '100%',
          gap: 22,
        },
        featureRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 16,
        },
        featureIconWrap: {
          width: 40,
          height: 40,
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        },
        featureText: {
          flex: 1,
          fontSize: 15,
          fontWeight: '500',
          color: colors.text,
          lineHeight: 20,
        },
      }),
    [colors],
  );

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Welcome to CaloriesDekho"
      subtitle="A few quick questions and we'll build a nutrition plan made just for you."
      onNext={onNext}
      nextLabel="Get Started"
      showBack={false}
      centerContent={false}
    >
      <View style={styles.heroWrap}>
        <View style={styles.heroTile}>
          <Icon name="restaurant" size={44} color={colors.primary} />
        </View>
        <View style={styles.timeRow}>
          <Icon name="time-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.timeText}>Takes about 2 minutes</Text>
        </View>
      </View>

      <View style={styles.featureList}>
        {FEATURES.map((f, i) => (
          <View key={i} style={styles.featureRow}>
            <View style={styles.featureIconWrap}>
              <Icon name={f.icon as any} size={26} color={colors.primary} />
            </View>
            <Text style={styles.featureText}>{f.text}</Text>
          </View>
        ))}
      </View>
    </OnboardingLayout>
  );
}
