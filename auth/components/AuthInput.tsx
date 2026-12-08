import React, { useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  TextInputProps, Pressable, Animated,
} from 'react-native';
import Icon from '../../components/Icon';
import { colors } from '../../styles/commonStyles';
import { AUTH } from '../authTheme';
import { radius } from '../../styles/tokens';
import { sanitizeByKind, type SanitizeKind } from '../../utils/sanitize';

interface AuthInputProps extends TextInputProps {
  label: string;
  error?: string;
  secureToggle?: boolean;
  secureVisible?: boolean;
  onToggleSecure?: () => void;
  iconName?: string;
  /** Sanitize on each keystroke before calling onChangeText */
  sanitizeAs?: SanitizeKind;
  /** Tighter vertical spacing for dense layouts (e.g. single-frame sign up). */
  dense?: boolean;
  /** Style for the dark entry-flow surface (white text on frosted field). */
  dark?: boolean;
}

export default function AuthInput({
  label,
  error,
  secureToggle = false,
  secureVisible = false,
  onToggleSecure,
  iconName,
  sanitizeAs = 'plain',
  dense = false,
  dark = false,
  onChangeText,
  ...props
}: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Subtle focus animation on the icon
  const iconScale = useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    Animated.spring(iconScale, {
      toValue: focused ? 1.08 : 1,
      useNativeDriver: true,
      friction: 7,
      tension: 100,
    }).start();
  }, [focused, iconScale]);

  const isError = !!error;

  return (
    <View style={[styles.wrapper, dense && styles.wrapperDense]}>
      <View style={[styles.labelRow, dense && styles.labelRowDense]}>
        <Text style={[
          styles.label,
          focused && styles.labelFocused,
          isError && styles.labelError,
          dark && { color: focused ? AUTH.accent : AUTH.textMuted },
        ]}>
          {label}
        </Text>
        {isError ? (
          <View style={styles.errorRow}>
            <Icon name="alert-circle" size={12} color={colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        style={[
          styles.inputWrap,
          dense && styles.inputWrapDense,
          focused && styles.inputWrapFocused,
          isError && styles.inputWrapError,
          dark && { backgroundColor: AUTH.surface, borderColor: AUTH.border },
          dark && focused && { backgroundColor: AUTH.surfaceStrong, borderColor: AUTH.accent, shadowOpacity: 0 },
          dark && isError && { backgroundColor: AUTH.errorSurface, borderColor: AUTH.error },
        ]}
        onPress={() => inputRef.current?.focus()}
      >
        {iconName ? (
          <Animated.View style={[styles.leadIcon, { transform: [{ scale: iconScale }] }]} pointerEvents="none">
            <Icon
              name={iconName as any}
              size={17}
              color={
                dark
                  ? isError ? AUTH.error : focused ? AUTH.accent : AUTH.textFaint
                  : isError ? colors.error : focused ? colors.primary : colors.textMuted
              }
            />
          </Animated.View>
        ) : null}
        <TextInput
          ref={inputRef}
          {...props}
          style={[styles.input, iconName ? styles.inputWithIcon : null, dark && { color: AUTH.text }]}
          placeholderTextColor={dark ? AUTH.textFaint : colors.textMuted}
          accessibilityLabel={label}
          editable={props.editable ?? true}
          onChangeText={
            onChangeText
              ? (text) => onChangeText(sanitizeByKind(text, sanitizeAs, props.maxLength))
              : undefined
          }
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
        />
        {secureToggle ? (
          <TouchableOpacity
            onPress={onToggleSecure}
            accessibilityRole="button"
            accessibilityLabel={secureVisible ? 'Hide password' : 'Show password'}
            style={styles.eyeButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon
              name={secureVisible ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={dark ? (focused ? AUTH.accent : AUTH.textMuted) : (focused ? colors.primary : colors.textMuted)}
            />
          </TouchableOpacity>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  wrapperDense: {
    marginBottom: 9,
  },

  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  labelRowDense: {
    marginBottom: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    letterSpacing: 0.1,
  },
  labelFocused: {
    color: colors.primary,
  },
  labelError: {
    color: colors.error,
  },

  inputWrap: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  inputWrapDense: {
    minHeight: 46,
  },
  inputWrapFocused: {
    backgroundColor: colors.background,
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  inputWrapError: {
    borderColor: colors.error,
    backgroundColor: colors.errorMuted,
  },

  leadIcon: {
    marginRight: 10,
    width: 22,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 0,
    fontWeight: '500',
  },
  inputWithIcon: { flex: 1 },

  eyeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },

  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  errorText: {
    fontSize: 11,
    color: colors.error,
    fontWeight: '600',
  },
});
