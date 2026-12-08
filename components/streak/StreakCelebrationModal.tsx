import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, TouchableOpacity, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getStreakSocialProof, type StreakSnapshot } from '../../services/streakMath';
import { paper, paperFont } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

type Props = {
  visible: boolean;
  snapshot: StreakSnapshot | null;
  loading?: boolean;
  onDismiss: () => void;
};

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Streak celebration — design option 1C ("editorial minimal / bottom sheet").
 * A quiet, text-only sheet over the Daily tab: streak count, a social-proof
 * line, the week ribbon, and a "Let's go" prompt. Any tap dismisses it.
 */
export default function StreakCelebrationModal({ visible, snapshot, loading = false, onDismiss }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);

  const scrim = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(18)).current;
  const scale = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    if (visible) {
      scrim.setValue(0); lift.setValue(28); scale.setValue(0.98);
      Animated.parallel([
        Animated.timing(scrim, { toValue: 1, duration: 320, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.spring(lift, { toValue: 0, damping: 20, stiffness: 180, mass: 0.9, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, damping: 20, stiffness: 180, mass: 0.9, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, scrim, lift, scale]);

  if (!visible || loading || !snapshot) {
    // Nothing to celebrate yet (or still loading) — render nothing.
    return <Modal visible={false} transparent onRequestClose={onDismiss} />;
  }

  const count = snapshot.currentStreak;
  const loggedThisWeek = Math.max(0, Math.min(7, snapshot.weekLoggedDays));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss} statusBarTranslucent>
      <Animated.View style={[styles.scrim, { opacity: scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel="Dismiss" />
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: 40 + insets.bottom, transform: [{ translateY: lift }, { scale }] },
          ]}
        >
          <Pressable onPress={onDismiss}>
            <View style={styles.grabber} />
            <Text style={[styles.headline, { fontFamily: ff(paperFont.serif) }]}>{count}-day streak</Text>
            <Text style={[styles.subheading, { fontFamily: ff(paperFont.body) }]}>{getStreakSocialProof(snapshot)}</Text>

            <View style={styles.ribbon}>
              {DAY_LETTERS.map((letter, i) => (
                <View key={i} style={styles.ribbonCol}>
                  <View style={[styles.ribbonDot, { backgroundColor: i < loggedThisWeek ? paper.accent : paper.ringTrack }]} />
                  <Text style={[styles.ribbonLabel, { fontFamily: ff(paperFont.body) }]}>{letter}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity style={styles.cta} activeOpacity={0.9} onPress={onDismiss}>
              <Text style={[styles.ctaText, { fontFamily: ff(paperFont.bodyBold) }]}>Let's go</Text>
            </TouchableOpacity>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(46,40,33,0.38)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: paper.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 28,
    paddingTop: 30,
    alignItems: 'center',
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: paper.dashed, alignSelf: 'center', marginBottom: 22 },
  headline: { fontSize: 34, color: paper.text, textAlign: 'center', marginBottom: 6 },
  subheading: { fontSize: 13.5, color: paper.muted, textAlign: 'center', marginBottom: 24, paddingHorizontal: 8 },
  ribbon: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginBottom: 26 },
  ribbonCol: { alignItems: 'center', gap: 8 },
  ribbonDot: { width: 26, height: 26, borderRadius: 13 },
  ribbonLabel: { fontSize: 10, color: paper.muted3 },
  cta: {
    alignSelf: 'stretch', borderRadius: 16, backgroundColor: paper.accent, paddingVertical: 17, alignItems: 'center',
    shadowColor: paper.accent, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 18, elevation: 6,
  },
  ctaText: { fontSize: 16, color: '#fff' },
});
