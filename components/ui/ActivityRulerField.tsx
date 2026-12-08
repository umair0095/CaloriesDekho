import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import RulerPicker from './RulerPicker';
import {
  TRAINING_HOURS_PER_WEEK_MAX,
  TRAINING_HOURS_PER_WEEK_MIN,
  TRAINING_HOURS_PER_WEEK_STEP,
  WEEKLY_STEPS_MAX,
  WEEKLY_STEPS_MIN,
  WEEKLY_STEPS_STEP,
} from '../../utils/calculations';
import { useOnboardingFieldCentered } from '../../onboarding/state/OnboardingFieldLayoutContext';

export type ActivityRulerKind = 'steps' | 'trainingHours';

export interface ActivityRulerFieldProps {
  kind: ActivityRulerKind;
  value: number;
  onChange: (value: number) => void;
  accentColor?: string;
  privacyNote?: string;
}

export default function ActivityRulerField({
  kind,
  value,
  onChange,
  accentColor,
  privacyNote,
}: ActivityRulerFieldProps) {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.secondary;
  const centered = useOnboardingFieldCentered();

  const rulerConfig = useMemo(() => {
    if (kind === 'steps') {
      return {
        value,
        min: WEEKLY_STEPS_MIN,
        max: WEEKLY_STEPS_MAX,
        step: WEEKLY_STEPS_STEP,
        majorEvery: 5,
        formatMajorLabel: (v: number) =>
          v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)),
        onChange,
      };
    }
    return {
      value,
      min: TRAINING_HOURS_PER_WEEK_MIN,
      max: TRAINING_HOURS_PER_WEEK_MAX,
      step: TRAINING_HOURS_PER_WEEK_STEP,
      majorEvery: 2,
      formatMajorLabel: (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1)),
      onChange,
    };
  }, [kind, value, onChange]);

  const displayMain = useMemo(() => {
    if (kind === 'steps') return value.toLocaleString();
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }, [kind, value]);

  const displayUnit = kind === 'steps' ? 'steps / wk' : 'hrs / wk';

  return (
    <View style={[styles.wrap, centered && styles.wrapCentered]}>
      <View style={[styles.hero, centered && styles.heroCentered]}>
        <Text style={[styles.heroValue, { color: colors.text }]}>{displayMain}</Text>
        <Text style={[styles.heroUnit, { color: colors.textSecondary }]}>{displayUnit}</Text>
      </View>

      <RulerPicker
        value={rulerConfig.value}
        min={rulerConfig.min}
        max={rulerConfig.max}
        step={rulerConfig.step}
        majorEvery={rulerConfig.majorEvery}
        formatMajorLabel={rulerConfig.formatMajorLabel}
        onChange={rulerConfig.onChange}
        indicatorColor={accent}
        tickColor={colors.textMuted + '55'}
        labelColor={colors.textMuted}
      />

      {privacyNote ? (
        <Text style={[styles.privacy, { color: colors.textMuted }, centered && styles.privacyCentered]}>
          {privacyNote}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    marginTop: 8,
  },
  wrapCentered: {
    alignItems: 'center',
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 32,
    gap: 6,
  },
  heroCentered: {
    justifyContent: 'center',
  },
  heroValue: {
    fontSize: 56,
    fontWeight: '800',
    letterSpacing: -2,
    lineHeight: 60,
  },
  heroUnit: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 10,
  },
  privacy: {
    marginTop: 28,
    fontSize: 13,
    lineHeight: 18,
  },
  privacyCentered: {
    textAlign: 'center',
    paddingHorizontal: 12,
  },
});
