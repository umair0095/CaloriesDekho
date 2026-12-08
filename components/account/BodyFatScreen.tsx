import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Image, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { finalizeHealthUser } from '../../lib/healthProfileRecalc';
import { toastSuccess } from '../../lib/toast';
import { hapticMedium } from '../../utils/haptics';
import logger from '../../utils/logger';
import type { User } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

/**
 * Optional photographic reference chart. This is intentionally null: do NOT ship
 * a third-party/copyrighted body-fat photo here. To use a real chart, add an
 * image you own or have licensed at assets/images/body-fat-chart.png and set:
 *   const BODY_FAT_CHART_IMAGE = require('../../assets/images/body-fat-chart.png');
 * When set, it renders as-is above the guide; when null, the code-drawn chart shows.
 */
const BODY_FAT_CHART_IMAGE: ImageSourcePropType | null = require('../../assets/images/body-fat-chart.png');

interface Bracket { pct: number; range: string; cat: string; cue: string }

// Reference brackets (visual cues, not photos) modelled on common body-fat charts.
const MALE_BRACKETS: Bracket[] = [
  { pct: 4, range: '3–4%', cat: 'Competition', cue: 'Extreme definition, visible striations and vascularity' },
  { pct: 7, range: '6–7%', cat: 'Very lean', cue: 'Sharp six-pack, vascular arms and shoulders' },
  { pct: 11, range: '10–12%', cat: 'Lean', cue: 'Abs clearly visible, some vascularity' },
  { pct: 15, range: '~15%', cat: 'Fit', cue: 'Faint ab outline, defined but not shredded' },
  { pct: 20, range: '~20%', cat: 'Average', cue: 'Little ab definition, softer waist' },
  { pct: 25, range: '~25%', cat: 'Above average', cue: 'No visible abs, noticeable softness' },
  { pct: 30, range: '~30%', cat: 'Higher', cue: 'Rounded midsection, no definition' },
  { pct: 35, range: '~35%', cat: 'High', cue: 'Prominent belly, waist widening' },
  { pct: 40, range: '40%+', cat: 'Very high', cue: 'Significant midsection, waist wider than hips' },
];
const FEMALE_BRACKETS: Bracket[] = [
  { pct: 12, range: '10–13%', cat: 'Competition', cue: 'Extreme definition and striations' },
  { pct: 16, range: '14–17%', cat: 'Athletic', cue: 'Abs visible, lean and defined' },
  { pct: 20, range: '18–22%', cat: 'Fit', cue: 'Toned with a faint ab outline' },
  { pct: 24, range: '23–25%', cat: 'Average-fit', cue: 'Curved, little ab definition' },
  { pct: 28, range: '26–30%', cat: 'Average', cue: 'Softer waist, no visible abs' },
  { pct: 33, range: '31–35%', cat: 'Above average', cue: 'Noticeable softness around the midsection' },
  { pct: 38, range: '36–40%', cat: 'Higher', cue: 'Rounded midsection and hips' },
  { pct: 43, range: '40%+', cat: 'High', cue: 'Significant midsection' },
];

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
  onSave: (user: User) => Promise<void> | void;
}

