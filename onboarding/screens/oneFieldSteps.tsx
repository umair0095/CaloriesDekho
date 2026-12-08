import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import OnboardingLayout from '../components/OnboardingLayout';
import ValueSlider from '../components/ValueSlider';
import BodyMetricRulerField from '../../components/ui/BodyMetricRulerField';
import ActivityRulerField from '../../components/ui/ActivityRulerField';
import { useTheme } from '../../theme/useTheme';
import { useOnboarding } from '../state/OnboardingContext';
import { useOnboardingStep } from '../state/OnboardingStepContext';
import { calculateBMR, calculateTDEEFromActivity } from '../../lib/healthCalculations';
import type { TdeeBreakdown } from '../../lib/healthCalculations';
import Icon from '../../components/Icon';
import { appAlert } from '../../lib/appAlert';
import InfoTooltip from '../components/InfoTooltip';
import {
  TRAINING_HOURS_PER_WEEK_MAX,
  TRAINING_HOURS_PER_WEEK_MIN,
  WEEKLY_STEPS_MAX,
  WEEKLY_STEPS_MIN,
} from '../../utils/calculations';
import {
  calculateCalorieTarget,
  calculatePaceFromCalories,
  estimateGoalTime,
} from '../../lib/healthCalculations';

type StepProps = { onNext: () => void; onBack: () => void };

export function SexStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setSex } = useOnboarding();
  const { step, total } = useOnboardingStep();
  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Biological sex"
      subtitle="Used to estimate the calories your body burns at rest."
      onBack={onBack}
      onNext={onNext}
    >
      <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
        {(
          [
            { value: 'male' as const, label: 'Male', icon: 'male-outline' },
            { value: 'female' as const, label: 'Female', icon: 'female-outline' },
          ] as const
        ).map((option) => {
          const isSelected = state.sex === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              onPress={() => setSex(option.value)}
              accessibilityRole="button"
              activeOpacity={0.85}
              style={{
                flex: 1,
                paddingVertical: 28,
                paddingHorizontal: 10,
                borderRadius: 20,
                backgroundColor: isSelected ? colors.primaryMuted : colors.surfaceElevated,
                borderWidth: 1.5,
                borderColor: isSelected ? colors.primary : 'transparent',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isSelected ? colors.primary : colors.background,
                }}
              >
                <Icon name={option.icon as any} size={28} color={isSelected ? '#fff' : colors.textSecondary} />
              </View>
              <Text style={{ fontSize: 17, fontWeight: '600', color: isSelected ? colors.primary : colors.text }}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </OnboardingLayout>
  );
}

export function AgeStepScreen({ onNext, onBack }: StepProps) {
  const { state, setAge } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const validate = () => {
    if (state.age < 13 || state.age > 100) {
      appAlert('Invalid age', 'Enter an age between 13 and 100.');
      return;
    }
    onNext();
  };
  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Your age" subtitle="Years." onBack={onBack} onNext={validate}>
      <ValueSlider label="Age" value={state.age} min={13} max={100} step={1} unit=" yrs" onChange={setAge} />
    </OnboardingLayout>
  );
}

export function HeightStepScreen({ onNext, onBack }: StepProps) {
  const { state, setHeightCm, setHeightUnit } = useOnboarding();
  const { step, total } = useOnboardingStep();

  const validate = () => {
    if (state.heightCm < 100 || state.heightCm > 250) {
      appAlert('Invalid height', 'Please enter a valid height.');
      return;
    }
    onNext();
  };

  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Your height" subtitle="Used for calorie estimates." onBack={onBack} onNext={validate}>
      <BodyMetricRulerField
        kind="height"
        valueMetric={state.heightCm}
        unit={state.heightUnit === 'cm' ? 'metric' : 'imperial'}
        onUnitChange={(u) => setHeightUnit(u === 'metric' ? 'cm' : 'ft')}
        onChangeMetric={setHeightCm}
        privacyNote="Your personal information won't be collected or shared."
      />
    </OnboardingLayout>
  );
}

