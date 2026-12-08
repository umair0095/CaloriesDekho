import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, ScrollView, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import FoodIcon, { resolveFoodIconKey } from './FoodIcon';
import { useFoodSearch } from '../../hooks/useFoodSearch';
import { normalizeMacroRow } from '../../utils/nutritionNumbers';
import { createFoodEntryId } from '../../utils/foodEntryId';
import { sanitizeText, sanitizeTextInput, sanitizeSearchQuery } from '../../utils/sanitize';
import { VALIDATION } from '../../constants/validation';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import { appAlert } from '../../lib/appAlert';
import { toastSuccess } from '../../lib/toast';
import { macroColors } from './paperTheme';
import type { Food, SavedMeal, SavedMealItem } from '../../types';
import { paper, paperFont, usePaperTheme } from './paperTheme';
import { usePaperFonts } from './usePaperFonts';

type Macro = { calories: number; protein: number; carbs: number; fat: number };
type ServingOpt = { label: string; grams: number; nut: Macro };
type MealItem = { id: string; food: Food; optIndex: number; qty: number };
type LogTo = SavedMeal['logTo'];

const MEAL_TABS: { key: LogTo; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
];

const scale = (n: Macro, f: number): Macro => ({ calories: n.calories * f, protein: n.protein * f, carbs: n.carbs * f, fat: n.fat * f });

/** Serving options for a food: its real servings (per-serving nutrition) plus a 100 g fallback. */
function servingOptionsFor(food: Food): ServingOpt[] {
  const per100 = normalizeMacroRow(food.nutrition);
  const out: ServingOpt[] = [];
  (food.servings ?? []).forEach((sv, i) => {
    const grams = sv.grams && sv.grams > 0 ? sv.grams : (food.defaultPieceGrams ?? 100);
    const nut = sv.nutrition ? normalizeMacroRow(sv.nutrition) : scale(per100, grams / 100);
    const g = Math.round(grams);
    out.push({ label: sv.name?.trim() ? `${sv.name.trim()} (${g} g)` : `Serving (${g} g)`, grams, nut });
  });
  out.push({ label: '100 g', grams: 100, nut: per100 });
  return out;
}

interface Props {
  visible: boolean;
  userId: string | null;
  initialMeal?: LogTo;
  onClose: () => void;
  onSaved: (meal: SavedMeal) => void;
}

