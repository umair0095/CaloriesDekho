import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  Modal,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import SmoothScrollView from './ui/SmoothScrollView';
import Icon from './Icon';
import { hapticMedium, hapticSelection } from '../utils/haptics';
import { sanitizeTextInput } from '../utils/sanitize';
import { appAlert } from '../lib/appAlert';
import { paper, paperFont, paperRadius, macroColors, type MealKey } from './paper/paperTheme';
import { usePaperFonts } from './paper/usePaperFonts';

export type CustomDishConfirmPayload = {
  name: string;
  servingSizeGrams?: number;
  servingLabel?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal?: MealKey;
};

interface CustomDishCardProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (payload: CustomDishConfirmPayload) => void | Promise<void>;
}

const MEALS: { key: MealKey; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'partly-sunny-outline' },
  { key: 'lunch', label: 'Lunch', icon: 'sunny-outline' },
  { key: 'dinner', label: 'Dinner', icon: 'moon-outline' },
  { key: 'snack', label: 'Snacks', icon: 'fast-food-outline' },
];

const cleanNum = (t: string) => t.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 6);

export default function CustomDishCard({ visible, onClose, onConfirm }: CustomDishCardProps) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);

  const [name, setName] = useState('');
  const [meal, setMeal] = useState<MealKey>('breakfast');
  const [servingDesc, setServingDesc] = useState('');
  const [servingWeight, setServingWeight] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [saved, setSaved] = useState(false);

  const reset = () => {
    setName(''); setMeal('breakfast'); setServingDesc(''); setServingWeight('');
    setCalories(''); setProtein(''); setCarbs(''); setFat(''); setSaved(false);
  };
  const close = () => { void hapticSelection(); reset(); onClose(); };

  const save = async () => {
    if (!name.trim()) { appAlert('Missing information', 'Please enter a dish name.'); return; }
    const cal = parseFloat(calories) || 0;
    if (cal <= 0) { appAlert('Invalid data', 'Please enter the calories.'); return; }
    void hapticMedium();
    const weight = parseFloat(servingWeight);
    const label = servingDesc.trim();
    setSaved(true);
    await onConfirm({
      name: name.trim(),
      calories: Math.round(cal),
      protein: Math.round((parseFloat(protein) || 0) * 10) / 10,
      carbs: Math.round((parseFloat(carbs) || 0) * 10) / 10,
      fat: Math.round((parseFloat(fat) || 0) * 10) / 10,
      meal,
      ...(Number.isFinite(weight) && weight > 0 ? { servingSizeGrams: weight } : {}),
      ...(label ? { servingLabel: label } : {}),
    });
    reset();
  };

  const macroRows: { key: string; label: string; value: string; set: (t: string) => void; unit: string; dot?: string }[] = [
    { key: 'cal', label: 'Calories', value: calories, set: setCalories, unit: 'kcal' },
    { key: 'p', label: 'Protein', value: protein, set: setProtein, unit: 'g', dot: macroColors.protein },
    { key: 'c', label: 'Carbs', value: carbs, set: setCarbs, unit: 'g', dot: macroColors.carbs },
    { key: 'f', label: 'Fat', value: fat, set: setFat, unit: 'g', dot: macroColors.fat },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: paper.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity style={s.closeBtn} onPress={close} accessibilityLabel="Close">
            <Icon name="close" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Create food</Text>
          <View style={{ width: 36 }} />
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Photo (optional, not yet wired) */}
          <View style={s.photoRow}>
            <View style={s.photoCircle}>
              <Icon name="image-outline" size={24} color={paper.muted3} />
            </View>
            <Text style={[s.photoLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>Add photo</Text>
          </View>

          {/* Dish name */}
          <TextInput
            value={name}
            onChangeText={(t) => setName(sanitizeTextInput(t, 60))}
            placeholder="Dish name"
            placeholderTextColor={paper.muted3}
            style={[s.nameField, { fontFamily: ff(paperFont.serif) }]}
            autoCapitalize="words"
          />

          {/* LOG TO */}
          <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold) }]}>LOG TO</Text>
          <View style={s.segment}>
            {MEALS.map((m) => {
              const on = meal === m.key;
              return (
                <TouchableOpacity key={m.key} style={[s.segBtn, on && s.segBtnOn]} onPress={() => { void hapticSelection(); setMeal(m.key); }}>
                  <Text style={[s.segText, { fontFamily: ff(paperFont.bodyMedium), color: on ? paper.text2 : paper.muted }]}>{m.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* SERVING */}
          <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold) }]}>SERVING</Text>
          <View style={s.card}>
            <View style={s.row}>
              <Text style={[s.rowLabel, { fontFamily: ff(paperFont.body) }]}>Description</Text>
              <TextInput
                value={servingDesc}
                onChangeText={(t) => setServingDesc(sanitizeTextInput(t, 24))}
                placeholder="e.g. 1 bowl"
                placeholderTextColor={paper.muted3}
                style={[s.rowInput, { fontFamily: ff(paperFont.bodyMedium) }]}
              />
            </View>
            <View style={s.rowDivider} />
            <View style={s.row}>
              <Text style={[s.rowLabel, { fontFamily: ff(paperFont.body) }]}>Weight</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <TextInput
                  value={servingWeight}
                  onChangeText={(t) => setServingWeight(cleanNum(t))}
                  placeholder="0"
                  placeholderTextColor={paper.muted3}
                  keyboardType="decimal-pad"
                  style={[s.rowInput, { fontFamily: ff(paperFont.bodyMedium), textAlign: 'right', minWidth: 40 }]}
                />
                <Text style={[s.rowUnit, { fontFamily: ff(paperFont.body) }]}>g</Text>
              </View>
            </View>
          </View>

          {/* NUTRITION PER SERVING */}
          <Text style={[s.label, { fontFamily: ff(paperFont.bodySemibold) }]}>NUTRITION PER SERVING</Text>
          <View style={s.cardTint}>
            {macroRows.map((r, i) => (
              <React.Fragment key={r.key}>
                {i > 0 ? <View style={s.rowDivider} /> : null}
                <View style={s.row}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {r.dot ? <View style={[s.dot, { backgroundColor: r.dot }]} /> : null}
                    <Text style={[s.rowLabel, { fontFamily: ff(paperFont.body) }]}>{r.label}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                    <TextInput
                      value={r.value}
                      onChangeText={(t) => r.set(cleanNum(t))}
                      placeholder="0"
                      placeholderTextColor={paper.muted3}
                      keyboardType="decimal-pad"
                      style={[s.rowInput, { fontFamily: ff(paperFont.bodySemibold), textAlign: 'right', minWidth: 44, color: paper.text2 }]}
                    />
                    <Text style={[s.rowUnit, { fontFamily: ff(paperFont.body) }]}>{r.unit}</Text>
                  </View>
                </View>
              </React.Fragment>
            ))}
          </View>
        </SmoothScrollView>

        <View style={[s.footer, { paddingBottom: Math.max(24, insets.bottom + 10) }]}>
          <TouchableOpacity
            style={[
              s.saveBtn,
              saved
                ? { backgroundColor: paper.loggedBg }
                : { backgroundColor: paper.accent, opacity: name.trim() ? 1 : 0.5 },
            ]}
            activeOpacity={0.9}
            onPress={save}
            disabled={!name.trim()}
          >
            <Text style={[s.saveText, { fontFamily: ff(paperFont.bodySemibold), color: saved ? paper.loggedText : '#fff' }]}>
              {saved ? 'Saved' : 'Save food'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 12 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, color: paper.text },

  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22 },
  photoCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: paper.trackBg, alignItems: 'center', justifyContent: 'center' },
  photoLabel: { fontSize: 13.5, color: paper.text3 },

  nameField: {
    fontSize: 26, color: paper.text, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: paper.border, marginBottom: 22,
  },

  label: { fontSize: 11, letterSpacing: 1.2, color: paper.muted2, marginBottom: 10 },

  segment: { flexDirection: 'row', backgroundColor: paper.chipBg, borderRadius: 12, padding: 4, marginBottom: 22 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  segBtnOn: { backgroundColor: paper.surface, shadowColor: '#2E2821', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 1 },
  segText: { fontSize: 12.5 },

  card: { borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 18, marginBottom: 22, overflow: 'hidden' },
  cardTint: { backgroundColor: paper.heroCard, borderRadius: 20, marginBottom: 22, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 15 },
  rowDivider: { height: 1, backgroundColor: paper.divider, marginLeft: 16 },
  rowLabel: { fontSize: 15, color: paper.text3 },
  rowInput: { fontSize: 15, color: paper.textValue, padding: 0 },
  rowUnit: { fontSize: 13, color: paper.muted },
  dot: { width: 8, height: 8, borderRadius: 4 },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider },
  saveBtn: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16 },
});