export function WeightStepScreen({ onNext, onBack }: StepProps) {
  const { state, setWeightKg, setWeightUnit } = useOnboarding();
  const { step, total } = useOnboardingStep();

  const validate = () => {
    if (state.weightKg < 30 || state.weightKg > 150) {
      appAlert('Invalid weight', 'Please enter a valid weight.');
      return;
    }
    onNext();
  };

  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Your weight" subtitle="Current body weight." onBack={onBack} onNext={validate}>
      <BodyMetricRulerField
        kind="weight"
        valueMetric={state.weightKg}
        unit={state.weightUnit === 'kg' ? 'metric' : 'imperial'}
        onUnitChange={(u) => setWeightUnit(u === 'metric' ? 'kg' : 'lb')}
        onChangeMetric={setWeightKg}
        privacyNote="Your personal information won't be collected or shared."
      />
    </OnboardingLayout>
  );
}

export function StepsStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setStepsPerWeek } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const validate = () => {
    if (state.stepsPerWeek < WEEKLY_STEPS_MIN || state.stepsPerWeek > WEEKLY_STEPS_MAX) {
      appAlert('Invalid steps', `Use ${WEEKLY_STEPS_MIN.toLocaleString()}–${WEEKLY_STEPS_MAX.toLocaleString()} steps per week.`);
      return;
    }
    onNext();
  };
  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Weekly steps" subtitle="Typical movement, all week." onBack={onBack} onNext={validate}>
      <ActivityRulerField
        kind="steps"
        value={state.stepsPerWeek}
        onChange={setStepsPerWeek}
        accentColor={colors.primary}
        privacyNote="Your personal information won't be collected or shared."
      />
    </OnboardingLayout>
  );
}

export function GymStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setGymHoursPerWeek } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const validate = () => {
    if (state.gymHoursPerWeek < TRAINING_HOURS_PER_WEEK_MIN || state.gymHoursPerWeek > TRAINING_HOURS_PER_WEEK_MAX) {
      appAlert('Invalid training hours', `Use ${TRAINING_HOURS_PER_WEEK_MIN}–${TRAINING_HOURS_PER_WEEK_MAX} hours per week.`);
      return;
    }
    onNext();
  };
  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Weekly training" subtitle="Structured workouts, hours per week." onBack={onBack} onNext={validate}>
      <ActivityRulerField
        kind="trainingHours"
        value={state.gymHoursPerWeek}
        onChange={setGymHoursPerWeek}
        accentColor={colors.primary}
        privacyNote="Your personal information won't be collected or shared."
      />
    </OnboardingLayout>
  );
}

export function BmrOnlyStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setBmr } = useOnboarding();
  const { step, total } = useOnboardingStep();
  useEffect(() => {
    setBmr(calculateBMR(state.weightKg, state.heightCm, state.age, state.sex));
  }, [state.weightKg, state.heightCm, state.age, state.sex, setBmr]);

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Your BMR"
      subtitle="Calories your body burns at rest."
      onBack={onBack}
      onNext={onNext}
    >
      <View style={{ backgroundColor: colors.surfaceElevated, borderRadius: 22, padding: 20 }}>
        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="flame-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>BMR</Text>
              <InfoTooltip
                title="Basal Metabolic Rate"
                content="Estimated from your sex, age, height, and weight."
              />
            </View>
          </View>
        </View>
        <View style={{ backgroundColor: colors.primaryMuted, borderRadius: 18, paddingVertical: 20, alignItems: 'center' }}>
          <Text style={{ fontSize: 56, fontWeight: '700', color: colors.primary, letterSpacing: -1.5 }}>{state.bmr}</Text>
          <Text style={{ fontSize: 14, color: colors.primary + 'AA', fontWeight: '600', marginTop: 2 }}>kcal / day</Text>
        </View>
      </View>
    </OnboardingLayout>
  );
}