export default function CreateMealScreen({ visible, userId, initialMeal, onClose, onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const [name, setName] = useState('');
  const [logTo, setLogTo] = useState<LogTo>(initialMeal ?? 'lunch');
  const [makes, setMakes] = useState(1);
  const [items, setItems] = useState<MealItem[]>([]);
  const [search, setSearch] = useState('');
  const [servingPicker, setServingPicker] = useState<string | null>(null); // item id being edited
  const [saving, setSaving] = useState(false);
  const { results, isSearching } = useFoodSearch(search);

  const reset = () => { setName(''); setLogTo(initialMeal ?? 'lunch'); setMakes(1); setItems([]); setSearch(''); };

  // Per-item resolved serving + line total.
  const resolved = useMemo(() => items.map((it) => {
    const opts = servingOptionsFor(it.food);
    const opt = opts[Math.min(it.optIndex, opts.length - 1)] ?? opts[0];
    return { it, opts, opt, line: scale(opt.nut, it.qty) };
  }), [items]);

  const total = useMemo<Macro>(() => resolved.reduce<Macro>((a, r) => ({
    calories: a.calories + r.line.calories,
    protein: a.protein + r.line.protein,
    carbs: a.carbs + r.line.carbs,
    fat: a.fat + r.line.fat,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 }), [resolved]);

  const totalKcal = Math.round(total.calories);
  const perServ = makes > 0 ? Math.round(totalKcal / makes) : totalKcal;
  const alreadyIn = (id: string) => items.some((it) => it.food.id === id);

  const addFood = (food: Food) => {
    if (alreadyIn(food.id)) return;
    void hapticSelection();
    setItems((prev) => [...prev, { id: createFoodEntryId(), food, optIndex: 0, qty: 1 }]);
  };
  const removeItem = (id: string) => { void hapticSelection(); setItems((prev) => prev.filter((it) => it.id !== id)); };
  const setQty = (id: string, delta: number) => {
    void hapticSelection();
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, qty: Math.max(1, it.qty + delta) } : it)));
  };
  const setOpt = (id: string, optIndex: number) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, optIndex } : it)));
    setServingPicker(null);
  };

  const canSave = name.trim().length > 0 && items.length > 0;
  const save = async () => {
    if (!canSave || saving) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      const mealItems: SavedMealItem[] = resolved.map((r) => ({
        food: r.it.food,
        servingGrams: r.opt.grams,
        servingLabel: r.opt.label,
        qty: r.it.qty,
        nutrition: {
          calories: Math.round(r.line.calories),
          protein: Math.round(r.line.protein),
          carbs: Math.round(r.line.carbs),
          fat: Math.round(r.line.fat),
        },
      }));
      const meal: SavedMeal = {
        id: `meal_${Date.now()}`,
        name: sanitizeText(name, 80),
        logTo,
        makesServings: makes,
        items: mealItems,
        nutrition: {
          calories: Math.round(total.calories),
          protein: Math.round(total.protein),
          carbs: Math.round(total.carbs),
          fat: Math.round(total.fat),
        },
        createdAt: new Date().toISOString(),
      };
      void hapticMedium();
      onSaved(meal);
      toastSuccess(`“${meal.name}” saved`);
      reset();
    } catch {
      appAlert('Error', 'Could not save this meal. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const pickerItem = servingPicker != null ? resolved.find((r) => r.it.id === servingPicker) : null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: paper.pageBg, paddingTop: insets.top }}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => { reset(); onClose(); }} style={s.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Create meal</Text>
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TextInput
            value={name}
            onChangeText={(t) => setName(sanitizeTextInput(t, 80))}
            placeholder="Meal name"
            placeholderTextColor={paper.muted3}
            style={[s.nameInput, { fontFamily: ff(paperFont.serif) }]}
          />

          <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold) }]}>LOG TO</Text>
          <View style={s.segment}>
            {MEAL_TABS.map((m) => {
              const on = logTo === m.key;
              return (
                <TouchableOpacity key={m.key} style={[s.segBtn, on && s.segBtnOn]} onPress={() => { void hapticSelection(); setLogTo(m.key); }}>
                  <Text style={[s.segText, { fontFamily: ff(paperFont.bodySemibold), color: on ? paper.text2 : paper.muted }]}>{m.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={s.makesRow}>
            <View>
              <Text style={[s.makesTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>Makes</Text>
              <Text style={[s.makesSub, { fontFamily: ff(paperFont.body) }]}>servings this recipe yields</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity style={s.roundBtn} onPress={() => { void hapticSelection(); setMakes((n) => Math.max(1, n - 1)); }}>
                <Icon name="remove" size={16} color={paper.text3} />
              </TouchableOpacity>
              <Text style={[s.makesVal, { fontFamily: ff(paperFont.serifBold) }]}>{makes}</Text>
              <TouchableOpacity style={s.roundBtn} onPress={() => { void hapticSelection(); setMakes((n) => n + 1); }}>
                <Icon name="add" size={16} color={paper.text3} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.sectionHead}>
            <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold), marginBottom: 0 }]}>IN THIS MEAL</Text>
            <Text style={[s.count, { fontFamily: ff(paperFont.body) }]}>{items.length === 1 ? '1 item' : `${items.length} items`}</Text>
          </View>

          {resolved.length > 0 ? (
            <View style={{ gap: 10, marginBottom: 20 }}>
              {resolved.map((r) => (
                <View key={r.it.id} style={s.itemCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <View style={s.itemIcon}><FoodIcon iconKey={resolveFoodIconKey(r.it.food.name, r.it.food.category)} size={18} /></View>
                    <Text style={[s.itemName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{r.it.food.name}</Text>
                    <Text style={[s.itemKcal, { fontFamily: ff(paperFont.bodySemibold) }]}>{Math.round(r.line.calories)} kcal</Text>
                    <TouchableOpacity style={s.itemRemove} onPress={() => removeItem(r.it.id)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                      <Icon name="close" size={11} color={paper.muted} />
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <TouchableOpacity style={s.servChip} onPress={() => { void hapticSelection(); setServingPicker(r.it.id); }}>
                      <Text style={[s.servText, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{r.opt.label}</Text>
                      <Icon name="chevron-down" size={12} color={paper.muted} />
                    </TouchableOpacity>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                      <TouchableOpacity style={s.qtyBtn} onPress={() => setQty(r.it.id, -1)}>
                        <Icon name="remove" size={14} color={paper.text3} />
                      </TouchableOpacity>
                      <Text style={[s.qtyVal, { fontFamily: ff(paperFont.bodySemibold) }]}>{r.it.qty}</Text>
                      <TouchableOpacity style={s.qtyBtn} onPress={() => setQty(r.it.id, 1)}>
                        <Icon name="add" size={14} color={paper.text3} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={s.empty}>
              <Text style={[s.emptyText, { fontFamily: ff(paperFont.body) }]}>Search below and tap + to add foods to this meal.</Text>
            </View>
          )}

          <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold) }]}>ADD ITEMS</Text>
          <View style={s.search}>
            <Icon name="search-outline" size={16} color={paper.muted} />
            <TextInput
              value={search}
              onChangeText={(t) => setSearch(sanitizeSearchQuery(t, VALIDATION.searchQuery.maxLength))}
              placeholder="Search the food database"
              placeholderTextColor={paper.muted}
              style={[s.searchInput, { fontFamily: ff(paperFont.body) }]}
            />
          </View>

          {search.trim() ? (
            isSearching ? (
              <Text style={[s.searchHint, { fontFamily: ff(paperFont.body) }]}>Searching…</Text>
            ) : results.length > 0 ? (
              results.map((food) => {
                const opt = servingOptionsFor(food)[0];
                const added = alreadyIn(food.id);
                return (
                  <View key={food.id} style={s.resultRow}>
                    <View style={s.resultIcon}><FoodIcon iconKey={resolveFoodIconKey(food.name, food.category)} size={18} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.resultName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{food.name}</Text>
                      <Text style={[s.resultMeta, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{opt.label} · {Math.round(opt.nut.calories)} kcal</Text>
                    </View>
                    <TouchableOpacity
                      style={[s.addBtn, { backgroundColor: added ? paper.chipBg : paper.accent }]}
                      onPress={() => addFood(food)}
                      disabled={added}
                    >
                      <Icon name={added ? 'checkmark' : 'add'} size={16} color={added ? paper.muted : '#fff'} />
                    </TouchableOpacity>
                  </View>
                );
              })
            ) : (
              <Text style={[s.searchHint, { fontFamily: ff(paperFont.body) }]}>No matches for “{search.trim()}”.</Text>
            )
          ) : null}
        </SmoothScrollView>

        {/* Pinned total + save */}
        <View style={[s.footer, { paddingBottom: Math.max(26, insets.bottom + 8) }]}>
          <View style={s.footerTop}>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={[s.totalKcal, { fontFamily: ff(paperFont.serifBold) }]}>{totalKcal.toLocaleString()}</Text>
                <Text style={[s.totalUnit, { fontFamily: ff(paperFont.body) }]}>kcal total</Text>
              </View>
              <Text style={[s.perServ, { fontFamily: ff(paperFont.body) }]}>{makes} {makes === 1 ? 'serving' : 'servings'} · {perServ} kcal each</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              {[
                { label: 'P', value: Math.round(total.protein), color: macroColors.protein },
                { label: 'C', value: Math.round(total.carbs), color: macroColors.carbs },
                { label: 'F', value: Math.round(total.fat), color: macroColors.fat },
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
          <TouchableOpacity style={[s.saveBtn, { backgroundColor: canSave ? paper.accent : paper.chipBg }]} disabled={!canSave || saving} onPress={save}>
            <Text style={[s.saveText, { fontFamily: ff(paperFont.bodySemibold), color: canSave ? '#fff' : paper.muted3 }]}>{saving ? 'Saving…' : 'Save meal'}</Text>
          </TouchableOpacity>
        </View>

        {/* Serving picker */}
        <Modal visible={pickerItem != null} transparent animationType="fade" onRequestClose={() => setServingPicker(null)}>
          <TouchableOpacity style={s.pickerBackdrop} activeOpacity={1} onPress={() => setServingPicker(null)}>
            <View style={s.pickerSheet}>
              <View style={s.grabber} />
              <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                {pickerItem?.opts.map((o, i) => {
                  const on = i === pickerItem.it.optIndex;
                  return (
                    <TouchableOpacity key={o.label} style={s.pickerRow} onPress={() => setOpt(pickerItem.it.id, i)}>
                      <Text style={[s.pickerText, { fontFamily: ff(on ? paperFont.bodySemibold : paperFont.body), color: on ? paper.accent : paper.text3 }]}>{o.label}</Text>
                      <Text style={[s.pickerKcal, { fontFamily: ff(paperFont.body), color: on ? paper.accent : paper.muted }]}>{Math.round(o.nut.calories)} kcal</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 14 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, color: paper.text },

  nameInput: { fontSize: 24, color: paper.text, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: paper.border, marginBottom: 20 },
  label: { fontSize: 11, letterSpacing: 1.2, color: paper.muted2, marginBottom: 8 },

  segment: { flexDirection: 'row', gap: 6, backgroundColor: paper.chipBg, borderRadius: 14, padding: 5, marginBottom: 20 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
  segBtnOn: { backgroundColor: paper.surface, shadowColor: '#2E2821', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 1 },
  segText: { fontSize: 12.5 },

  makesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: paper.chipBg, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 22 },
  makesTitle: { fontSize: 14, color: paper.text3 },
  makesSub: { fontSize: 11.5, color: paper.muted, marginTop: 1 },
  roundBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  makesVal: { fontSize: 22, color: paper.text, minWidth: 20, textAlign: 'center' },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 },
  count: { fontSize: 11.5, color: paper.muted3 },

  itemCard: { borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 16, padding: 13 },
  itemIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  itemName: { flex: 1, fontSize: 14.5, color: paper.text2 },
  itemKcal: { fontSize: 13, color: paper.textValue },
  itemRemove: { width: 26, height: 26, borderRadius: 13, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  servChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: paper.chipBg, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, maxWidth: 170 },
  servText: { fontSize: 12.5, color: paper.textValue },
  qtyBtn: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  qtyVal: { fontSize: 15, color: paper.text2, minWidth: 16, textAlign: 'center' },

  empty: { alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: paper.dashed, borderRadius: 16, paddingVertical: 22, paddingHorizontal: 20, marginBottom: 20 },
  emptyText: { fontSize: 13, color: paper.muted, textAlign: 'center', maxWidth: 230, lineHeight: 20 },

  search: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: paper.chipBg, borderRadius: 14, height: 46, paddingHorizontal: 14, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14, color: paper.text3, paddingVertical: 0 },
  searchHint: { fontSize: 13, color: paper.muted3, textAlign: 'center', paddingVertical: 18 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: paper.divider },
  resultIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  resultName: { fontSize: 14, color: paper.text2 },
  resultMeta: { fontSize: 11.5, color: paper.muted, marginTop: 1 },
  addBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.surface },
  footerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  totalKcal: { fontSize: 26, color: paper.text },
  totalUnit: { fontSize: 12, color: paper.muted },
  perServ: { fontSize: 11, color: paper.muted3, marginTop: 2 },
  macroVal: { fontSize: 15, color: paper.text3 },
  macroLabel: { fontSize: 10, color: paper.muted },
  saveBtn: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16 },

  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.45)', justifyContent: 'flex-end' },
  pickerSheet: { backgroundColor: paper.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: paper.dashed, marginBottom: 12 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: paper.divider },
  pickerText: { fontSize: 15 },
  pickerKcal: { fontSize: 13 },
});
