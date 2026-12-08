/**
 * Lightweight, non-blocking toast for success / error / info feedback. Mirrors
 * the `appAlert` singleton pattern: call `showToast(...)` from anywhere and a
 * themed pill slides down from the top, auto-dismissing. Mount `ToastProvider`
 * once near the app root (alongside AppAlertProvider).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import Icon from '../components/Icon';
import { hapticSuccess, hapticError, hapticLight } from '../utils/haptics';

export type ToastType = 'success' | 'error' | 'info';

type ToastPayload = { message: string; type?: ToastType; duration?: number };

let enqueue: ((t: ToastPayload) => void) | null = null;

/** Show a toast from anywhere. Fires a matching haptic. */
export function showToast(message: string, type: ToastType = 'success', duration = 2200): void {
  if (type === 'success') void hapticSuccess();
  else if (type === 'error') void hapticError();
  else void hapticLight();
  enqueue?.({ message, type, duration });
}

export const toastSuccess = (message: string) => showToast(message, 'success');
export const toastError = (message: string) => showToast(message, 'error');

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [anim]);

  const show = useCallback(
    (t: ToastPayload) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToast(t);
      anim.setValue(0);
      Animated.spring(anim, { toValue: 1, friction: 9, tension: 80, useNativeDriver: true }).start();
      hideTimer.current = setTimeout(hide, t.duration ?? 2200);
    },
    [anim, hide]
  );

  useEffect(() => {
    enqueue = show;
    return () => {
      enqueue = null;
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [show]);

  const palette =
    toast?.type === 'error'
      ? { bg: colors.error, icon: 'alert-circle' as const }
      : toast?.type === 'info'
        ? { bg: colors.primary, icon: 'information-circle' as const }
        : { bg: colors.success, icon: 'checkmark-circle' as const };

  return (
    <>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrap,
            {
              top: insets.top + 8,
              opacity: anim,
              transform: [
                { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) },
              ],
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={hide}
            style={[styles.pill, { backgroundColor: colors.card, borderColor: colors.divider }]}
            accessibilityRole="alert"
            accessibilityLabel={toast.message}
          >
            <View style={[styles.iconWrap, { backgroundColor: palette.bg }]}>
              <Icon name={palette.icon} size={16} color="#fff" />
            </View>
            <Text style={[styles.text, { color: colors.text }]} numberOfLines={2}>
              {toast.message}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 9999,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 460,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
});
