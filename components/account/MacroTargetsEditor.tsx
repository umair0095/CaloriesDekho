import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { recomputeBmrTdeeForUser } from '../../lib/healthProfileRecalc';
import { toastSuccess } from '../../lib/toast';
import { hapticMedium } from '../../utils/haptics';
import { macroColors } from '../paper/paperTheme';
import logger from '../../utils/logger';
import type { User } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

const MACROS = [
  { key: 'protein' as const, label: 'Protein', color: macroColors.protein, kcalPerG: 4, min: 40, max: 260 },
  { key: 'carbs' as const, label: 'Carbs', color: macroColors.carbs, kcalPerG: 4, min: 40, max: 400 },
  { key: 'fat' as const, label: 'Fat', color: macroColors.fat, kcalPerG: 9, min: 20, max: 150 },
];

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
  onSave: (user: User) => Promise<void> | void;
}

/** Set all three macro targets in one place, each with its share of total calories. */
export default function MacroTargetsEditor({ visible, user, onClose, onSave }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const [protein, setProtein] = useState(user.macros?.protein ?? user.proteinTarget ?? 150);
  const [carbs, setCarbs] = useState(user.macros?.carbs ?? user.carbsTarget ?? 200);
  const [fat, setFat] = useState(user.macros?.fat ?? user.fatTarget ?? 63);
  const [saving, setSaving] = useState(false);

  const vals = { protein, carbs, fat };
  const setVal = (k: 'protein' | 'carbs' | 'fat', v: number) => {
    if (k === 'protein') setProtein(v); else if (k === 'carbs') setCarbs(v); else setFat(v);
  };

  const totalKcal = protein * 4 + carbs * 4 + fat * 9;
  const pctOf = (k: 'protein' | 'carbs' | 'fat', kcalPerG: number) =>
    totalKcal > 0 ? Math.round((vals[k] * kcalPerG / totalKcal) * 100) : 0;

  const goalCal = user.dailyCalories || 0;
  const diff = goalCal > 0 ? totalKcal - goalCal : 0;
  const matches = goalCal > 0 && Math.abs(diff) <= 60;

  const dirty =
    protein !== (user.macros?.protein ?? user.proteinTarget ?? 0) ||
    carbs !== (user.macros?.carbs ?? user.carbsTarget ?? 0) ||
    fat !== (user.macros?.fat ?? user.fatTarget ?? 0);

  const apply = async () => {
    if (!dirty || saving) return;
    void hapticMedium();
    setSaving(true);
    try {
      const macros = { protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) };
      const updated = recomputeBmrTdeeForUser({
        ...user, macros,
        proteinTarget: macros.protein, carbsTarget: macros.carbs, fatTarget: macros.fat,
      });
      await onSave(updated);
      toastSuccess('Macros updated');
      onClose();
    } catch (e) {
      logger.error('MacroTargetsEditor apply:', e);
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
            <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Macros</Text>
            <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>Set each target and its share of calories</Text>
          </View>
        </View>

        <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {/* Total + proportion bar */}
          <View style={s.totalCard}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={[s.totalBig, { fontFamily: ff(paperFont.serifBold) }]}>{totalKcal.toLocaleString()}</Text>
                <Text style={[s.totalUnit, { fontFamily: ff(paperFont.body) }]}>kcal from macros</Text>
              </View>
              {goalCal > 0 ? (
                <View style={[s.chip, matches ? { backgroundColor: paper.accent + '1F' } : { backgroundColor: paper.chipBg }]}>
                  <Text style={[s.chipText, { fontFamily: ff(paperFont.bodySemibold), color: matches ? paper.accent : paper.muted }]}>
                    {matches ? 'matches target' : diff > 0 ? `${diff.toLocaleString()} over` : `${Math.abs(diff).toLocaleString()} under`}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={s.propBar}>
              {MACROS.map((m) => (
                <View key={m.key} style={{ width: `${pctOf(m.key, m.kcalPerG)}%`, backgroundColor: m.color }} />
              ))}
            </View>
          </View>

          {/* Macro sliders */}
          <View style={{ gap: 22 }}>
            {MACROS.map((m) => {
              const v = vals[m.key];
              return (
                <View key={m.key} style={s.macroCard}>
                  <View style={s.macroHead}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: m.color }} />
                      <Text style={[s.macroName, { fontFamily: ff(paperFont.bodySemibold) }]}>{m.label}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                      <Text style={[s.macroGrams, { fontFamily: ff(paperFont.serifBold) }]}>{v}</Text>
                      <Text style={[s.macroMeta, { fontFamily: ff(paperFont.body) }]}>g · {pctOf(m.key, m.kcalPerG)}% of calories</Text>
                    </View>
                  </View>
                  <Slider
                    style={{ width: '100%', height: 34 }}
                    minimumValue={m.min}
                    maximumValue={m.max}
                    step={5}
                    value={v}
                    onValueChange={(x) => setVal(m.key, Math.round(x))}
                    minimumTrackTintColor={m.color}
                    maximumTrackTintColor={paper.macroTrack}
                    thumbTintColor="#FFFFFF"
                  />
                  <Text style={[s.macroKcal, { fontFamily: ff(paperFont.body) }]}>{(v * m.kcalPerG).toLocaleString()} kcal</Text>
                </View>
              );
            })}
          </View>
        </SmoothScrollView>

        <View style={[s.footer, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
          <TouchableOpacity
            activeOpacity={0.9}
            disabled={!dirty || saving}
            onPress={apply}
            style={[s.applyBtn, (!dirty || saving) && { opacity: 0.4 }]}
          >
            <Text style={[s.applyText, { fontFamily: ff(paperFont.bodySemibold) }]}>{saving ? 'Saving…' : dirty ? 'Save macros' : 'No changes'}</Text>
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

  totalCard: { backgroundColor: paper.heroCard, borderRadius: 22, padding: 18, marginBottom: 22 },
  totalBig: { fontSize: 30, color: paper.text },
  totalUnit: { fontSize: 12.5, color: paper.muted },
  chip: { borderRadius: 9, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 12 },
  propBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: paper.macroTrack },

  macroCard: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 20, padding: 18 },
  macroHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 },
  macroName: { fontSize: 15, color: paper.text2 },
  macroGrams: { fontSize: 20, color: paper.text },
  macroMeta: { fontSize: 12.5, color: paper.muted },
  macroKcal: { fontSize: 12, color: paper.muted3, marginTop: 2 },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.pageBg },
  applyBtn: { height: 54, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  applyText: { fontSize: 16, color: '#fff' },
});
