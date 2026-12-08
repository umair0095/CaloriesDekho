import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/useTheme';
import { radius, elevation } from '../styles/tokens';
import type { ThemeColors } from '../theme/themes';
import { hapticSelection } from '../utils/haptics';

interface NutritionCardsProps {
  calories: { consumed: number; target: number };
  protein: { consumed: number; target: number };
  carbs: { consumed: number; target: number };
  fat: { consumed: number; target: number };
  showRemaining?: boolean;
  onToggle?: () => void;
  /** Dish card: show values for the selected portion only (no goals, bars, or toggle). */
  portionMode?: boolean;
  /** Override outer horizontal padding (default 16). */
  contentPaddingHorizontal?: number;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrapper: {
      paddingHorizontal: 16,
      marginBottom: 12,
    },
    caloriesCard: {
      borderRadius: radius.xl,
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 18,
      marginBottom: 10,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.divider,
      ...elevation.soft,
      shadowColor: colors.shadow,
      overflow: 'hidden',
    },
    caloriesTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 14,
    },
    caloriesLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      marginBottom: 6,
    },
    caloriesValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: 4,
    },
    caloriesValue: {
      fontSize: 28,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.8,
    },
    caloriesUnit: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
    },
    caloriesTarget: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.textMuted,
    },
    caloriesRight: {
      alignItems: 'flex-end',
      paddingTop: 20,
    },
    caloriesLeftLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    barTrack: {
      height: 10,
      borderRadius: radius.pill,
      overflow: 'hidden',
      backgroundColor: colors.surface,
    },
    barFillWrap: {
      height: '100%',
      borderRadius: radius.pill,
      overflow: 'hidden',
    },
    macrosCard: {
      borderRadius: radius.xl,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.divider,
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    macrosCardHeader: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginBottom: 4,
    },
    macroColumns: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
    },
    macroCol: {
      flex: 1,
      alignItems: 'center',
      minWidth: 0,
    },
    macroLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 6,
    },
    macroValue: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 8,
    },
    macroTarget: {
      color: colors.textMuted,
      fontWeight: '500',
    },
    macroBarTrack: {
      height: 6,
      width: '100%',
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    macroBarFill: {
      height: '100%',
      borderRadius: radius.pill,
    },
    portionMacroValue: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    portionMacroUnit: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMuted,
    },
  });
}

type MacroKey = 'carbs' | 'fat' | 'protein';

function MacroColumn({
  label,
  consumed,
  target,
  tint,
  showRemaining,
  styles,
}: {
  label: string;
  consumed: number;
  target: number;
  tint: string;
  showRemaining: boolean;
  styles: ReturnType<typeof createStyles>;
}) {
  const display = showRemaining ? Math.max(0, target - consumed) : consumed;
  const pct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0;
  const anim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 500, useNativeDriver: false }).start();
  }, [pct, anim]);

  const width = anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.macroCol}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>
        {Math.round(display)} g{' '}
        <Text style={styles.macroTarget}>/ {Math.round(target)}</Text>
      </Text>
      <View style={styles.macroBarTrack}>
        <Animated.View style={[styles.macroBarFill, { width, backgroundColor: tint }]} />
      </View>
    </View>
  );
}

