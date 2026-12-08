import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable } from 'react-native';
import Icon from '../Icon';
import { useTheme } from '../../theme/useTheme';
import { radius } from '../../styles/tokens';
import { hapticSelection } from '../../utils/haptics';

export type MacroKey = 'calories' | 'protein' | 'carbs' | 'fat';
export type MacroValues = Record<MacroKey, number>;

interface MacroCardConfig {
  key: MacroKey;
  label: string;
  unit: string;
  icon: string;
  tint: string;
  bg: string;
}

/**
 * Coloured, tappable macro cards (calories on top, protein / carbs / fat side by
 * side) that the user types into directly — mirroring the health-profile tiles.
 */
export default function MacroInputGrid({
  values,
  max,
  onChange,
}: {
  values: MacroValues;
  max: MacroValues;
  onChange: (key: MacroKey, value: number) => void;
}) {
  const { colors } = useTheme();

  const config = useMemo<MacroCardConfig[]>(
    () => [
      { key: 'calories', label: 'Calories', unit: 'kcal', icon: 'flame-outline', tint: colors.error, bg: colors.errorMuted },
      { key: 'protein', label: 'Protein', unit: 'g', icon: 'barbell-outline', tint: colors.macroProtein, bg: colors.macroProteinBg },
      { key: 'carbs', label: 'Carbs', unit: 'g', icon: 'leaf-outline', tint: colors.macroCarbs, bg: colors.macroCarbsBg },
      { key: 'fat', label: 'Fat', unit: 'g', icon: 'water-outline', tint: colors.macroFat, bg: colors.macroFatBg },
    ],
    [colors],
  );

  const calories = config[0];
  const macros = config.slice(1);

  return (
    <View style={styles.wrap}>
      <MacroCard
        config={calories}
        value={values.calories}
        max={max.calories}
        onChange={(v) => onChange('calories', v)}
        fullWidth
      />
      <View style={styles.row}>
        {macros.map((c) => (
          <MacroCard
            key={c.key}
            config={c}
            value={values[c.key]}
            max={max[c.key]}
            onChange={(v) => onChange(c.key, v)}
          />
        ))}
      </View>
    </View>
  );
}

function MacroCard({
  config,
  value,
  max,
  onChange,
  fullWidth = false,
}: {
  config: MacroCardConfig;
  value: number;
  max: number;
  onChange: (value: number) => void;
  fullWidth?: boolean;
}) {
  const { colors } = useTheme();
  const inputRef = useRef<TextInput>(null);
  const focusedRef = useRef(false);
  const [text, setText] = useState(value > 0 ? String(Math.round(value)) : '');
  const [focused, setFocused] = useState(false);

  // Keep the field in sync when the value changes from outside (e.g. a reset),
  // but never fight the user while they're typing.
  useEffect(() => {
    if (!focusedRef.current) setText(value > 0 ? String(Math.round(value)) : '');
  }, [value]);

  const commit = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '').slice(0, 5);
    setText(digits);
    const n = digits.length > 0 ? Math.min(max, parseInt(digits, 10)) : 0;
    onChange(Number.isFinite(n) ? n : 0);
  };

  return (
    <Pressable
      onPress={() => {
        void hapticSelection();
        inputRef.current?.focus();
      }}
      style={[
        styles.card,
        fullWidth ? styles.cardFull : styles.cardThird,
        { backgroundColor: config.bg, borderColor: focused ? config.tint : 'transparent' },
      ]}
      accessibilityLabel={`${config.label}, tap to edit`}
    >
      <View style={styles.cardHeader}>
        <Icon name={config.icon as 'flame-outline'} size={14} color={config.tint} />
        <Text style={[styles.cardLabel, { color: config.tint }]}>{config.label}</Text>
      </View>
      <View style={styles.valueRow}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={commit}
          onFocus={() => {
            focusedRef.current = true;
            setFocused(true);
          }}
          onBlur={() => {
            focusedRef.current = false;
            setFocused(false);
            setText(value > 0 ? String(Math.round(value)) : '');
          }}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={config.tint + '66'}
          selectionColor={config.tint}
          style={[styles.valueInput, { color: config.tint }]}
        />
        <Text style={[styles.unit, { color: config.tint }]}>{config.unit}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  cardFull: { width: '100%' },
  cardThird: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
  cardLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  valueInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    padding: 0,
    margin: 0,
    minWidth: 0,
  },
  unit: { fontSize: 13, fontWeight: '700' },
});
