import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { hapticSelection } from '../../utils/haptics';
import { useOnboardingFieldCentered } from '../state/OnboardingFieldLayoutContext';

interface MetricImperialToggleProps {
  value: 'metric' | 'imperial';
  onChange: (value: 'metric' | 'imperial') => void;
  label?: string;
}

export default function MetricImperialToggle({ value, onChange, label }: MetricImperialToggleProps) {
  const { colors, commonStyles } = useTheme();
  const fieldCentered = useOnboardingFieldCentered();
  return (
    <View style={[fieldCentered && { alignItems: 'center' as const }, { marginBottom: 14 }]}>
      {label && (
        <Text
          style={[
            commonStyles.label,
            {
              marginBottom: 8,
              width: fieldCentered ? ('100%' as const) : undefined,
              textAlign: fieldCentered ? ('center' as const) : ('left' as const),
            },
          ]}
        >
          {label}
        </Text>
      )}
      <View
        style={{
          flexDirection: 'row',
          width: '100%',
          backgroundColor: colors.backgroundAlt,
          borderRadius: 18,
          padding: 5,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <TouchableOpacity
          onPress={() => {
            void hapticSelection();
            onChange('metric');
          }}
          accessibilityRole="button"
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 14,
            backgroundColor: value === 'metric' ? colors.primary : 'transparent',
            alignItems: 'center',
          }}
        >
          <Text
            style={[
              commonStyles.text,
              {
                fontWeight: '700',
                color: value === 'metric' ? colors.background : colors.textSecondary,
              },
            ]}
          >
            Metric
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            void hapticSelection();
            onChange('imperial');
          }}
          accessibilityRole="button"
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 14,
            backgroundColor: value === 'imperial' ? colors.primary : 'transparent',
            alignItems: 'center',
          }}
        >
          <Text
            style={[
              commonStyles.text,
              {
                fontWeight: '700',
                color: value === 'imperial' ? colors.background : colors.textSecondary,
              },
            ]}
          >
            Imperial
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
