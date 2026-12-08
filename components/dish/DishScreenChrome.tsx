import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { radius, elevation, spacing } from '../../styles/tokens';
import type { ThemeColors } from '../../theme/themes';
import Icon from '../Icon';
import { hapticSelection, hapticLight, hapticMedium } from '../../utils/haptics';

export type DishMealKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export const DISH_MEAL_META: Record<
  DishMealKey,
  { label: string; icon: 'sunny-outline' | 'leaf-outline' | 'moon-outline' | 'cafe-outline'; tint: string; bg: string }
> = {
  breakfast: { label: 'Breakfast', icon: 'sunny-outline', tint: '#C58A00', bg: '#FFF3CC' },
  lunch: { label: 'Lunch', icon: 'leaf-outline', tint: '#3B82C2', bg: '#E6F3FF' },
  dinner: { label: 'Dinner', icon: 'moon-outline', tint: '#1F4DA3', bg: '#E3ECFF' },
  snack: { label: 'Snacks', icon: 'cafe-outline', tint: '#C23B3B', bg: '#FFE0E0' },
};

export const DISH_MEAL_ORDER: DishMealKey[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function createDishScreenChromeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.card,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 48,
      paddingHorizontal: spacing.sm,
      paddingBottom: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.divider,
      backgroundColor: colors.card,
    },
    sideSlot: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.divider,
      alignItems: 'center',
      justifyContent: 'center',
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    topBarCenter: {
      flex: 1,
      paddingHorizontal: spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 0,
    },
    headerTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: -0.4,
      lineHeight: 24,
      textAlign: 'center',
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
    },
    serifTitle: {
      fontSize: 26,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: -0.5,
      lineHeight: 32,
      textAlign: 'center',
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
    },
    serifSubtitle: {
      marginTop: 4,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    serifSectionTitle: {
      fontSize: 20,
      fontWeight: '700',
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
      color: colors.text,
    },
    stripHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    stripHint: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMuted,
    },
    fieldCard: {
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.divider,
      backgroundColor: colors.card,
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    footer: {
      flexShrink: 0,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
      backgroundColor: colors.card,
      paddingTop: spacing.sm2,
      paddingHorizontal: spacing.md,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: 10,
    },
    footerSecondaryBtn: {
      flex: 1,
      minHeight: 52,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.divider,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    footerPrimaryBtn: {
      flex: 1,
      minHeight: 52,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      paddingHorizontal: 16,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 10,
      elevation: 5,
    },
    footerBtnText: {
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
    segmentTrack: {
      flexDirection: 'row',
      backgroundColor: colors.primaryMuted,
      borderRadius: radius.pill,
      padding: 4,
      gap: 4,
    },
    segmentPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: radius.pill,
    },
    segmentPillActive: {
      backgroundColor: colors.card,
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    segmentText: {
      fontSize: 14,
      fontWeight: '600',
    },
    segmentTextActive: {
      fontWeight: '700',
    },
    mealChip: {
      width: 88,
      borderRadius: 12,
      padding: 8,
      alignItems: 'center',
    },
    mealChipAvatar: {
      width: 56,
      height: 56,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    mealChipLabel: {
      fontSize: 11,
      fontWeight: '600',
      textAlign: 'center',
      lineHeight: 14,
    },
    stripScroll: {
      gap: 10,
      paddingRight: 4,
    },
  });
}

export function DishScreenHeader({
  title,
  subtitle,
  onBack,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createDishScreenChromeStyles(colors), [colors]);

  return (
    <View style={styles.topBar}>
      <View style={styles.sideSlot}>
        {onBack ? (
          <TouchableOpacity
            onPress={() => {
              void hapticLight();
              onBack();
            }}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Icon name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.topBarCenter}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.sideSlot}>{rightSlot ?? null}</View>
    </View>
  );
}

export function DishScreenMealStrip({
  selectedMeal,
  onMealChange,
  title = 'Meal',
  style,
}: {
  selectedMeal: DishMealKey;
  onMealChange: (meal: DishMealKey) => void;
  title?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createDishScreenChromeStyles(colors), [colors]);
  const meta = DISH_MEAL_META[selectedMeal];

  return (
    <View style={style}>
      <View style={styles.stripHeader}>
        <Text style={styles.serifSectionTitle}>{title}</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.stripScroll}
        keyboardShouldPersistTaps="handled"
      >
        {DISH_MEAL_ORDER.map((key) => {
          const m = DISH_MEAL_META[key];
          const active = selectedMeal === key;
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.mealChip,
                {
                  backgroundColor: active ? m.bg : colors.surfaceElevated,
                  borderWidth: active ? 2 : 0,
                  borderColor: active ? m.tint : 'transparent',
                },
              ]}
              onPress={() => {
                void hapticSelection();
                onMealChange(key);
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Add to ${m.label}`}
            >
              <View
                style={[
                  styles.mealChipAvatar,
                  { backgroundColor: active ? m.tint : `${m.tint}22` },
                ]}
              >
                <Icon name={m.icon} size={22} color={active ? '#fff' : m.tint} />
              </View>
              <Text
                style={[styles.mealChipLabel, { color: active ? m.tint : colors.text }]}
                numberOfLines={2}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function DishScreenDualFooter({
  cancelLabel = 'Cancel',
  primaryLabel,
  onCancel,
  onPrimary,
  primaryDisabled,
  primaryLoading,
  bottomInset = 0,
}: {
  cancelLabel?: string;
  primaryLabel: string;
  onCancel: () => void;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  /** Extra padding below buttons; use 0 when the parent already applies safe-area bottom inset. */
  bottomInset?: number;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createDishScreenChromeStyles(colors), [colors]);

  return (
    <View style={[styles.footer, { paddingBottom: Math.max(bottomInset, 14) }]}>
      <View style={styles.footerRow}>
        <TouchableOpacity
          style={styles.footerSecondaryBtn}
          onPress={() => {
            void hapticLight();
            onCancel();
          }}
          activeOpacity={0.8}
          disabled={primaryLoading}
        >
          <Text style={[styles.footerBtnText, { color: colors.text }]}>{cancelLabel}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.footerPrimaryBtn, (primaryDisabled || primaryLoading) && { opacity: 0.55 }]}
          onPress={() => {
            void hapticMedium();
            onPrimary();
          }}
          disabled={primaryDisabled || primaryLoading}
          activeOpacity={0.85}
        >
          {primaryLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[styles.footerBtnText, { color: '#fff' }]}>{primaryLabel}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}
