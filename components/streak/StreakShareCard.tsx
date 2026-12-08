import React, { forwardRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, RadialGradient as SvgRadialGradient, Stop, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import type { StreakSnapshot } from '../../services/streakService';
import { formatStreakCardDate, getStreakSocialProof } from '../../services/streakService';

/** Fixed 4:5 share card dimensions (Instagram-friendly). */
export const STREAK_SHARE_CARD_WIDTH = 1080;
export const STREAK_SHARE_CARD_HEIGHT = 1350;

const P = {
  bg1: '#071A10',
  bg2: '#0D3B26',
  bg3: '#091508',
  amber: '#F0A830',
  amberSoft: '#E8A830',
  amberDim: 'rgba(240, 168, 48, 0.16)',
  white: '#FFFFFF',
  whiteDim: 'rgba(255,255,255,0.72)',
  whiteMuted: 'rgba(255,255,255,0.40)',
  glassEdge: 'rgba(255,255,255,0.10)',
  glassFill: 'rgba(255,255,255,0.06)',
};

export type StreakShareCardProps = {
  snapshot: StreakSnapshot;
  scale?: number;
};

const StreakShareCard = forwardRef<View, StreakShareCardProps>(function StreakShareCard(
  { snapshot, scale = 1 },
  ref
) {
  const socialProof = getStreakSocialProof(snapshot);
  const W = STREAK_SHARE_CARD_WIDTH * scale;
  const H = STREAK_SHARE_CARD_HEIGHT * scale;
  const cx = W / 2;
  const centerY = H * 0.5;
  const s = (n: number) => n * scale;

  const today = formatStreakCardDate(snapshot.today);
  const streakNum = snapshot.currentStreak;

  return (
    <View ref={ref} collapsable={false} style={[styles.outer, { width: W, height: H }]}>
      {/* Layered gradient background */}
      <LinearGradient
        colors={[P.bg2, '#0C2A1A', P.bg1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Top-right warm accent */}
      <LinearGradient
        colors={['rgba(240,168,48,0.08)', 'transparent']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.3, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />

      {/* SVG decorative layer */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <SvgRadialGradient id="amberHalo" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={P.amber} stopOpacity="0.20" />
            <Stop offset="55%" stopColor={P.amber} stopOpacity="0.06" />
            <Stop offset="100%" stopColor={P.amber} stopOpacity="0" />
          </SvgRadialGradient>
        </Defs>

        {/* Soft amber glow centred on streak block */}
        <Circle cx={cx} cy={centerY} r={s(380)} fill="url(#amberHalo)" />

        {/* Large faint ring top-right */}
        <Circle
          cx={W + s(30)}
          cy={s(-30)}
          r={s(310)}
          stroke="rgba(255,255,255,0.05)"
          strokeWidth={s(1.5)}
          fill="none"
        />
        {/* Large faint ring bottom-left */}
        <Circle
          cx={s(-40)}
          cy={H + s(40)}
          r={s(360)}
          stroke="rgba(255,255,255,0.04)"
          strokeWidth={s(1)}
          fill="none"
        />

        {/* Sparkle dots — asymmetrically placed */}
        {([
          [s(148), s(220), s(3.5)],
          [s(960), s(176), s(2.5)],
          [s(64), s(820), s(2.5)],
          [s(1018), s(700), s(3)],
          [s(210), s(1220), s(2)],
          [s(880), s(1180), s(2.5)],
          [s(540), s(88), s(2)],
          [s(740), s(380), s(1.5)],
          [s(300), s(460), s(1.5)],
        ] as [number, number, number][]).map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill="rgba(255,255,255,0.28)" />
        ))}

        {/* Bottom stats horizontal rule */}
        <Line
          x1={s(80)}
          y1={H * 0.84}
          x2={W - s(80)}
          y2={H * 0.84}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={s(1)}
        />
      </Svg>

      {/* ── Content ── */}
      <View style={[styles.content, { paddingHorizontal: s(72), paddingTop: s(64), paddingBottom: s(80) }]}>
        {/* Header row — top left brand, top right date (unchanged) */}
        <View style={styles.headerRow}>
          <View style={[styles.brandDot, { width: s(9), height: s(9), borderRadius: s(4.5), marginRight: s(16) }]} />
          <Text style={[styles.brandName, { fontSize: s(31), letterSpacing: s(0.8) }]}>
            CaloriesDekho
          </Text>
          <View style={{ flex: 1 }} />
          <Text style={[styles.dateText, { fontSize: s(27) }]}>{today}</Text>
        </View>

        {/* Center stage — personal streak + daily logging comparison */}
        <View style={styles.centerStage}>
          <View style={[styles.flameSect, { marginBottom: s(28) }]}>
            <View style={[styles.glowRingOuter, { width: s(208), height: s(208), borderRadius: s(104) }]}>
              <View style={[styles.glowRingInner, { width: s(148), height: s(148), borderRadius: s(74) }]}>
                <Ionicons name="flame" size={s(80)} color={P.amberSoft} />
              </View>
            </View>
          </View>

          <Text
            style={[
              styles.heroNumber,
              {
                fontSize: s(streakNum > 99 ? 176 : streakNum > 9 ? 208 : 240),
                lineHeight: s(streakNum > 99 ? 188 : streakNum > 9 ? 220 : 252),
              },
            ]}
          >
            {streakNum > 0 ? streakNum : '0'}
          </Text>
          <Text
            style={[
              styles.streakLabel,
              { fontSize: s(36), letterSpacing: s(10), marginTop: s(4), marginBottom: s(32) },
            ]}
          >
            DAY STREAK
          </Text>

          <Text style={[styles.comparisonLine, { fontSize: s(34), lineHeight: s(48), paddingHorizontal: s(24) }]}>
            {socialProof}
          </Text>
        </View>

        {/* Bottom — personal best (right-aligned, same as before) */}
        <View style={[styles.statsRow, { marginTop: s(12) }]}>
          <View style={{ flex: 1 }} />
          <StatCol
            value={snapshot.longestStreak > 0 ? String(snapshot.longestStreak) : '—'}
            unit="day streak"
            label="PERSONAL BEST"
            scale={scale}
          />
        </View>
      </View>
    </View>
  );
});

function StatCol({
  value,
  unit,
  label,
  scale,
}: {
  value: string;
  unit: string;
  label: string;
  scale: number;
}) {
  const s = (n: number) => n * scale;
  return (
    <View style={styles.statCol}>
      <Text style={[styles.statValue, { fontSize: s(72) }]}>{value}</Text>
      <Text style={[styles.statUnit, { fontSize: s(28) }]}>{unit}</Text>
      <Text style={[styles.statLabel, { fontSize: s(23), letterSpacing: s(3.5), marginTop: s(6) }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    overflow: 'hidden',
    backgroundColor: P.bg1,
  },
  content: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  brandDot: {
    backgroundColor: P.amber,
  },
  brandName: {
    color: P.whiteDim,
    fontWeight: '600',
  },
  dateText: {
    color: P.whiteMuted,
    fontWeight: '400',
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameSect: {
    alignItems: 'center',
  },
  glowRingOuter: {
    backgroundColor: 'rgba(240,168,48,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRingInner: {
    backgroundColor: 'rgba(240,168,48,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroNumber: {
    color: P.white,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -4,
  },
  streakLabel: {
    color: P.whiteMuted,
    fontWeight: '700',
    textAlign: 'center',
  },
  comparisonLine: {
    color: P.amberSoft,
    fontWeight: '500',
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    alignItems: 'center',
  },
  statCol: {
    alignItems: 'center',
  },
  statValue: {
    color: P.white,
    fontWeight: '800',
    textAlign: 'center',
  },
  statUnit: {
    color: P.amber,
    fontWeight: '600',
    textAlign: 'center',
  },
  statLabel: {
    color: P.whiteMuted,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default StreakShareCard;
