import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { paper, paperFont } from './paperTheme';
import { usePaperFonts } from './usePaperFonts';

/**
 * Launch / splash screen from the design handoff — quiet, typographic: the
 * wordmark, tagline, and three rippling accent dots on the warm-cream surface.
 */
function Dot({ delay }: { delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        // pad so the full cycle stays ~1.2s regardless of stagger
        Animated.delay(Math.max(0, 300 - delay)),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });
  return <Animated.View style={[styles.dot, { opacity, transform: [{ scale }] }]} />;
}

export default function LoadingSplash() {
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  return (
    <View style={styles.root}>
      <View style={styles.center}>
        <Text style={[styles.wordmark, { fontFamily: ff(paperFont.serif) }]}>CaloriesDekho</Text>
        <Text style={[styles.tagline, { fontFamily: ff(paperFont.bodySemibold) }]}>PAKISTAN'S ANSWER TO CALORIE TRACKING</Text>
      </View>
      <View style={styles.dots}>
        <Dot delay={0} />
        <Dot delay={150} />
        <Dot delay={300} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', paddingHorizontal: 24 },
  wordmark: { fontSize: 44, lineHeight: 46, letterSpacing: -0.3, color: paper.text, marginBottom: 14 },
  tagline: { fontSize: 12, letterSpacing: 2.2, color: paper.accent, textAlign: 'center' },
  dots: { position: 'absolute', bottom: 64, flexDirection: 'row', gap: 9 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: paper.accent },
});
