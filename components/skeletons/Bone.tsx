import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, View, StyleSheet, type ViewStyle, type DimensionValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { paper, usePaperTheme } from '../paper/paperTheme';

/**
 * Paper-design skeleton primitives. Theme-reactive (Light/Dark/Blue/Pink) via
 * live `paper` token reads + a shared shimmer loop. Replaces the old
 * useTheme()-based Skeleton / skeletonBones.
 */

/** One shimmering placeholder rectangle. */
export function Bone({
  w = '100%',
  h = 14,
  r = 8,
  style,
}: {
  w?: DimensionValue;
  h?: number;
  r?: number;
  style?: ViewStyle;
}) {
  usePaperTheme();
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: paper.chipBg, opacity }, style]} />;
}

/** Full-screen skeleton container matching a tab's page background + padding. */
export function SkeletonScreen({ children, padded = true }: { children: React.ReactNode; padded?: boolean }) {
  const insets = useSafeAreaInsets();
  usePaperTheme();
  return (
    <View style={[styles.screen, { backgroundColor: paper.pageBg, paddingTop: insets.top + 12, paddingHorizontal: padded ? 24 : 0 }]}>
      {children}
    </View>
  );
}

/** A bordered paper card wrapper. */
export function BoneCard({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  usePaperTheme();
  return <View style={[styles.card, { backgroundColor: paper.surface, borderColor: paper.border }, style]}>{children}</View>;
}

/** A list row: circular icon + two stacked lines + trailing chevron dot. */
export function BoneRow() {
  return (
    <View style={styles.row}>
      <Bone w={38} h={38} r={12} />
      <View style={{ flex: 1, gap: 7 }}>
        <Bone w="52%" h={13} r={5} />
        <Bone w="34%" h={11} r={4} />
      </View>
      <Bone w={14} h={14} r={7} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
});
