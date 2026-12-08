import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { appAlert } from '../../lib/appAlert';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import {
  PREMIUM_PLANS, PREMIUM_BENEFITS, SubscriptionService, type PremiumPlanId,
} from '../../services/subscriptionService';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Called after a successful purchase so the caller can refresh the profile. */
  onPurchased?: () => void;
}

export default function PremiumScreen({ visible, onClose, onPurchased }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const [selected, setSelected] = useState<PremiumPlanId>('annual');
  const [busy, setBusy] = useState(false);

  const subscribe = async () => {
    if (busy) return;
    const plan = PREMIUM_PLANS.find((p) => p.id === selected);
    if (!plan) return;
    void hapticMedium();
    setBusy(true);
    try {
      const res = await SubscriptionService.startPurchase(plan);
      if (!res.ok) {
        if (res.reason !== 'cancelled') {
          appAlert('Coming soon', res.message ?? 'Premium purchases aren’t available yet.');
        }
        return;
      }
      appAlert('Welcome to Premium', 'Your subscription is active.');
      onPurchased?.();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (busy) return;
    void hapticSelection();
    const res = await SubscriptionService.restore();
    if (!res.ok) {
      appAlert('Nothing to restore', res.message ?? 'No previous purchase found.');
      return;
    }
    appAlert('Restored', 'Your Premium subscription is active.');
    onPurchased?.();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[s.screen, { paddingTop: insets.top + 4 }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={onClose} style={s.close} accessibilityLabel="Close">
            <Icon name="close" size={18} color={paper.text3} />
          </TouchableOpacity>
        </View>

        <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
          <View style={s.hero}>
            <View style={s.heroIcon}><Icon name="star" size={26} color={paper.pageBg} /></View>
            <Text style={[s.title, { fontFamily: ff(paperFont.serifBold) }]}>CaloriesDekho Premium</Text>
            <Text style={[s.subtitle, { fontFamily: ff(paperFont.body) }]}>Get more from every log — deeper insights and tools to reach your goal faster.</Text>
          </View>

          <View style={{ gap: 12, marginBottom: 26 }}>
            {PREMIUM_BENEFITS.map((b) => (
              <View key={b.title} style={s.benefit}>
                <View style={s.benefitIcon}><Icon name={b.icon as 'analytics-outline'} size={18} color={paper.accent} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[s.benefitTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>{b.title}</Text>
                  <Text style={[s.benefitDesc, { fontFamily: ff(paperFont.body) }]}>{b.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ gap: 10 }}>
            {PREMIUM_PLANS.map((p) => {
              const on = selected === p.id;
              return (
                <TouchableOpacity key={p.id} activeOpacity={0.9} onPress={() => { void hapticSelection(); setSelected(p.id); }} style={[s.plan, on ? s.planOn : null]}>
                  <View style={[s.radio, on ? s.radioOn : null]}>{on ? <View style={s.radioDot} /> : null}</View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={[s.planLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{p.label}</Text>
                      {p.tag ? <View style={s.tag}><Text style={[s.tagText, { fontFamily: ff(paperFont.bodyBold) }]}>{p.tag}</Text></View> : null}
                    </View>
                    <Text style={[s.planPeriod, { fontFamily: ff(paperFont.body) }]}>{p.period}</Text>
                  </View>
                  <Text style={[s.planPrice, { fontFamily: ff(paperFont.serifBold) }]}>{p.price}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </SmoothScrollView>

        <View style={[s.footer, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
          <TouchableOpacity activeOpacity={0.9} disabled={busy} onPress={subscribe} style={[s.cta, busy && { opacity: 0.5 }]}>
            <Text style={[s.ctaText, { fontFamily: ff(paperFont.bodySemibold) }]}>{busy ? 'Please wait…' : 'Subscribe'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={restore} style={s.restore} activeOpacity={0.7}>
            <Text style={[s.restoreText, { fontFamily: ff(paperFont.body) }]}>Restore purchase</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },
  header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 4 },
  close: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },

  hero: { alignItems: 'center', paddingTop: 8, paddingBottom: 24 },
  heroIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 27, letterSpacing: -0.4, color: paper.text, textAlign: 'center' },
  subtitle: { fontSize: 13.5, color: paper.muted, textAlign: 'center', marginTop: 8, lineHeight: 19, paddingHorizontal: 10 },

  benefit: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  benefitIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: paper.accent + '16', alignItems: 'center', justifyContent: 'center' },
  benefitTitle: { fontSize: 14.5, color: paper.text2 },
  benefitDesc: { fontSize: 12.5, color: paper.muted, marginTop: 2, lineHeight: 17 },

  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 16, padding: 15 },
  planOn: { borderColor: paper.accent, backgroundColor: paper.accent + '0E' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: paper.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: paper.accent },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: paper.accent },
  planLabel: { fontSize: 15.5, color: paper.text2 },
  planPeriod: { fontSize: 12.5, color: paper.muted, marginTop: 2 },
  planPrice: { fontSize: 18, color: paper.text },
  tag: { backgroundColor: paper.accent, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 10, color: '#fff', letterSpacing: 0.3 },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.pageBg },
  cta: { height: 54, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 16, color: '#fff' },
  restore: { alignItems: 'center', paddingVertical: 12 },
  restoreText: { fontSize: 13, color: paper.muted },
});
