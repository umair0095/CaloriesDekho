import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { parseLocalCalendarDate } from '../../utils/calendarDate';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

export type WeighIn = { date: string; weight: number };

/** Door swings in from the right edge — matches the design's rotateY(-110deg) → 0. */
const CLOSED_DEG = -110;
const DURATION = 900;

export default function WeightGoalDoor({
  visible,
  startW,
  curW,
  targetW,
  progress,
  daysToGoal,
  history,
  onClose,
}: {
  visible: boolean;
  startW: number | null;
  curW: number | null;
  targetW: number | null;
  /** 0–1 fraction of the way from start → goal. */
  progress: number | null;
  daysToGoal: number | null;
  /** Ascending weigh-ins. */
  history: WeighIn[];
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  // Keep the door mounted through the closing swing.
  const [mounted, setMounted] = useState(visible);
  const swing = useRef(new Animated.Value(CLOSED_DEG)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      swing.setValue(CLOSED_DEG);
      Animated.timing(swing, {
        toValue: 0,
        duration: DURATION,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(swing, {
        toValue: CLOSED_DEG,
        duration: DURATION,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted) return null;

  const rotateY = swing.interpolate({ inputRange: [CLOSED_DEG, 0], outputRange: [`${CLOSED_DEG}deg`, '0deg'] });

  // Newest first, with the delta against the previous (older) weigh-in.
  const rows = history
    .map((h, i) => ({ ...h, delta: i > 0 ? Math.round((h.weight - history[i - 1].weight) * 10) / 10 : null }))
    .slice()
    .reverse();

  const kg = (n: number | null) => (n != null ? `${n.toFixed(1)} kg` : '—');

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[s.door, { transform: [{ perspective: 1800 }, { rotateY }] }]}>
        <View style={[s.panel, { paddingTop: insets.top + 6 }]}>
          <View style={s.header}>
            <TouchableOpacity onPress={onClose} style={s.back} accessibilityLabel="Back">
              <Icon name="chevron-back" size={16} color={paper.text2} />
            </TouchableOpacity>
            <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Weight goal</Text>
            <View style={{ width: 34 }} />
          </View>

          <SmoothScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: 24 + insets.bottom }}
            showsVerticalScrollIndicator={false}
          >
            {/* Days to goal */}
            <View style={s.hero}>
              <View style={s.heroIcon}>
                <Icon name="hourglass-outline" size={20} color={paper.accent} />
              </View>
              <Text style={[s.heroLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>DAYS TO GOAL</Text>
              <Text style={[s.heroValue, { fontFamily: ff(paperFont.serifBold) }]}>{daysToGoal != null ? daysToGoal : '—'}</Text>
              <Text style={[s.heroSub, { fontFamily: ff(paperFont.body) }]}>
                {progress != null ? `at current pace · ${Math.round(progress * 100)}% of the way there` : 'set a goal weight to see your pace'}
              </Text>
            </View>

            {/* Start / Current / Goal */}
            <View style={s.statRow}>
              <View style={{ gap: 3 }}>
                <Text style={[s.statLabel, { fontFamily: ff(paperFont.body) }]}>START</Text>
                <Text style={[s.statValue, { fontFamily: ff(paperFont.serifBold) }]}>{kg(startW)}</Text>
              </View>
              <View style={{ gap: 3, alignItems: 'center' }}>
                <Text style={[s.statLabel, { fontFamily: ff(paperFont.body) }]}>CURRENT</Text>
                <Text style={[s.statValue, { fontFamily: ff(paperFont.serifBold), color: paper.accent }]}>{kg(curW)}</Text>
              </View>
              <View style={{ gap: 3, alignItems: 'flex-end' }}>
                <Text style={[s.statLabel, { fontFamily: ff(paperFont.body) }]}>GOAL</Text>
                <Text style={[s.statValue, { fontFamily: ff(paperFont.serifBold) }]}>{kg(targetW)}</Text>
              </View>
            </View>

            {/* Weight log */}
            <Text style={[s.h2, { fontFamily: ff(paperFont.serif) }]}>Weight log</Text>
            {rows.length === 0 ? (
              <View style={s.empty}>
                <Icon name="speedometer-outline" size={32} color={paper.muted3} />
                <Text style={[s.emptyText, { fontFamily: ff(paperFont.body) }]}>Weigh-ins you log will show up here.</Text>
              </View>
            ) : (
              rows.map((r) => {
                const d = parseLocalCalendarDate(r.date);
                const deltaText = r.delta == null ? '' : r.delta === 0 ? '0.0' : `${r.delta > 0 ? '+' : '−'}${Math.abs(r.delta).toFixed(1)}`;
                const deltaColor = r.delta == null || r.delta === 0 ? paper.muted3 : r.delta < 0 ? paper.accent : paper.workout;
                return (
                  <View key={r.date} style={s.logRow}>
                    <View style={{ gap: 2 }}>
                      <Text style={[s.logDate, { fontFamily: ff(paperFont.bodySemibold) }]}>
                        {d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </Text>
                      <Text style={[s.logDay, { fontFamily: ff(paperFont.body) }]}>
                        {d.toLocaleDateString('en-US', { weekday: 'short' })}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={[s.logDelta, { fontFamily: ff(paperFont.bodySemibold), color: deltaColor }]}>{deltaText}</Text>
                      <Text style={[s.logWeight, { fontFamily: ff(paperFont.serifBold) }]}>{r.weight.toFixed(1)} kg</Text>
                    </View>
                  </View>
                );
              })
            )}
          </SmoothScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  door: { flex: 1, transformOrigin: 'right center' },
  panel: {
    flex: 1, backgroundColor: paper.pageBg, backfaceVisibility: 'hidden',
    shadowColor: '#1B1712', shadowOffset: { width: -14, height: 0 }, shadowOpacity: 0.35, shadowRadius: 30, elevation: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  back: { width: 34, height: 34, borderRadius: 17, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, color: paper.text },

  hero: { backgroundColor: paper.heroCard, borderRadius: 24, padding: 22, alignItems: 'center', marginBottom: 20 },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: paper.weightTint, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroLabel: { fontSize: 11, letterSpacing: 1.4, color: paper.muted },
  heroValue: { fontSize: 56, lineHeight: 62, color: paper.accent, marginTop: 6 },
  heroSub: { fontSize: 13, color: paper.muted, textAlign: 'center' },

  statRow: {
    flexDirection: 'row', justifyContent: 'space-between', backgroundColor: paper.surface,
    borderWidth: 1, borderColor: paper.border, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, marginBottom: 22,
  },
  statLabel: { fontSize: 11, letterSpacing: 1, color: paper.muted2 },
  statValue: { fontSize: 22, color: paper.text },

  h2: { fontSize: 20, color: paper.text2, marginBottom: 12 },
  logRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: paper.divider },
  logDate: { fontSize: 14, color: paper.text2 },
  logDay: { fontSize: 11.5, color: paper.muted3 },
  logDelta: { fontSize: 11.5 },
  logWeight: { fontSize: 18, color: paper.text, minWidth: 64, textAlign: 'right' },

  empty: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText: { fontSize: 14, color: paper.muted, textAlign: 'center' },
});