export function TdeeOnlyStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setBmr, setTdee } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const [breakdown, setBreakdown] = useState<TdeeBreakdown>({ neat: 0, eat: 0, tef: 0, tdee: 0 });

  useEffect(() => {
    const bmr = calculateBMR(state.weightKg, state.heightCm, state.age, state.sex);
    const bd = calculateTDEEFromActivity(bmr, state.stepsPerWeek, state.gymHoursPerWeek, state.weightKg, state.heightCm);
    setBmr(bmr);
    setTdee(bd.tdee);
    setBreakdown(bd);
  }, [state.weightKg, state.heightCm, state.age, state.sex, state.stepsPerWeek, state.gymHoursPerWeek, setBmr, setTdee]);

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Your TDEE"
      subtitle="Maintenance calories including activity."
      onBack={onBack}
      onNext={onNext}
    >
      <View style={{ backgroundColor: colors.surfaceElevated, borderRadius: 22, padding: 20 }}>
        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primary + '14', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="fitness-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>TDEE</Text>
              <InfoTooltip
                title="Total Daily Energy Expenditure"
                content="BMR plus movement, training, and the thermic effect of food."
              />
            </View>
          </View>
        </View>
        <View style={{ backgroundColor: colors.primary + '08', borderRadius: 18, paddingVertical: 20, alignItems: 'center', marginBottom: 14 }}>
          <Text style={{ fontSize: 56, fontWeight: '700', color: colors.primary, letterSpacing: -1.5 }}>{state.tdee}</Text>
          <Text style={{ fontSize: 14, color: colors.primary + 'AA', fontWeight: '600', marginTop: 2 }}>kcal / day</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            { icon: 'flame-outline', label: 'BMR', value: `${state.bmr}`, color: colors.primary, bg: colors.primaryMuted },
            { icon: 'footsteps-outline', label: 'Steps', value: `+${breakdown.neat}`, color: colors.primary, bg: colors.primaryMuted },
            { icon: 'barbell-outline', label: 'Training', value: `+${breakdown.eat}`, color: colors.primary, bg: colors.primaryMuted },
            { icon: 'restaurant-outline', label: 'TEF', value: `+${breakdown.tef}`, color: colors.primary, bg: colors.primaryMuted },
          ].map((c) => (
            <View key={c.label} style={{ flexBasis: '48%', flexGrow: 1, backgroundColor: c.bg, borderRadius: 14, padding: 10, alignItems: 'center', gap: 4 }}>
              <Icon name={c.icon as any} size={16} color={c.color} />
              <Text style={{ fontSize: 14, fontWeight: '800', color: c.color }}>{c.value}</Text>
              <Text style={{ fontSize: 10, color: c.color + 'AA', fontWeight: '600' }}>{c.label}</Text>
            </View>
          ))}
        </View>
      </View>
    </OnboardingLayout>
  );
}

export function MaintainPlanStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setCalorieTarget, setTargetWeightKg, setPaceKgPerWeek } = useOnboarding();
  const { step, total } = useOnboardingStep();
  useEffect(() => {
    setTargetWeightKg(state.weightKg);
    setPaceKgPerWeek(0);
    setCalorieTarget(state.tdee);
  }, [state.weightKg, state.tdee, setCalorieTarget, setTargetWeightKg, setPaceKgPerWeek]);

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Maintenance"
      subtitle="We’ll match calories to your TDEE."
      onBack={onBack}
      onNext={onNext}
    >
      <View
        style={{
          backgroundColor: colors.surfaceElevated,
          borderRadius: 22,
          padding: 24,
          alignItems: 'center',
          gap: 10,
        }}
      >
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="checkmark-circle-outline" size={34} color={colors.primary} />
        </View>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' }}>Daily target</Text>
        <View style={{ backgroundColor: colors.primaryMuted, borderRadius: 18, paddingVertical: 18, paddingHorizontal: 32, alignItems: 'center', marginTop: 4 }}>
          <Text style={{ fontSize: 56, fontWeight: '700', color: colors.primary, letterSpacing: -1.5 }}>{state.tdee}</Text>
          <Text style={{ fontSize: 14, color: colors.primary + 'AA', fontWeight: '600', marginTop: 2 }}>kcal / day</Text>
        </View>
      </View>
    </OnboardingLayout>
  );
}

