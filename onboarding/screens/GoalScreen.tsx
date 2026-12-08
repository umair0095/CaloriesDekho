import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import OnboardingLayout from '../components/OnboardingLayout';
import { useTheme } from '../../theme/useTheme';
import { useOnboarding } from '../state/OnboardingContext';
import { useOnboardingStep } from '../state/OnboardingStepContext';
import { calculateCalorieTarget } from '../../lib/healthCalculations';
import Icon from '../../components/Icon';

interface GoalScreenProps {
  onNext: () => void;
  onBack: () => void;
}

export default function GoalScreen({ onNext, onBack }: GoalScreenProps) {
  const { colors, commonStyles } = useTheme();
  const { state, setGoal, setTargetWeightKg, setPaceKgPerWeek, setCalorieTarget } = useOnboarding();
  const { step, total } = useOnboardingStep();

  const goals: {
    value: 'lose' | 'maintain' | 'gain';
    icon: string;
    title: string;
    description: string;
  }[] = [
    {
      value: 'lose',
      icon: 'trending-down-outline',
      title: 'Lose Weight',
      description: 'Reduce body fat while preserving muscle',
    },
    {
      value: 'maintain',
      icon: 'remove-outline',
      title: 'Maintain Weight',
      description: 'Keep your current weight and build healthy habits',
    },
    {
      value: 'gain',
      icon: 'trending-up-outline',
      title: 'Gain Weight',
      description: 'Build muscle and increase body mass',
    },
  ];

  const handleGoalSelect = (goal: 'lose' | 'maintain' | 'gain') => {
    setGoal(goal);
    
    // Set initial target weight and pace based on goal
    if (goal === 'lose') {
      const targetWeight = Math.max(state.weightKg - 10, 40);
      setTargetWeightKg(targetWeight);
      setPaceKgPerWeek(0.5);
      const calories = calculateCalorieTarget(state.tdee, goal, 0.5);
      setCalorieTarget(calories);
    } else if (goal === 'gain') {
      const targetWeight = state.weightKg + 10;
      setTargetWeightKg(targetWeight);
      setPaceKgPerWeek(0.25);
      const calories = calculateCalorieTarget(state.tdee, goal, 0.25);
      setCalorieTarget(calories);
    } else {
      setTargetWeightKg(state.weightKg);
      setPaceKgPerWeek(0);
      setCalorieTarget(state.tdee);
    }
  };

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="What's your goal?"
      subtitle="Pick a direction. You can fine-tune pace and calories next."
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!state.goal}
      centerContent={false}
    >
      <View style={{ gap: 12 }}>
        {goals.map((goal) => {
          const selected = state.goal === goal.value;
          return (
            <TouchableOpacity
              key={goal.value}
              onPress={() => handleGoalSelect(goal.value)}
              accessibilityRole="button"
              activeOpacity={0.85}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingVertical: 16,
                paddingHorizontal: 16,
                borderRadius: 18,
                backgroundColor: selected ? colors.primaryMuted : colors.surfaceElevated,
                borderWidth: 1.5,
                borderColor: selected ? colors.primary : 'transparent',
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: selected ? colors.primary : colors.background,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name={goal.icon} size={22} color={selected ? '#fff' : colors.textSecondary} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 2 }}>
                  {goal.title}
                </Text>
                <Text style={[commonStyles.textSmall, { color: colors.textSecondary, lineHeight: 18 }]}>
                  {goal.description}
                </Text>
              </View>

              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: selected ? 0 : 1.5,
                  borderColor: colors.border,
                  backgroundColor: selected ? colors.primary : 'transparent',
                }}
              >
                {selected ? <Icon name="checkmark" size={16} color="#fff" /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </OnboardingLayout>
  );
}
