import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { hapticSelection } from '../../utils/haptics';
import { kgToLbs, lbsToKg, cmToFeet } from '../../lib/healthCalculations';
import RulerPicker from './RulerPicker';
import { useOnboardingFieldCentered } from '../../onboarding/state/OnboardingFieldLayoutContext';

export type BodyMetricKind = 'weight' | 'height';

export interface BodyMetricRulerFieldProps {
  kind: BodyMetricKind;
  /** Canonical stored value: kg for weight, cm for height. */
  valueMetric: number;
  unit: 'metric' | 'imperial';
  onUnitChange: (unit: 'metric' | 'imperial') => void;
  onChangeMetric: (value: number) => void;
  accentColor?: string;
  privacyNote?: string;
  /** Optional weight range override (kg). Defaults to the onboarding 30–150 range. */
  kgMin?: number;
  kgMax?: number;
}

const CM_MIN = 100;
const CM_MAX = 250;
const KG_MIN = 0;
const KG_MAX = 150;
const LBS_MIN = 0;
const LBS_MAX = 330;
const IN_MIN = Math.round(CM_MIN / 2.54);
const IN_MAX = Math.round(CM_MAX / 2.54);

function cmToTotalInches(cm: number): number {
  return Math.round(cm / 2.54);
}

function totalInchesToCm(inches: number): number {
  return Math.round(inches * 2.54);
}

export default function BodyMetricRulerField({
  kind,
  valueMetric,
  unit,
  onUnitChange,
  onChangeMetric,
  accentColor,
  privacyNote,
  kgMin,
  kgMax,
}: BodyMetricRulerFieldProps) {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.secondary;
  const centered = useOnboardingFieldCentered();

  const imperial = unit === 'imperial';

  const rulerConfig = useMemo(() => {
    if (kind === 'weight') {
      const kgLo = kgMin ?? KG_MIN;
      const kgHi = kgMax ?? KG_MAX;
      if (!imperial) {
        return {
          value: valueMetric,
          min: kgLo,
          max: kgHi,
          step: 0.1,
          majorEvery: 10,
          formatMajorLabel: (v: number) => String(Math.round(v)),
          onChange: (v: number) => onChangeMetric(v),
        };
      }
      const lbs = Math.round(kgToLbs(valueMetric));
      return {
        value: lbs,
        min: kgMin != null ? Math.round(kgToLbs(kgLo)) : LBS_MIN,
        max: kgMax != null ? Math.round(kgToLbs(kgHi)) : LBS_MAX,
        step: 1,
        majorEvery: 10,
        formatMajorLabel: (v: number) => String(Math.round(v)),
        onChange: (v: number) => onChangeMetric(lbsToKg(v)),
      };
    }

    if (!imperial) {
      return {
        value: valueMetric,
        min: CM_MIN,
        max: CM_MAX,
        step: 1,
        majorEvery: 10,
        formatMajorLabel: (v: number) => String(Math.round(v)),
        onChange: (v: number) => onChangeMetric(v),
      };
    }
    const totalIn = cmToTotalInches(valueMetric);
    return {
      value: totalIn,
      min: IN_MIN,
      max: IN_MAX,
      step: 1,
      majorEvery: 12,
      formatMajorLabel: (v: number) => {
        const ft = Math.floor(v / 12);
        return String(ft);
      },
      onChange: (v: number) => onChangeMetric(totalInchesToCm(v)),
    };
  }, [kind, imperial, valueMetric, onChangeMetric, kgMin, kgMax]);

  const displayMain = useMemo(() => {
    if (kind === 'weight') {
      if (!imperial) return valueMetric.toFixed(1);
      return String(Math.round(kgToLbs(valueMetric)));
    }
    if (!imperial) return String(Math.round(valueMetric));
    const { feet, inches } = cmToFeet(valueMetric);
    return `${feet}'${inches}"`;
  }, [kind, imperial, valueMetric]);

  const displayUnit = useMemo(() => {
    if (kind === 'weight') return imperial ? 'lbs' : 'kg';
    return imperial ? '' : 'cm';
  }, [kind, imperial]);

  const leftLabel = kind === 'weight' ? 'Lbs' : 'Ft/In';
  const rightLabel = kind === 'weight' ? 'Kg' : 'Cm';

  const setUnit = (next: 'metric' | 'imperial') => {
    void hapticSelection();
    onUnitChange(next);
  };

  return (
    <View style={[styles.wrap, centered && styles.wrapCentered]}>
      <View
        style={[
          styles.unitToggle,
          { backgroundColor: colors.backgroundAlt, borderColor: colors.border },
          centered && { alignSelf: 'center' as const },
        ]}
      >
        <TouchableOpacity
          onPress={() => setUnit('imperial')}
          style={[
            styles.unitBtn,
            imperial && { backgroundColor: colors.secondary },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.unitBtnText, { color: imperial ? colors.background : colors.textSecondary }]}>
            {leftLabel}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setUnit('metric')}
          style={[
            styles.unitBtn,
            !imperial && { backgroundColor: colors.secondary },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.unitBtnText, { color: !imperial ? colors.background : colors.textSecondary }]}>
            {rightLabel}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.hero, centered && styles.heroCentered]}>
        <Text style={[styles.heroValue, { color: colors.text }]}>{displayMain}</Text>
        {displayUnit ? (
          <Text style={[styles.heroUnit, { color: colors.textSecondary }]}>{displayUnit}</Text>
        ) : null}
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
  unitToggle: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderRadius: 24,
    padding: 4,
    borderWidth: 1,
    marginBottom: 28,
  },
  unitBtn: {
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 20,
  },
  unitBtnText: {
    fontSize: 15,
    fontWeight: '700',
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
