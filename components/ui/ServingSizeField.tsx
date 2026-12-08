import React from 'react';
import { View, Text, TextInput, StyleSheet, Pressable } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { radius } from '../../styles/tokens';
import { hapticSelection } from '../../utils/haptics';

export type ServingMode = 'grams' | 'serving';

/**
 * A serving "bar": a segmented Grams / Serving toggle with a single input below
 * that adapts to the chosen mode (numeric grams, or a serving name like "cup").
 */
export default function ServingSizeField({
  mode,
  onModeChange,
  gramsValue,
  onGramsChange,
  servingValue,
  onServingChange,
  accent,
}: {
  mode: ServingMode;
  onModeChange: (mode: ServingMode) => void;
  gramsValue: string;
  onGramsChange: (text: string) => void;
  servingValue: string;
  onServingChange: (text: string) => void;
  accent: string;
}) {
  const { colors } = useTheme();

  const options: { key: ServingMode; label: string }[] = [
    { key: 'grams', label: 'Grams' },
    { key: 'serving', label: 'Serving' },
  ];

  return (
    <View style={styles.wrap}>
      <View style={[styles.segment, { backgroundColor: colors.surfaceElevated, borderColor: colors.divider }]}>
        {options.map((opt) => {
          const active = mode === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                if (!active) void hapticSelection();
                onModeChange(opt.key);
              }}
              style={[styles.segmentBtn, active && { backgroundColor: accent }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentText, { color: active ? '#fff' : colors.textSecondary }]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.fieldCard, { backgroundColor: colors.card, borderColor: colors.divider }]}>
        {mode === 'grams' ? (
          <TextInput
            value={gramsValue}
            onChangeText={onGramsChange}
            placeholder="Grams (default 100 g)"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text }]}
            keyboardType="decimal-pad"
          />
        ) : (
          <TextInput
            value={servingValue}
            onChangeText={onServingChange}
            placeholder="Serving name (e.g. cup, piece, plate)"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text }]}
            autoCapitalize="none"
            maxLength={24}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  segment: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 14, fontWeight: '700' },
  fieldCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: { fontSize: 16, fontWeight: '600', padding: 0, minHeight: 28 },
});
