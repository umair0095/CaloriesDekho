/**
 * Themed alerts that look the same in Expo Go, standalone builds, and web
 * (avoids browser `window.alert` / inconsistent RN-web defaults).
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { radius } from '../styles/tokens';

export type AppAlertButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

type QueueItem = {
  id: number;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
};

let enqueue: ((item: Omit<QueueItem, 'id'>) => void) | null = null;

/**
 * Drop-in replacement for `Alert.alert` with the same argument shape.
 */
export function appAlert(title: string, message?: string, buttons?: AppAlertButton[]): void {
  const normalized =
    buttons && buttons.length > 0 ? buttons : [{ text: 'OK' as const, style: 'default' as const }];

  if (enqueue) {
    enqueue({ title, message, buttons: normalized });
    return;
  }

  // Provider not mounted yet (e.g. early init)
  Alert.alert(title, message, normalized);
}

export function AppAlertProvider({ children }: { children: React.ReactNode }) {
  const { colors, commonStyles } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const maxCardW = Math.min(360, windowWidth - 48);

  const push = useCallback((item: Omit<QueueItem, 'id'>) => {
    setQueue((q) => [...q, { ...item, id: Date.now() + Math.random() }]);
  }, []);

  useEffect(() => {
    enqueue = (item) => push(item);
    return () => {
      enqueue = null;
    };
  }, [push]);

  const current = queue[0];

  const pop = useCallback(() => {
    setQueue((q) => q.slice(1));
  }, []);

  const runButton = useCallback(
    (btn: AppAlertButton) => {
      try {
        btn.onPress?.();
      } finally {
        pop();
      }
    },
    [pop]
  );

  /** Match native alerts: outside tap only dismisses when a Cancel button exists. */
  const onBackdrop = useCallback(() => {
    if (!current) return;
    const cancel = current.buttons.find((b) => b.style === 'cancel');
    if (cancel) runButton(cancel);
  }, [current, runButton]);

  return (
    <>
      {children}
      <Modal
        visible={!!current}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!current) return;
          const cancel = current.buttons.find((b) => b.style === 'cancel');
          if (cancel) runButton(cancel);
          else {
            const last = current.buttons[current.buttons.length - 1];
            if (last) runButton(last);
          }
        }}
      >
        <Pressable
          style={[styles.scrim, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}
          onPress={onBackdrop}
        >
          <Pressable
            style={[styles.card, { backgroundColor: colors.card, maxWidth: maxCardW, borderColor: colors.divider }]}
            onPress={(e) => e.stopPropagation()}
          >
            {current ? (
              <>
                <Text style={[commonStyles.text, styles.title, { color: colors.text }]}>{current.title}</Text>
                {current.message ? (
                  <Text
                    style={[
                      commonStyles.text,
                      styles.body,
                      { color: colors.textSecondary, marginTop: 8 },
                    ]}
                  >
                    {current.message}
                  </Text>
                ) : null}
                <View style={{ marginTop: 20, gap: 10 }}>
                  {current.buttons.map((btn, i) => {
                    const isDest = btn.style === 'destructive';
                    const isCancel = btn.style === 'cancel';
                    return (
                      <TouchableOpacity
                        key={`${btn.text}-${i}`}
                        activeOpacity={0.85}
                        onPress={() => runButton(btn)}
                        style={[
                          styles.btn,
                          isDest && { backgroundColor: colors.error },
                          isCancel && {
                            backgroundColor: colors.surfaceElevated,
                            borderWidth: 1,
                            borderColor: colors.divider,
                          },
                          !isDest &&
                            !isCancel && {
                              backgroundColor: colors.primary,
                            },
                        ]}
                      >
                        <Text
                          style={[
                            styles.btnText,
                            {
                              color: isDest || (!isCancel && !isDest) ? '#FFFFFF' : colors.text,
                            },
                            isCancel && { color: colors.text },
                          ]}
                        >
                          {btn.text}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  btn: {
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
