import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../styles/commonStyles';
import { hapticLight } from '../../utils/haptics';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
  /** Fire a light haptic on tap (default true). Pass false if the caller already vibrates. */
  haptic?: boolean;
}

export default function PrimaryButton({
  title,
  onPress,
  disabled = false,
  style,
  accessibilityLabel,
  haptic = true,
}: PrimaryButtonProps) {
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
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
  },
  disabled: {
    opacity: 0.6,
  },
  text: {
    color: colors.backgroundAlt,
    fontSize: 16,
    fontWeight: '700',
  },
});
