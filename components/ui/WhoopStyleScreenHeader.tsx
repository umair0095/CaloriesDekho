import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import Icon from '../Icon';
import { hapticSelection } from '../../utils/haptics';

export type WhoopStyleScreenHeaderProps = {
  /** Shown centered in all caps (e.g. "Today", "Trending"). */
  centerTitle: string;
  onPressPrev?: () => void;
  onPressNext?: () => void;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Three-column header: left affordance, centered title with chevrons, right status/actions.
 * Matches WHOOP-style day navigation chrome while using app theme colors.
 */
export default function WhoopStyleScreenHeader({
  centerTitle,
  onPressPrev,
  onPressNext,
  leftSlot,
  rightSlot,
  style,
}: WhoopStyleScreenHeaderProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.bar, style]}>
      <View style={styles.sideLeft}>{leftSlot ?? <View style={styles.sidePlaceholder} />}</View>

      <View style={styles.center}>
        {onPressPrev ? (
          <TouchableOpacity
            onPress={() => {
              void hapticSelection();
              onPressPrev();
            }}
            style={styles.chevronBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 8 }}
            accessibilityLabel="Previous"
          >
            <Icon name="chevron-back" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        ) : (
          <View style={styles.chevronSpacer} />
        )}
        <Text style={styles.centerTitle} numberOfLines={1}>
          {centerTitle.toUpperCase()}
        </Text>
        {onPressNext ? (
          <TouchableOpacity
            onPress={() => {
              void hapticSelection();
              onPressNext();
            }}
            style={styles.chevronBtn}
            hitSlop={{ top: 12, bottom: 12, left: 8, right: 12 }}
            accessibilityLabel="Next"
          >
            <Icon name="chevron-forward" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        ) : (
          <View style={styles.chevronSpacer} />
        )}
      </View>

      <View style={styles.sideRight}>{rightSlot ?? <View style={styles.sidePlaceholder} />}</View>
    </View>
  );
}

export function WhoopStyleProfileAvatar({
  name,
  onPress,
  size = 36,
}: {
  name?: string | null;
  onPress?: () => void;
  size?: number;
}) {
  const { colors } = useTheme();
  const initials = name
    ? name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';

  const inner = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.surfaceElevated,
        borderWidth: 1.5,
        borderColor: colors.divider,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {initials ? (
        <Text style={{ fontSize: size * 0.34, fontWeight: '700', color: colors.textSecondary }}>
          {initials}
        </Text>
      ) : (
        <Icon name="person-outline" size={size * 0.48} color={colors.textMuted} />
      )}
    </View>
  );

  if (!onPress) return inner;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityLabel="Profile">
      {inner}
    </TouchableOpacity>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 44,
      marginBottom: 12,
    },
    sideLeft: {
      width: 52,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    sideRight: {
      width: 72,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    sidePlaceholder: {
      width: 36,
      height: 36,
    },
    center: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minWidth: 0,
    },
    chevronBtn: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chevronSpacer: {
      width: 28,
      height: 28,
    },
    centerTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: 1.2,
      textAlign: 'center',
      minWidth: 88,
      maxWidth: 160,
    },
  });
}