export function TargetWeightStepScreen({ onNext, onBack }: StepProps) {
  const { state, setTargetWeightKg, setCalorieTarget, setWeightUnit } = useOnboarding();
  const { step, total } = useOnboardingStep();

  const onChange = (w: number) => {
    setTargetWeightKg(w);
    if (state.goal !== 'maintain') {
      setCalorieTarget(calculateCalorieTarget(state.tdee, state.goal, state.paceKgPerWeek));
    }
  };

  return (
    <OnboardingLayout
      currentStep={step}
      totalSteps={total}
      title="Target weight"
      subtitle="Where you want the scale to land."
      onBack={onBack}
      onNext={onNext}
    >
      <BodyMetricRulerField
        kind="weight"
        valueMetric={state.targetWeightKg}
        unit={state.weightUnit === 'kg' ? 'metric' : 'imperial'}
        onUnitChange={(u) => setWeightUnit(u === 'metric' ? 'kg' : 'lb')}
        onChangeMetric={onChange}
        privacyNote="Your personal information won't be collected or shared."
      />
    </OnboardingLayout>
  );
}

export function PaceStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setPaceKgPerWeek, setCalorieTarget } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const [editing, setEditing] = useState(false);

  const paceRange =
    state.goal === 'lose' ? { min: 0.1, max: 1.5, step: 0.1 } : state.goal === 'gain' ? { min: 0.1, max: 0.8, step: 0.05 } : { min: 0, max: 0, step: 0.1 };

  const onChange = (pace: number) => {
    setEditing(true);
    setPaceKgPerWeek(pace);
    setCalorieTarget(calculateCalorieTarget(state.tdee, state.goal, pace));
    setTimeout(() => setEditing(false), 80);
  };

  const timeEstimate = estimateGoalTime(state.weightKg, state.targetWeightKg, state.paceKgPerWeek);

  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Weekly pace" subtitle="Kg change per week." onBack={onBack} onNext={onNext}>
      <ValueSlider
        label={`Weekly ${state.goal === 'lose' ? 'loss' : 'gain'}`}
        value={state.paceKgPerWeek}
        min={paceRange.min}
        max={paceRange.max}
        step={paceRange.step}
        unit=" kg/wk"
        onChange={onChange}
        formatValue={(v) => `${v.toFixed(2)} kg/wk`}
      />
      {!editing && timeEstimate ? (
        <View style={{ marginTop: 14, padding: 16, borderRadius: 16, backgroundColor: colors.primaryMuted, alignItems: 'center' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, textAlign: 'center' }}>Rough timeline</Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, textAlign: 'center' }}>
            ~{timeEstimate.weeks} wk · ~{timeEstimate.months} mo · ~{timeEstimate.estimatedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </Text>
        </View>
      ) : null}
    </OnboardingLayout>
  );
}

export function CalorieTargetStepScreen({ onNext, onBack }: StepProps) {
  const { colors } = useTheme();
  const { state, setCalorieTarget, setPaceKgPerWeek } = useOnboarding();
  const { step, total } = useOnboardingStep();
  const minCalories = Math.max(1000, state.bmr - 800);
  const maxCalories = state.tdee + 1000;

  const onChange = (calories: number) => {
    setCalorieTarget(calories);
    setPaceKgPerWeek(calculatePaceFromCalories(state.tdee, calories, state.goal));
  };

  return (
    <OnboardingLayout currentStep={step} totalSteps={total} title="Daily calories" subtitle="Fine-tune your intake target." onBack={onBack} onNext={onNext}>
      <ValueSlider
        label="Calorie target"
        value={state.calorieTarget}
        min={minCalories}
        max={maxCalories}
        step={50}
        unit=" kcal"
        onChange={onChange}
        description={`TDEE ${state.tdee} kcal`}
        accentColor={colors.primary}
        control="slider"
      />
    </OnboardingLayout>
  );
}