export default function BodyFatScreen({ visible, user, onClose, onSave }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const female = user.sex === 'female';
  const brackets = female ? FEMALE_BRACKETS : MALE_BRACKETS;
  const min = female ? 10 : 3;
  const max = 55;

  const [bf, setBf] = useState<number>(user.bodyFatPercent ?? (female ? 25 : 18));
  const [saving, setSaving] = useState(false);

  // Nearest bracket to the current value (for the category label).
  const activeBracket = useMemo(
    () => brackets.reduce((a, b) => (Math.abs(b.pct - bf) < Math.abs(a.pct - bf) ? b : a)),
    [brackets, bf],
  );

  const save = async () => {
    if (saving) return;
    void hapticMedium();
    setSaving(true);
    try {
      const rounded = Math.round(bf * 10) / 10;
      await onSave(finalizeHealthUser({ ...user, bodyFatPercent: rounded }));
      toastSuccess('Body fat saved');
      onClose();
    } catch (e) {
      logger.error('BodyFatScreen save:', e);
    } finally {
      setSaving(false);
    }
  };

  const clear = async () => {
    if (saving) return;
    void hapticMedium();
    setSaving(true);
    try {
      const next = { ...user }; delete (next as Partial<User>).bodyFatPercent;
      await onSave(finalizeHealthUser(next as User));
      toastSuccess('Using an estimated body fat');
      onClose();
    } catch (e) {
      logger.error('BodyFatScreen clear:', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[s.screen, { paddingTop: insets.top + 4 }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={onClose} style={s.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={16} color={paper.text3} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Body fat</Text>
            <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>Use the chart below to estimate your body fat</Text>
          </View>
        </View>

        <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {/* Current value + BMR preview */}
          <View style={s.valueCard}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={[s.valueBig, { fontFamily: ff(paperFont.serifBold) }]}>{bf.toFixed(1)}</Text>
              <Text style={[s.valueUnit, { fontFamily: ff(paperFont.body) }]}>% body fat · {activeBracket.cat}</Text>
            </View>
            <Slider
              style={{ width: '100%', height: 34, marginTop: 6 }}
              minimumValue={min}
              maximumValue={max}
              step={0.5}
              value={bf}
              onValueChange={(v) => setBf(v)}
              minimumTrackTintColor={paper.accent}
              maximumTrackTintColor={paper.macroTrack}
              thumbTintColor="#FFFFFF"
            />
            <View style={s.sliderEnds}>
              <Text style={[s.endLabel, { fontFamily: ff(paperFont.body) }]}>{min}%</Text>
              <Text style={[s.endLabel, { fontFamily: ff(paperFont.body) }]}>{max}%</Text>
            </View>
          </View>

          {/* Optional photographic reference (only when a licensed image is supplied). */}
          {BODY_FAT_CHART_IMAGE != null ? (
            <Image source={BODY_FAT_CHART_IMAGE} style={s.chartImg} resizeMode="contain" accessibilityLabel="Body-fat percentage reference chart" />
          ) : null}

          {/* Round-up guidance */}
          <View style={s.tipCard}>
            <Icon name="arrow-up-circle" size={18} color={paper.accent} />
            <Text style={[s.tipText, { fontFamily: ff(paperFont.body) }]}>
              <Text style={{ fontFamily: ff(paperFont.bodySemibold), color: paper.text2 }}>When in doubt, round up.</Text>{' '}
              Picking the slightly higher number is the safe bet — a mild over-estimate only makes your calorie target a touch more conservative, which keeps your progress on track.
            </Text>
          </View>

          {user.bodyFatPercent != null ? (
            <TouchableOpacity onPress={clear} style={s.clearBtn} activeOpacity={0.7}>
              <Text style={[s.clearText, { fontFamily: ff(paperFont.bodySemibold) }]}>Remove & use an estimated body fat</Text>
            </TouchableOpacity>
          ) : null}
        </SmoothScrollView>

        <View style={[s.footer, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
          <TouchableOpacity activeOpacity={0.9} disabled={saving} onPress={save} style={[s.saveBtn, saving && { opacity: 0.4 }]}>
            <Text style={[s.saveText, { fontFamily: ff(paperFont.bodySemibold) }]}>{saving ? 'Saving…' : 'Save body fat'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 16 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, letterSpacing: -0.3, color: paper.text },
  sub: { fontSize: 13, color: paper.muted, marginTop: 2 },

  valueCard: { backgroundColor: paper.heroCard, borderRadius: 22, padding: 18, marginBottom: 22 },
  valueBig: { fontSize: 34, color: paper.text, lineHeight: 36 },
  valueUnit: { fontSize: 13, color: paper.muted },
  sliderEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -2 },
  endLabel: { fontSize: 11, color: paper.muted3 },

  chartImg: { width: '100%', aspectRatio: 1, alignSelf: 'center', borderRadius: 18, marginBottom: 22 },
  tipCard: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: paper.accent + '12', borderRadius: 16, padding: 14, marginBottom: 8 },
  tipText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: paper.muted },

  clearBtn: { marginTop: 18, alignItems: 'center', paddingVertical: 10 },
  clearText: { fontSize: 13.5, color: paper.destructive },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.pageBg },
  saveBtn: { height: 54, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16, color: '#fff' },
});