export default function NutritionCards({
  calories,
  protein,
  carbs,
  fat,
  showRemaining = false,
  onToggle,
  portionMode = false,
  contentPaddingHorizontal = 16,
}: NutritionCardsProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const caloriesAnim = React.useRef(new Animated.Value(0)).current;

  const calProgress =
    calories.target > 0 ? Math.min(100, (calories.consumed / calories.target) * 100) : 0;
  const calOver = calories.target > 0 && calories.consumed > calories.target;
  const calLeft = Math.max(0, calories.target - calories.consumed);
  const calDisplay = showRemaining ? calLeft : Math.round(calories.consumed);

  React.useEffect(() => {
    if (portionMode) return;
    Animated.timing(caloriesAnim, { toValue: calProgress, duration: 500, useNativeDriver: false }).start();
  }, [calProgress, caloriesAnim, portionMode]);

  const calWidth = caloriesAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  const macroDefs: { key: MacroKey; label: string; consumed: number; target: number; tint: string }[] = [
    { key: 'carbs', label: 'Carbs', consumed: carbs.consumed, target: carbs.target, tint: colors.macroCarbs },
    { key: 'fat', label: 'Fat', consumed: fat.consumed, target: fat.target, tint: colors.macroFat },
    { key: 'protein', label: 'Protein', consumed: protein.consumed, target: protein.target, tint: colors.macroProtein },
  ];

  const wrapperStyle = [styles.wrapper, { paddingHorizontal: contentPaddingHorizontal }];

  if (portionMode) {
    const visibleMacros = macroDefs.filter((m) => m.consumed > 0);
    const showCalories = calories.consumed > 0;

    if (!showCalories && visibleMacros.length === 0) {
      return null;
    }

    return (
      <View style={wrapperStyle}>
        {showCalories ? (
          <View style={styles.caloriesCard}>
            <View style={styles.caloriesTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.caloriesLabel}>Calories</Text>
                <View style={styles.caloriesValueRow}>
                  <Text style={styles.caloriesValue}>{Math.round(calories.consumed).toLocaleString()}</Text>
                  <Text style={styles.caloriesUnit}>kcal</Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}
        {visibleMacros.length > 0 ? (
          <View style={styles.macrosCard}>
            <View style={styles.macroColumns}>
              {visibleMacros.map((m) => (
                <View key={m.key} style={styles.macroCol}>
                  <Text style={[styles.macroLabel, { color: m.tint }]}>{m.label}</Text>
                  <Text style={styles.portionMacroValue}>
                    {Math.round(m.consumed * 10) / 10}
                    <Text style={styles.portionMacroUnit}> g</Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={wrapperStyle}>
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => {
          void hapticSelection();
          onToggle?.();
        }}
        style={styles.caloriesCard}
        disabled={!onToggle}
      >
        <View style={styles.caloriesTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.caloriesLabel}>
              {showRemaining ? 'Remaining' : 'Calories'}
            </Text>
            <View style={styles.caloriesValueRow}>
              <Text style={[styles.caloriesValue, calOver && !showRemaining && { color: colors.warning }]}>
                {calDisplay.toLocaleString()}
              </Text>
              <Text style={styles.caloriesUnit}>cal</Text>
              {!showRemaining && calories.target > 0 ? (
                <Text style={styles.caloriesTarget}> / {calories.target.toLocaleString()}</Text>
              ) : null}
            </View>
          </View>
          {!showRemaining && calories.target > 0 ? (
            <View style={styles.caloriesRight}>
              <Text style={styles.caloriesLeftLabel}>
                {calOver ? `${Math.round(calories.consumed - calories.target)} over` : `${Math.round(calLeft)} left`}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFillWrap, { width: calWidth }]}>
            <LinearGradient
              colors={
                calOver
                  ? [colors.warning, colors.warning]
                  : [colors.primaryLight, colors.primary]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => {
          void hapticSelection();
          onToggle?.();
        }}
        style={styles.macrosCard}
        disabled={!onToggle}
      >
        {onToggle ? (
          <View style={styles.macrosCardHeader}>
            <Ionicons name="swap-horizontal" size={18} color={colors.textMuted} />
          </View>
        ) : null}
        <View style={styles.macroColumns}>
          {macroDefs.map((m) => (
            <MacroColumn
              key={m.key}
              label={m.label}
              consumed={m.consumed}
              target={m.target}
              tint={m.tint}
              showRemaining={showRemaining}
              styles={styles}
            />
          ))}
        </View>
      </TouchableOpacity>
    </View>
  );
}
