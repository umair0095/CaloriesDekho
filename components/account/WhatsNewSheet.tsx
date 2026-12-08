import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { hapticSelection } from '../../utils/haptics';
import { latestChangelog } from '../../lib/whatsNew';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function WhatsNewSheet({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);
  const entry = latestChangelog();

  const close = () => { void hapticSelection(); onClose(); };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={s.backdrop}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={close} />
        <View style={[s.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={s.grabber} />
          <View style={s.badge}>
            <Icon name="sparkles" size={14} color={paper.accent} />
            <Text style={[s.badgeText, { fontFamily: ff(paperFont.bodyBold) }]}>WHAT’S NEW</Text>
          </View>
          {entry ? (
            <>
              <Text style={[s.title, { fontFamily: ff(paperFont.serifBold) }]}>{entry.title}</Text>
              <Text style={[s.date, { fontFamily: ff(paperFont.body) }]}>{entry.date}</Text>
              <SmoothScrollView style={{ maxHeight: 320, marginTop: 14 }} showsVerticalScrollIndicator={false}>
                <View style={{ gap: 12 }}>
                  {entry.items.map((it, i) => (
                    <View key={i} style={s.item}>
                      <View style={s.dot}><Icon name="checkmark" size={13} color={paper.accent} /></View>
                      <Text style={[s.itemText, { fontFamily: ff(paperFont.body) }]}>{it}</Text>
                    </View>
                  ))}
                </View>
              </SmoothScrollView>
            </>
          ) : (
            <Text style={[s.title, { fontFamily: ff(paperFont.serifBold) }]}>You’re all caught up</Text>
          )}
          <TouchableOpacity style={s.cta} activeOpacity={0.9} onPress={close}>
            <Text style={[s.ctaText, { fontFamily: ff(paperFont.bodySemibold) }]}>Got it</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: paper.pageBg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 12, paddingHorizontal: 24 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: paper.divider, marginBottom: 16 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: paper.accent + '14', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 12 },
  badgeText: { fontSize: 10.5, letterSpacing: 0.8, color: paper.accent },
  title: { fontSize: 26, letterSpacing: -0.3, color: paper.text },
  date: { fontSize: 13, color: paper.muted, marginTop: 2 },
  item: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: paper.accent + '14', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  itemText: { flex: 1, fontSize: 14, lineHeight: 20, color: paper.text2 },
  cta: { height: 52, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  ctaText: { fontSize: 15, color: '#fff' },
});
