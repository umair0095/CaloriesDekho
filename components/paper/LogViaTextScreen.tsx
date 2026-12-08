import React, { useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, TextInput, ScrollView, Platform, KeyboardAvoidingView, ActivityIndicator, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import { DailyLogService } from '../../services/dailyLogService';
import { searchFoodsForTextLogWithFallback } from '../../services/textLogFoodSearch';
import { parseTextFoodLogInput, formatAmountForDisplay } from '../../utils/parseTextFoodLog';
import { normalizeMacroRow } from '../../utils/nutritionNumbers';
import { createFoodEntryId } from '../../utils/foodEntryId';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import logger from '../../utils/logger';
import type { Food } from '../../types';
import DishCard from '../DishCard';
import { paper, paperFont, mealHues, type MealKey } from './paperTheme';
import { usePaperFonts } from './usePaperFonts';
import FoodIcon, { resolveFoodIconKey } from './FoodIcon';

type ParsedItem = { id: string; food: Food; amountGrams: number; name: string; serving: string; kcal: number; alternates: Food[] };
type Turn =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; text: string; items: ParsedItem[] };

const MEALS: { key: MealKey; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
];

function categoryIcon(cat?: string): string {
  const c = (cat ?? '').toLowerCase();
  if (c.includes('drink') || c.includes('bever')) return 'cafe-outline';
  if (c.includes('meat') || c.includes('chicken') || c.includes('seafood')) return 'restaurant-outline';
  if (c.includes('grain') || c.includes('bread') || c.includes('rice')) return 'nutrition-outline';
  return 'nutrition-outline';
}

