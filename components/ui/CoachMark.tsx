import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../../theme/useTheme';
import type { ThemeColors } from '../../theme/themes';
import { hapticSelection } from '../../utils/haptics';

type ArrowSide = 'top' | 'bottom';

interface CoachMarkProps {
  /** Stable id — the mark is shown once per id, then remembered as seen. */
  id: string;
  /** Tooltip copy, e.g. "Hold an item to move it to another meal." */
  text: string;
  /** Which edge the little pointer sits on (points toward the target). Default 'top'. */
  arrow?: ArrowSide;
  /** Horizontal position of the pointer as a percentage of the bubble width. Default 12. */
  arrowOffsetPct?: number;
  /** Render only when true (e.g. after data loads / feature is reachable). Default true. */
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SEEN_PREFIX = 'coachmark_seen_';

/**
 * A dismissible Spotify-style tooltip bubble shown once per `id`. Tapping it (or
 * calling it "seen") persists so it never nags again. Position it near the thing
 * it describes with the `style` prop and point the arrow with `arrow`.
 */
export default function CoachMark({
  id,
  text,
  arrow = 'top',
  arrowOffsetPct = 12,
  active = true,
  style,
}: CoachMarkProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [visible, setVisible] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    if (!active) return;
    (async () => {
      try {
        const seen = await AsyncStorage.getItem(`${SEEN_PREFIX}${id}`);
        if (!cancelled && !seen) setVisible(true);
      } catch {
        if (!cancelled) setVisible(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, active]);

  useEffect(() => {
    if (visible) {
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 7, tension: 90 }).start();
    }
  }, [visible, anim]);

  const dismiss = () => {
    void hapticSelection();
    Animated.timing(anim, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => setVisible(false));
    AsyncStorage.setItem(`${SEEN_PREFIX}${id}`, '1').catch(() => {});
  };

  if (!visible) return null;

  const left: DimensionValue = `${Math.max(4, Math.min(92, arrowOffsetPct))}%`;

  return (
    <Animated.View
      style={[
        styles.wrap,
        style,
        { opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] },
      ]}
      pointerEvents="box-none"
    >
      {arrow === 'top' ? <View style={[styles.arrowUp, { left }]} /> : null}
      <Pressable style={styles.bubble} onPress={dismiss} accessibilityRole="button" accessibilityLabel={`${text}. Tap to dismiss.`}>
        <Text style={styles.text}>{text}</Text>
      </Pressable>
      {arrow === 'bottom' ? <View style={[styles.arrowDown, { left }]} /> : null}
    </Animated.View>
  );
}

/** Clear a remembered coach mark so it shows again (useful for testing). */
export async function resetCoachMark(id: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${SEEN_PREFIX}${id}`);
  } catch {
    /* noop */
  }
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      alignSelf: 'flex-start',
      maxWidth: 320,
      zIndex: 50,
    },
    bubble: {
      backgroundColor: colors.text,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.2,
      shadowRadius: 14,
      elevation: 8,
    },
    text: {
      color: colors.background,
      fontSize: 14,
      fontWeight: '600',
      lineHeight: 19,
    },
    arrowUp: {
      width: 0,
      height: 0,
      marginLeft: -7,
      borderLeftWidth: 8,
      borderRightWidth: 8,
      borderBottomWidth: 9,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
      borderBottomColor: colors.text,
    },
    arrowDown: {
      width: 0,
      height: 0,
      marginLeft: -7,
      borderLeftWidth: 8,
      borderRightWidth: 8,
      borderTopWidth: 9,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
      borderTopColor: colors.text,
    },
  });
}
