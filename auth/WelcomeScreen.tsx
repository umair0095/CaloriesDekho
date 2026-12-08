import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Defs,
  RadialGradient as SvgRadialGradient,
  Stop,
  Rect,
  Circle,
} from 'react-native-svg';
import { AUTH } from './authTheme';
import { hapticSelection } from '../utils/haptics';

interface WelcomeScreenProps {
  onGetStarted: () => void;
  onLogin: () => void;
}

/** Deterministic pseudo-random so the streak field is stable between renders. */
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stylish "golden horizon" backdrop, drawn in code: layered aurora blooms in
 * brand green + gold, a warm sunrise glow rising from below the screen with
 * elegant concentric horizon arcs, and a fine constellation of stars over the
 * deep green-black field. No raster assets, no logo.
 */
function AuroraBackground({ width, height }: { width: number; height: number }) {
  const cx = width / 2;
  const horizonY = height * 1.04; // sunrise centre sits just below the screen edge

  const stars = useMemo(() => {
    const rand = mulberry(11);
    const skyH = height * 0.72;
    const out: { x: number; y: number; r: number; o: number; c: string }[] = [];
    for (let i = 0; i < 60; i++) {
      const y = rand() * skyH; // keep stars to the "sky" and fade toward the horizon
      const fade = 1 - y / skyH;
      out.push({
        x: rand() * width,
        y,
        r: 0.6 + rand() * 1.6,
        o: (0.14 + rand() * 0.48) * (0.4 + fade * 0.6),
        c: rand() < 0.82 ? '#FFFFFF' : AUTH.gold,
      });
    }
    return out;
  }, [width, height]);

  const rings = useMemo(() => {
    const out: { r: number; o: number; w: number }[] = [];
    for (let i = 0; i < 5; i++) {
      out.push({ r: height * (0.34 + i * 0.14), o: 0.15 - i * 0.024, w: 1.4 - i * 0.16 });
    }
    return out;
  }, [height]);

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <SvgRadialGradient id="bloomGreen" cx="16%" cy="34%" r="62%">
          <Stop offset="0%" stopColor={AUTH.accent} stopOpacity="0.30" />
          <Stop offset="55%" stopColor={AUTH.accent} stopOpacity="0.06" />
          <Stop offset="100%" stopColor={AUTH.accent} stopOpacity="0" />
        </SvgRadialGradient>
        <SvgRadialGradient id="bloomGold" cx="86%" cy="15%" r="55%">
          <Stop offset="0%" stopColor={AUTH.gold} stopOpacity="0.20" />
          <Stop offset="55%" stopColor={AUTH.gold} stopOpacity="0.05" />
          <Stop offset="100%" stopColor={AUTH.gold} stopOpacity="0" />
        </SvgRadialGradient>
        <SvgRadialGradient id="sunrise" cx="50%" cy="100%" r="62%">
          <Stop offset="0%" stopColor="#FBE7B0" stopOpacity="0.55" />
          <Stop offset="32%" stopColor={AUTH.gold} stopOpacity="0.26" />
          <Stop offset="70%" stopColor={AUTH.gold} stopOpacity="0.06" />
          <Stop offset="100%" stopColor={AUTH.gold} stopOpacity="0" />
        </SvgRadialGradient>
        <SvgRadialGradient id="vignette" cx="50%" cy="42%" r="78%">
          <Stop offset="0%" stopColor="#02100A" stopOpacity="0" />
          <Stop offset="70%" stopColor="#02100A" stopOpacity="0" />
          <Stop offset="100%" stopColor="#02100A" stopOpacity="0.55" />
        </SvgRadialGradient>
      </Defs>

      {/* Aurora blooms */}
      <Rect x="0" y="0" width={width} height={height} fill="url(#bloomGreen)" />
      <Rect x="0" y="0" width={width} height={height} fill="url(#bloomGold)" />

      {/* Concentric horizon arcs rising from below the screen */}
      {rings.map((r, i) => (
        <Circle
          key={`r${i}`}
          cx={cx}
          cy={horizonY}
          r={r.r}
          fill="none"
          stroke={AUTH.gold}
          strokeOpacity={r.o}
          strokeWidth={r.w}
        />
      ))}

      {/* Constellation */}
      {stars.map((s, i) => (
        <Circle key={`s${i}`} cx={s.x} cy={s.y} r={s.r} fill={s.c} fillOpacity={s.o} />
      ))}

      {/* Warm sunrise glow + edge vignette to focus the headline */}
      <Rect x="0" y="0" width={width} height={height} fill="url(#sunrise)" />
      <Rect x="0" y="0" width={width} height={height} fill="url(#vignette)" />
    </Svg>
  );
}

/**
 * Single bold entry screen (Revolut-style): warp-streak field, a large
 * uppercase headline, and pinned Create account / Log in.
 */
export default function WelcomeScreen({ onGetStarted, onLogin }: WelcomeScreenProps) {
  const { width, height } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 520, useNativeDriver: true }),
      Animated.spring(lift, { toValue: 0, friction: 8, tension: 55, useNativeDriver: true }),
    ]).start();
  }, [fade, lift]);

  const press = (fn: () => void) => () => {
    void hapticSelection();
    fn();
  };

  return (
    <LinearGradient colors={AUTH.gradient} style={{ flex: 1 }}>
      <AuroraBackground width={width} height={height} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        {/* Decorative segmented marks, echoing the onboarding progress */}
        <View style={styles.segmentRow}>
          <View style={[styles.segment, styles.segmentFilled]} />
          <View style={styles.segment} />
          <View style={styles.segment} />
        </View>

        {/* Brand row */}
        <Text style={styles.brandText}>Welcome to CaloriesDekho</Text>

        {/* Headline */}
        <Animated.Text
          style={[styles.headline, { opacity: fade, transform: [{ translateY: lift }] }]}
          numberOfLines={3}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {"PAKISTAN'S\nANSWER TO\nCALORIE TRACKING"}
        </Animated.Text>

        <View style={{ flex: 1 }} />

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.primaryBtn} onPress={press(onGetStarted)} activeOpacity={0.9} accessibilityRole="button">
            <Text style={styles.primaryText}>Create account</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={press(onLogin)} activeOpacity={0.85} accessibilityRole="button">
            <Text style={styles.secondaryText}>Log in</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: 24 },
  segmentRow: { flexDirection: 'row', gap: 5, marginTop: 8 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)' },
  segmentFilled: { backgroundColor: AUTH.text },

  brandText: { color: AUTH.text, fontSize: 15, fontWeight: '600', marginTop: 20 },

  headline: {
    color: AUTH.text,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 16,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },

  actions: { gap: 12, paddingBottom: 8 },
  primaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: AUTH.primaryBtn,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: AUTH.primaryBtnText, fontSize: 17, fontWeight: '700' },
  secondaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(20,28,24,0.72)',
    borderWidth: 1,
    borderColor: AUTH.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: AUTH.text, fontSize: 17, fontWeight: '700' },
});
