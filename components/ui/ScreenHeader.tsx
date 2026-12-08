import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import type { ThemeColors } from '../../theme/themes';
import Icon from '../Icon';
import { hapticSelection } from '../../utils/haptics';

interface ScreenHeaderProps {
  /** Centered screen title. */
  title: string;
  /** Back affordance on the left; omit to hide the chevron. */
  onBack?: () => void;
  /** Optional right-aligned action(s). */
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared sub-screen header: a consistent back chevron, a centered title, and an
 * optional right slot — used across editors and secondary screens so they all
 * share the same chrome instead of each rolling its own.
 */
export default function ScreenHeader({ title, onBack, rightSlot, style }: ScreenHeaderProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.bar, style]}>
      {onBack ? (
        <TouchableOpacity
          onPress={() => {
            void hapticSelection();
            onBack();
          }}
          style={styles.side}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          activeOpacity={0.7}
        >
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.side} />
      )}

      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={[styles.side, styles.sideRight]}>{rightSlot}</View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      minHeight: 52,
    },
    side: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sideRight: {
      alignItems: 'flex-end',
    },
    title: {
      flex: 1,
      textAlign: 'center',
      fontSize: 17,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: colors.text,
    },
  });
}
