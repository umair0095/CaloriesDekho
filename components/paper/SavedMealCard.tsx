import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import FoodIcon, { resolveFoodIconKey } from './FoodIcon';
import { normalizeMacroRow } from '../../utils/nutritionNumbers';
import { hapticMedium } from '../../utils/haptics';
import { macroColors } from './paperTheme';
import type { SavedMeal, SavedMealItem } from '../../types';
import { paper, paperFont, usePaperTheme } from './paperTheme';
import { usePaperFonts } from './usePaperFonts';

const MEAL_LABEL: Record<SavedMeal['logTo'], string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks',
};

/** Kcal for one item — prefer stored per-item nutrition, else derive from grams. */
function itemKcal(item: SavedMealItem): number {
  if (item.nutrition && item.nutrition.calories > 0) return Math.round(item.nutrition.calories);
  const per100 = normalizeMacroRow(item.food.nutrition);
  return Math.round((per100.calories * item.servingGrams * item.qty) / 100);
}

interface Props {
  meal: SavedMeal | null;
  onClose: () => void;
  onLog: (meal: SavedMeal) => void;
}

export default function SavedMealCard({ meal, onClose, onLog }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const n = meal?.nutrition;
  const per = Math.max(1, meal?.makesServings ?? 1);
  const perServ = n ? Math.round((n.calories || 0) / per) : 0;

  return (
    <Modal visible={meal != null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={s.grabber} />
          {meal ? (
            <>
              <View style={s.head}>
                <View style={s.headIcon}><Icon name="layers-outline" size={20} color="#5E7BB8" /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]} numberOfLines={1}>{meal.name}</Text>
                  <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>
                    Logs to {MEAL_LABEL[meal.logTo]} · makes {meal.makesServings}
                  </Text>
                </View>
                <TouchableOpacity onPress={onClose} style={s.close} accessibilityLabel="Close">
                  <Icon name="close" size={18} color={paper.muted2} />
                </TouchableOpacity>
              </View>

              <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold) }]}>IN THIS MEAL</Text>
              <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                {meal.items.map((item, i) => (
                  <View key={`${item.food.id}-${i}`} style={s.itemRow}>
                    <View style={s.itemIcon}><FoodIcon iconKey={resolveFoodIconKey(item.food.name, item.food.category)} size={18} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.itemName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{item.food.name}</Text>
                      <Text style={[s.itemMeta, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{item.qty} × {item.servingLabel}</Text>
                    </View>
                    <Text style={[s.itemKcal, { fontFamily: ff(paperFont.bodySemibold) }]}>{itemKcal(item)} kcal</Text>
                  </View>
                ))}
              </ScrollView>

              <View style={s.totalRow}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                    <Text style={[s.totalKcal, { fontFamily: ff(paperFont.serifBold) }]}>{Math.round(n?.calories ?? 0).toLocaleString()}</Text>
                    <Text style={[s.totalUnit, { fontFamily: ff(paperFont.body) }]}>kcal total</Text>
                  </View>
                  <Text style={[s.perServ, { fontFamily: ff(paperFont.body) }]}>{meal.makesServings} {meal.makesServings === 1 ? 'serving' : 'servings'} · {perServ} kcal each</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  {[
                    { label: 'P', value: Math.round(n?.protein ?? 0), color: macroColors.protein },
                    { label: 'C', value: Math.round(n?.carbs ?? 0), color: macroColors.carbs },
                    { label: 'F', value: Math.round(n?.fat ?? 0), color: macroColors.fat },
                  ].map((m) => (
                    <View key={m.label} style={{ alignItems: 'center', gap: 3 }}>
                      <Text style={[s.macroVal, { fontFamily: ff(paperFont.bodySemibold) }]}>{m.value}g</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: m.color }} />
                        <Text style={[s.macroLabel, { fontFamily: ff(paperFont.body) }]}>{m.label}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <TouchableOpacity style={s.logBtn} activeOpacity={0.85} onPress={() => { void hapticMedium(); onLog(meal); }}>
                <Icon name="add" size={16} color="#fff" />
                <Text style={[s.logText, { fontFamily: ff(paperFont.bodySemibold) }]}>Log one serving to {MEAL_LABEL[meal.logTo]}</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: paper.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 12 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: paper.dashed, marginBottom: 16 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  headIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#5E7BB824', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, color: paper.text },
  sub: { fontSize: 12.5, color: paper.muted, marginTop: 1 },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },

  label: { fontSize: 11, letterSpacing: 1.2, color: paper.muted2, marginBottom: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: paper.divider },
  itemIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  itemName: { fontSize: 14.5, color: paper.text2 },
  itemMeta: { fontSize: 12, color: paper.muted, marginTop: 1 },
  itemKcal: { fontSize: 13, color: paper.textValue },

  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 16 },
  totalKcal: { fontSize: 26, color: paper.text },
  totalUnit: { fontSize: 12, color: paper.muted },
  perServ: { fontSize: 11, color: paper.muted3, marginTop: 2 },
  macroVal: { fontSize: 15, color: paper.text3 },
  macroLabel: { fontSize: 10, color: paper.muted },

  logBtn: { flexDirection: 'row', gap: 8, height: 52, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  logText: { fontSize: 15, color: '#fff' },
});
