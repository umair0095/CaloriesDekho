import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../styles/commonStyles';
import { hapticLight } from '../../utils/haptics';

interface SecondaryButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
  /** Fire a light haptic on tap (default true). Pass false if the caller already vibrates. */
  haptic?: boolean;
}

export default function SecondaryButton({
  title,
  onPress,
  disabled = false,
  style,
  accessibilityLabel,
  haptic = true,
}: SecondaryButtonProps) {
  return (
    <TouchableOpacity
      onPress={() => {
        if (haptic) void hapticLight();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={[styles.button, disabled && styles.disabled, style]}
      activeOpacity={0.85}
    >
      <Text style={styles.text}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.backgroundAlt,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  disabled: {
    opacity: 0.6,
  },
  text: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
});