export default function LogViaTextScreen({
  visible,
  date,
  initialMeal = 'breakfast',
  onClose,
  onLogged,
}: {
  visible: boolean;
  date: string;
  initialMeal?: MealKey;
  onClose: () => void;
  onLogged: () => void;
}) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);

  const [turns, setTurns] = useState<Turn[]>([]);
  const [compose, setCompose] = useState('');
  const [meal, setMeal] = useState<MealKey>(initialMeal);
  const [logged, setLogged] = useState(false);
  const [searching, setSearching] = useState(false);
  const [editingItem, setEditingItem] = useState<ParsedItem | null>(null);
  const [expandedAlt, setExpandedAlt] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Swap an item to one of its closest alternate matches (keeps the amount).
  const swapItem = (id: string, food: Food) => {
    void hapticSelection();
    setTurns((prev) =>
      prev.map((t) =>
        t.role === 'assistant'
          ? {
              ...t,
              items: t.items.map((i) => {
                if (i.id !== id) return i;
                const n = normalizeMacroRow(food.nutrition);
                const alts = [i.food, ...i.alternates.filter((a) => a.id !== food.id)].slice(0, 6);
                return { ...i, food, name: food.name, kcal: Math.round((n.calories * i.amountGrams) / 100), alternates: alts };
              }),
            }
          : t,
      ),
    );
    setExpandedAlt(null);
    setLogged(false);
  };

  const updateItem = (id: string, food: Food, amountGrams: number) => {
    const n = normalizeMacroRow(food.nutrition);
    setTurns((prev) =>
      prev.map((t) =>
        t.role === 'assistant'
          ? {
              ...t,
              items: t.items.map((i) =>
                i.id === id
                  ? { ...i, food, amountGrams, name: food.name, serving: `${Math.round(amountGrams)} g`, kcal: Math.round((n.calories * amountGrams) / 100) }
                  : i,
              ),
            }
          : t,
      ),
    );
    setLogged(false);
  };

  const items = useMemo(
    () => turns.flatMap((t) => (t.role === 'assistant' ? t.items : [])),
    [turns],
  );

  const scrollDown = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);

  // Real parsing: split the text into segments, search the food DB for each,
  // and surface the best match as an editable/removable item card.
  const send = async () => {
    const text = compose.trim();
    if (!text || searching) return;
    void hapticSelection();
    Keyboard.dismiss();
    setCompose('');
    setLogged(false);
    setTurns((prev) => [...prev, { id: createFoodEntryId(), role: 'user', text }]);
    scrollDown();

    setSearching(true);
    try {
      const segments = parseTextFoodLogInput(text);
      const found: ParsedItem[] = [];
      for (const seg of segments) {
        const { matches } = await searchFoodsForTextLogWithFallback(seg.query, 15, 8);
        const food = matches[0];
        if (!food) continue;
        const n = normalizeMacroRow(food.nutrition);
        found.push({
          id: createFoodEntryId(),
          food,
          amountGrams: seg.amountGrams,
          name: food.name,
          serving: formatAmountForDisplay(seg),
          kcal: Math.round((n.calories * seg.amountGrams) / 100),
          alternates: matches.slice(1, 6),
        });
      }
      const reply =
        found.length === 0
          ? "Couldn't find those in the database — try different wording."
          : `Found ${found.length} item${found.length === 1 ? '' : 's'} — take a look:`;
      setTurns((prev) => [...prev, { id: createFoodEntryId(), role: 'assistant', text: reply, items: found }]);
      scrollDown();
    } catch (e) {
      logger.error('LogViaText parse:', e);
      setTurns((prev) => [...prev, { id: createFoodEntryId(), role: 'assistant', text: 'Search failed — please try again.', items: [] }]);
    } finally {
      setSearching(false);
    }
  };

  const removeItem = (id: string) => {
    void hapticSelection();
    setTurns((prev) =>
      prev.map((t) => (t.role === 'assistant' ? { ...t, items: t.items.filter((i) => i.id !== id) } : t)),
    );
    setLogged(false);
  };

  const logBatch = async () => {
    if (items.length === 0) return;
    void hapticMedium();
    try {
      for (const it of items) {
        await DailyLogService.addFoodEntry({
          id: createFoodEntryId(),
          foodId: it.food.id || it.food.name,
          food: it.food,
          amount: it.amountGrams,
          meal,
          date,
        });
      }
      setLogged(true);
      // Close first, then notify — so the parent's tab switch happens after this
      // modal has dismissed (a switch mid-dismiss orphans the modal + blocks taps).
      setTimeout(() => { onClose(); onLogged(); }, 700);
    } catch (e) {
      logger.error('LogViaText batch:', e);
    }
  };

  const accent = paper.accent;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen" statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: paper.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity style={s.closeBtn} onPress={onClose} accessibilityLabel="Close">
            <Icon name="close" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Log via text</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12, gap: 14 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {turns.length === 0 && !searching ? (
            <Text style={[s.hint, { fontFamily: ff(paperFont.body) }]}>
              Describe everything you ate in one message — e.g. “200g chicken, 2 rotis, and a black coffee.”
            </Text>
          ) : null}

          {turns.map((t) =>
            t.role === 'user' ? (
              <View key={t.id} style={[s.userBubble, { backgroundColor: accent }]}>
                <Text style={[s.userText, { fontFamily: ff(paperFont.body) }]}>{t.text}</Text>
              </View>
            ) : (
              <View key={t.id} style={s.assistantTurn}>
                <View style={s.replyBubble}>
                  <Text style={[s.replyText, { fontFamily: ff(paperFont.body) }]}>{t.text}</Text>
                </View>
                {t.items.map((it) => (
                  <View key={it.id} style={{ gap: 6 }}>
                    <TouchableOpacity
                      style={s.itemCard}
                      activeOpacity={0.7}
                      onPress={() => { void hapticSelection(); setEditingItem(it); }}
                      accessibilityLabel={`Open ${it.name}`}
                    >
                      <View style={s.itemIcon}>
                        <FoodIcon iconKey={resolveFoodIconKey(it.food.name, it.food.category)} size={18} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[s.itemName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{it.name}</Text>
                        <Text style={[s.itemMeta, { fontFamily: ff(paperFont.body) }]}>{it.serving} · {it.kcal} kcal</Text>
                      </View>
                      <TouchableOpacity style={s.removeBtn} onPress={() => removeItem(it.id)} accessibilityLabel="Remove item">
                        <Icon name="remove" size={16} color={paper.muted2} />
                      </TouchableOpacity>
                    </TouchableOpacity>

                    {it.alternates.length > 0 ? (
                      <>
                        <TouchableOpacity
                          style={s.altToggle}
                          onPress={() => { void hapticSelection(); setExpandedAlt((id) => (id === it.id ? null : it.id)); }}
                        >
                          <Icon name={expandedAlt === it.id ? 'chevron-up' : 'swap-horizontal-outline'} size={13} color={accent} />
                          <Text style={[s.altToggleText, { fontFamily: ff(paperFont.bodySemibold), color: accent }]}>
                            {expandedAlt === it.id ? 'Hide matches' : `Not right? ${it.alternates.length} other match${it.alternates.length === 1 ? '' : 'es'}`}
                          </Text>
                        </TouchableOpacity>
                        {expandedAlt === it.id
                          ? it.alternates.map((alt) => {
                              const kc = Math.round((normalizeMacroRow(alt.nutrition).calories * it.amountGrams) / 100);
                              return (
                                <TouchableOpacity key={alt.id} style={s.altRow} activeOpacity={0.7} onPress={() => swapItem(it.id, alt)}>
                                  <Text style={[s.altName, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{alt.name}</Text>
                                  <Text style={[s.altKcal, { fontFamily: ff(paperFont.body) }]}>{kc} kcal</Text>
                                </TouchableOpacity>
                              );
                            })
                          : null}
                      </>
                    ) : null}
                  </View>
                ))}
              </View>
            ),
          )}

          {searching ? (
            <View style={[s.assistantTurn, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <ActivityIndicator size="small" color={accent} />
              <Text style={[s.replyText, { fontFamily: ff(paperFont.body) }]}>Finding your foods…</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom bar */}
        <View style={[s.bottomBar, { paddingBottom: Math.max(14, insets.bottom + 8) }]}>
          <View style={s.mealSegment}>
            {MEALS.map((m) => {
              const on = meal === m.key;
              return (
                <TouchableOpacity key={m.key} style={[s.mealSeg, on && s.mealSegOn]} onPress={() => { void hapticSelection(); setMeal(m.key); }}>
                  <Text style={[s.mealSegText, { fontFamily: ff(paperFont.bodySemibold), color: on ? accent : paper.muted }]}>{m.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={s.composeRow}>
            <TextInput
              value={compose}
              onChangeText={setCompose}
              placeholder="Add more, or edit your description…"
              placeholderTextColor={paper.muted3}
              style={[s.composeInput, { fontFamily: ff(paperFont.body) }]}
              onSubmitEditing={() => void send()}
              returnKeyType="send"
              multiline
            />
            <TouchableOpacity style={[s.sendBtn, { backgroundColor: accent, opacity: searching ? 0.5 : 1 }]} onPress={() => void send()} disabled={searching} accessibilityLabel="Send">
              <Icon name="arrow-up" size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.9}
            disabled={items.length === 0}
            onPress={() => void logBatch()}
            style={[
              s.logBtn,
              logged ? { backgroundColor: paper.loggedBg } : { backgroundColor: accent, shadowColor: accent, opacity: items.length === 0 ? 0.5 : 1 },
            ]}
          >
            <Text style={[s.logText, { fontFamily: ff(paperFont.bodySemibold), color: logged ? paper.loggedText : '#fff' }]}>
              {logged ? 'Logged' : `Log ${items.length} item${items.length === 1 ? '' : 's'} to ${MEALS.find((m) => m.key === meal)?.label}`}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {editingItem ? (
        <DishCard
          food={editingItem.food}
          initialAmountGrams={editingItem.amountGrams}
          initialMeal={meal}
          hideMealSelection
          ctaLabel="Apply"
          onAddToLog={async (payload) => {
            updateItem(editingItem.id, payload.food, payload.amountGrams);
          }}
          onClose={() => setEditingItem(null)}
        />
      ) : null}
    </Modal>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 10 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, color: paper.text },

  hint: { fontSize: 14, lineHeight: 21, color: paper.muted, textAlign: 'center', marginTop: 40, paddingHorizontal: 12 },

  userBubble: { alignSelf: 'flex-end', maxWidth: '82%', borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 15, paddingVertical: 12 },
  userText: { fontSize: 14.5, lineHeight: 21, color: '#fff' },

  assistantTurn: { alignSelf: 'stretch', gap: 8 },
  replyBubble: { alignSelf: 'flex-start', maxWidth: '92%', backgroundColor: paper.heroCard, borderRadius: 18, borderTopLeftRadius: 4, paddingHorizontal: 15, paddingVertical: 12 },
  replyText: { fontSize: 14, color: paper.textSecondary },
  itemCard: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 16, paddingHorizontal: 13, paddingVertical: 11,
  },
  itemIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  itemName: { fontSize: 14, color: paper.text2 },
  itemMeta: { fontSize: 12, color: paper.muted, marginTop: 1 },
  removeBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  altToggle: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 4, paddingVertical: 2 },
  altToggleText: { fontSize: 12.5 },
  altRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: paper.chipBg, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10, marginLeft: 8,
  },
  altName: { flex: 1, fontSize: 13.5, color: paper.text3, marginRight: 8 },
  altKcal: { fontSize: 12, color: paper.muted },

  bottomBar: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.surface, gap: 12 },
  mealSegment: { flexDirection: 'row', backgroundColor: paper.chipBg, borderRadius: 14, padding: 5 },
  mealSeg: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
  mealSegOn: { backgroundColor: paper.surface, shadowColor: '#2E2821', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 1 },
  mealSegText: { fontSize: 13 },

  composeRow: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: paper.chipBg, borderRadius: 16, paddingLeft: 16, paddingRight: 6, paddingVertical: 6 },
  composeInput: { flex: 1, fontSize: 14, color: paper.text3, paddingVertical: 6, maxHeight: 96 },
  sendBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  logBtn: {
    height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.28, shadowRadius: 20, elevation: 5,
  },
  logText: { fontSize: 15 },
});
