import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { spacing } from '../styles/tokens';
import Icon from './Icon';
import { hapticSelection } from '../utils/haptics';

const SIDE_SLOT = 44;

export type FeedbackScreenHeaderProps = {
  title: string;
  onBack: () => void;
  accessibilityLabel?: string;
  rightSlot?: React.ReactNode;
  /** When the parent already applies top safe area (e.g. SafeAreaView), keep false. */
  applyTopSafeArea?: boolean;
};

/** Shared top bar for feedback picker and compose screens (matches Inbox back affordance). */
export default function FeedbackScreenHeader({
  title,
  onBack,
  accessibilityLabel = 'Back',
  rightSlot,
  applyTopSafeArea = false,
}: FeedbackScreenHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.bar, applyTopSafeArea && { paddingTop: insets.top + spacing.sm }]}>
      <TouchableOpacity
        onPress={() => {
          void hapticSelection();
          onBack();
        }}
        style={styles.sideSlot}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      >
        <Icon name="chevron-back" size={24} color={colors.text} />
      </TouchableOpacity>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {rightSlot ? <View style={styles.sideSlot}>{rightSlot}</View> : <View style={styles.sideSlot} />}
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    bar: {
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
      width: SIDE_SLOT,
      height: SIDE_SLOT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.4,
      textAlign: 'center',
      paddingHorizontal: spacing.xs,
    },
  });
}
