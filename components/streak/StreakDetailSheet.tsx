import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, TouchableOpacity, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Encouraging CTA that scales with how long the streak is. */
function ctaLabel(count: number): string {
  if (count <= 0) return 'Start today';
  if (count < 3) return 'Nice start';
  if (count < 7) return 'Keep it up';
  if (count < 14) return 'On a roll';
  if (count < 30) return 'On fire';
  if (count < 100) return 'Unstoppable';
  return 'Legendary';
}

/**
 * Streak detail sheet — opened from the Account tab's streak card.
 * Flame icon, "DAY STREAK" label, big count, "best N" line, week ribbon, "Nice".
 */
export default function StreakDetailSheet({
  visible,
  count,
  best,
  weekLogged,
  onClose,
}: {
  visible: boolean;
  count: number;
  best: number;
  weekLogged: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const styles = useMemo(makeStyles, [themeName]);

  const scrim = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    if (visible) {
      scrim.setValue(0); lift.setValue(30);
      Animated.parallel([
        Animated.timing(scrim, { toValue: 1, duration: 220, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.spring(lift, { toValue: 0, damping: 20, stiffness: 200, mass: 0.9, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, scrim, lift]);

  const loggedThisWeek = Math.max(0, Math.min(7, weekLogged));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[styles.scrim, { opacity: scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss" />
        <Animated.View style={[styles.sheet, { paddingBottom: 34 + insets.bottom, transform: [{ translateY: lift }] }]}>
          <View style={styles.grabber} />
          <View style={styles.flameCircle}>
            <Icon name="flame" size={30} color={paper.accent} />
          </View>
          <Text style={[styles.label, { fontFamily: ff(paperFont.bodySemibold) }]}>DAY STREAK</Text>
          <Text style={[styles.count, { fontFamily: ff(paperFont.serifBold) }]}>{count}</Text>
          <Text style={[styles.sub, { fontFamily: ff(paperFont.body) }]}>
            {loggedThisWeek >= 7 ? 'Logged every day this week' : `${loggedThisWeek} day${loggedThisWeek === 1 ? '' : 's'} logged this week`} · best {best}
          </Text>

          <View style={styles.ribbon}>
            {DAY_LETTERS.map((letter, i) => (
              <View key={i} style={styles.ribbonCol}>
                <View style={[styles.ribbonDot, { backgroundColor: i < loggedThisWeek ? paper.accent : paper.ringTrack }]} />
                <Text style={[styles.ribbonLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{letter}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={styles.cta} activeOpacity={0.9} onPress={onClose}>
            <Text style={[styles.ctaText, { fontFamily: ff(paperFont.bodySemibold) }]}>{ctaLabel(count)}</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(46,40,33,0.42)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: paper.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 14, alignItems: 'center',
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: paper.dashed, marginBottom: 22 },
  flameCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: paper.weightTint, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  label: { fontSize: 11, letterSpacing: 1.6, color: paper.muted, marginBottom: 4 },
  count: { fontSize: 56, lineHeight: 60, color: paper.text },
  sub: { fontSize: 13.5, color: paper.textValue, marginTop: 8, textAlign: 'center' },
  ribbon: { flexDirection: 'row', gap: 8, marginTop: 24, marginBottom: 26 },
  ribbonCol: { alignItems: 'center', gap: 6 },
  ribbonDot: { width: 11, height: 11, borderRadius: 6 },
  ribbonLabel: { fontSize: 10, color: paper.muted3 },
  cta: { alignSelf: 'stretch', height: 52, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 15, color: '#fff' },
});
