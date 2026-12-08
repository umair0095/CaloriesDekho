import React, { useMemo, useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
  Platform,
  Modal,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { Food } from '../types';
import Icon from './Icon';
import KeyboardEnterAccessory from './KeyboardEnterAccessory';
import SmoothScrollView from './ui/SmoothScrollView';
import { radius, spacing } from '../styles/tokens';
import { hapticLight, hapticMedium } from '../utils/haptics';
import { normalizeMacroRow, formatMacroGrams } from '../utils/nutritionNumbers';
import { formatAmountForDisplay } from '../utils/parseTextFoodLog';
import {
  createDishScreenChromeStyles,
  DishScreenDualFooter,
  DishScreenHeader,
  DishScreenMealStrip,
  type DishMealKey,
} from './dish/DishScreenChrome';

const TEXT_LOG_INPUT_ACCESSORY_ID = 'text-log-multiline-accessory';

export type TextLogMealKey = DishMealKey;

export interface TextLogPreviewLine {
  id: string;
  food: Food | null;
  amountGrams: number;
  nameQuery: string;
  status: 'ok' | 'not_found' | 'suggest';
  /** Shown when status === 'suggest' (no exact hit, similar foods from DB). */
  suggestions?: Food[];
  /**
   * Alternate matches for the *same* user query when status === 'ok'.
   * Lets the user swap to a different match while keeping the gram amount.
   */
  alternates?: Food[];
  /** Original numeric amount the user typed (e.g. 1, 2, 1.5). */
  displayAmount?: number;
  /** Original unit the user typed (e.g. "tbsp", "cup", "ml"). */
  displayUnit?: string;
}

function isManualFood(entryFood: Food) {
  return (
    entryFood.category === 'Manual' ||
    (Array.isArray(entryFood.tags) && entryFood.tags.includes('manual'))
  );
}

interface TextLogScreenProps {
  visible: boolean;
  onClose: () => void;
  phase: 'input' | 'review';
  onPhaseChange: (phase: 'input' | 'review') => void;
  selectedMeal: TextLogMealKey;
  onMealChange: (meal: TextLogMealKey) => void;
  rawInput: string;
  onRawInputChange: (text: string) => void;
  lines: TextLogPreviewLine[];
  onRemoveLine: (id: string) => void;
  onEditLine: (line: TextLogPreviewLine) => void;
  onPickSuggestion: (lineId: string, food: Food) => void;
  onPickAlternate?: (lineId: string, food: Food) => void;
  onParseAndSearch: () => void;
  searching: boolean;
  onConfirmLog: () => Promise<void>;
  confirming: boolean;
}

export default function TextLogScreen({
  visible,
  onClose,
  phase,
  onPhaseChange,
  selectedMeal,
  onMealChange,
  rawInput,
  onRawInputChange,
  lines,
  onRemoveLine,
  onEditLine,
  onPickSuggestion,
  onPickAlternate,
  onParseAndSearch,
  searching,
  onConfirmLog,
  confirming,
}: TextLogScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors, commonStyles } = useTheme();
  const chrome = useMemo(() => createDishScreenChromeStyles(colors), [colors]);
  // The KeyboardAvoidingView sits below the header; its vertical offset must
  // equal the header's measured height (incl. top inset) or iOS under-pads and
  // the keyboard covers the input.
  const [headerHeight, setHeaderHeight] = useState(0);

  const dismissKeyboard = () => {
    void hapticLight();
    Keyboard.dismiss();
  };

  const canConfirm =
    lines.length > 0 && lines.every((l) => l.status === 'ok' && l.food != null) && !confirming;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    void hapticMedium();
    try {
      await onConfirmLog();
    } catch {
      /* parent shows alert */
    }
  };

  const mealTotals = useMemo(() => {
    const okLines = lines.filter((l) => l.status === 'ok' && l.food != null);
    let kcal = 0, protein = 0, carbs = 0, fat = 0;
    for (const l of okLines) {
      const n = normalizeMacroRow(l.food!.nutrition);
      const r = l.amountGrams / 100;
      kcal += n.calories * r;
      protein += n.protein * r;
      carbs += n.carbs * r;
      fat += n.fat * r;
    }
    return { kcal, protein, carbs, fat, count: okLines.length };
  }, [lines]);

  const mealStrip = (
    <DishScreenMealStrip
      title="Meal"
      selectedMeal={selectedMeal}
      onMealChange={onMealChange}
      style={{ marginBottom: spacing.sm2 }}
    />
  );

  const handleFindFoods = useCallback(() => {
    void hapticMedium();
    onParseAndSearch();
  }, [onParseAndSearch]);

  // Meal options only appear in the review phase (alongside the matched foods),
  // so they don't crowd the text box above the keyboard while typing.
  const renderFooterDock = (showMeal: boolean) => (
    <View style={[styles.footerDock, { backgroundColor: colors.card, paddingBottom: insets.bottom }]}>
      {showMeal ? <View style={styles.footerMeal}>{mealStrip}</View> : null}
      <DishScreenDualFooter
        cancelLabel="Cancel"
        primaryLabel={phase === 'input' ? 'Find Foods' : 'Log Meal'}
        onCancel={onClose}
        onPrimary={phase === 'input' ? handleFindFoods : () => void handleConfirm()}
        primaryDisabled={phase === 'input' ? searching || !rawInput.trim() : !canConfirm}
        primaryLoading={phase === 'input' ? searching : confirming}
        bottomInset={0}
      />
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      {...(Platform.OS === 'ios' ? { presentationStyle: 'fullScreen' as const } : {})}
      onRequestClose={() => {
        void hapticLight();
        onClose();
      }}
    >
      <View style={[chrome.screen, styles.root]}>
        <View
          style={[styles.headerWrap, { paddingTop: insets.top }]}
          onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        >
          <DishScreenHeader
            title={phase === 'input' ? 'Log With Text' : 'Review Meal'}
            subtitle={
              phase === 'input' ? 'Separate foods with + — weights optional.' : undefined
            }
            onBack={onClose}
          />
        </View>

        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
        >
          {phase === 'input' ? (
            <View style={styles.phase}>
              <View style={styles.inputMain}>
                <View style={[chrome.fieldCard, styles.inputCard]}>
                  <View style={[styles.ingredientInfoBar, { borderBottomColor: colors.divider, backgroundColor: colors.primaryMuted }]}>
                  <View style={[styles.ingredientInfoIconWrap, { backgroundColor: colors.primary + '22' }]}>
                    <Icon name="list-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={styles.ingredientInfoTextCol}>
                    <Text style={[chrome.serifSectionTitle, { fontSize: 16, marginBottom: 4 }]}>What did you eat?</Text>
                    <Text style={[styles.ingredientInfoBody, { color: colors.textSecondary }]}>
                      Type each dish with its weight and separate multiple dishes using +. Each item is matched to foods in our database.
                    </Text>
                  </View>
                  </View>
                  <TextInput
                    style={[styles.textLogInput, { color: colors.text }]}
                    placeholder="e.g. 200g chicken + 150g rice + 100g dal"
                    placeholderTextColor={colors.textLight}
                    value={rawInput}
                    onChangeText={onRawInputChange}
                    multiline
                    scrollEnabled
                    textAlignVertical="top"
                    submitBehavior="blurAndSubmit"
                    enterKeyHint="done"
                    blurOnSubmit={true}
                    inputAccessoryViewID={Platform.OS === 'ios' ? TEXT_LOG_INPUT_ACCESSORY_ID : undefined}
                  />
                </View>
                <KeyboardEnterAccessory
                  nativeID={TEXT_LOG_INPUT_ACCESSORY_ID}
                  onPress={dismissKeyboard}
                />
              </View>
              {renderFooterDock(false)}
            </View>
          ) : (
            <View style={styles.phase}>
            <SmoothScrollView
              style={styles.reviewScroll}
              contentContainerStyle={styles.reviewScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Meal total summary card */}
              {mealTotals.count > 0 && (
                <View
                  style={[
                    chrome.fieldCard,
                    {
                      backgroundColor: colors.text,
                      borderColor: 'rgba(255,255,255,0.14)',
                      padding: 18,
                      marginBottom: 16,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 6 }}>
                    <Icon name="restaurant" size={14} color="rgba(255,255,255,0.7)" />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.7)', letterSpacing: 0.6 }}>
                      {`Meal total · ${mealTotals.count} ${mealTotals.count === 1 ? 'item' : 'items'}`}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 14 }}>
                    <Text style={{ fontSize: 34, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 }}>
                      {Math.round(mealTotals.kcal)}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: 'rgba(255,255,255,0.65)', marginLeft: 6 }}>
                      kcal
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    {[
                      { label: 'Protein', value: mealTotals.protein, color: 'rgba(147,197,253,1)' },
                      { label: 'Carbs', value: mealTotals.carbs, color: 'rgba(253,230,138,1)' },
                      { label: 'Fat', value: mealTotals.fat, color: 'rgba(252,165,165,1)' },
                    ].map((macro) => (
                      <View key={macro.label} style={{ alignItems: 'center', flex: 1 }}>
                        <Text style={{ fontSize: 17, fontWeight: '800', color: macro.color }}>
                          {formatMacroGrams(macro.value)}g
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>
                          {macro.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Per-item breakdown */}
              <View style={[chrome.fieldCard, { overflow: 'hidden', marginBottom: 4 }]}>
                <View
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.divider,
                    backgroundColor: colors.backgroundAlt,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.8 }}>
                    BREAKDOWN
                  </Text>
                </View>

                {lines.map((line, idx) => (
                  <View
                    key={line.id}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                      },
                      idx < lines.length - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: colors.divider,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      {line.status === 'ok' && line.food ? (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success, flexShrink: 0 }} />
                            <Text
                              style={[commonStyles.text, { fontWeight: '700', fontSize: 14, color: colors.text, flex: 1 }]}
                              numberOfLines={1}
                            >
                              {line.food.name?.trim() || 'Food'}
                            </Text>
                          </View>
                          <Text style={[commonStyles.textSmall, { fontSize: 12, color: colors.textSecondary, marginLeft: 12 }]}>
                            {(() => {
                              const n = normalizeMacroRow(line.food.nutrition);
                              const r = line.amountGrams / 100;
                              const kcal = Math.round(n.calories * r);
                              const p = n.protein * r;
                              const c = n.carbs * r;
                              const f = n.fat * r;
                              const prefix = isManualFood(line.food)
                                ? ''
                                : `${formatAmountForDisplay({
                                    amountGrams: line.amountGrams,
                                    displayAmount: line.displayAmount,
                                    displayUnit: line.displayUnit,
                                  })} \u00B7 `;
                              return `${prefix}${kcal} kcal \u00B7 P ${formatMacroGrams(p)}g \u00B7 C ${formatMacroGrams(c)}g \u00B7 F ${formatMacroGrams(f)}g`;
                            })()}
                          </Text>
                          {/* Alternate matches for the same query — picking one swaps but keeps the gram amount */}
                          {onPickAlternate && line.alternates && line.alternates.length > 0 ? (
                            <View style={{ marginTop: 10, marginLeft: 12 }}>
                              <Text
                                style={[
                                  commonStyles.textSmall,
                                  { fontSize: 11, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 },
                                ]}
                              >
                                Other matches for &ldquo;{line.nameQuery}&rdquo;
                              </Text>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {line.alternates.slice(0, 6).map((alt) => (
                                  <TouchableOpacity
                                    key={alt.id}
                                    onPress={() => {
                                      void hapticLight();
                                      onPickAlternate(line.id, alt);
                                    }}
                                    activeOpacity={0.85}
                                    style={{
                                      maxWidth: '100%',
                                      paddingVertical: 6,
                                      paddingHorizontal: 10,
                                      borderRadius: radius.sm,
                                      backgroundColor: colors.surfaceElevated,
                                      borderWidth: 1,
                                      borderColor: colors.divider,
                                    }}
                                  >
                                    <Text
                                      style={[commonStyles.textSmall, { fontWeight: '600', color: colors.text, fontSize: 11.5 }]}
                                      numberOfLines={2}
                                    >
                                      {alt.name?.trim() || 'Food'}
                                    </Text>
                                  </TouchableOpacity>
                                ))}
                              </View>
                            </View>
                          ) : null}
                        </>
                      ) : line.status === 'suggest' && line.suggestions && line.suggestions.length > 0 ? (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warning, flexShrink: 0 }} />
                            <Text style={[commonStyles.text, { fontWeight: '700', fontSize: 14, color: colors.warning }]}>
                              No exact match
                            </Text>
                          </View>
                          <Text style={[commonStyles.textSmall, { fontSize: 12, color: colors.textLight, marginLeft: 12, marginBottom: 8 }]}>
                            &ldquo;{line.nameQuery}&rdquo;
                          </Text>
                          <Text
                            style={[
                              commonStyles.textSmall,
                              { fontSize: 11, fontWeight: '700', color: colors.textSecondary, marginLeft: 12, marginBottom: 6 },
                            ]}
                          >
                            Did you mean?
                          </Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginLeft: 12 }}>
                            {line.suggestions.slice(0, 6).map((food) => (
                              <TouchableOpacity
                                key={food.id}
                                onPress={() => {
                                  void hapticLight();
                                  onPickSuggestion(line.id, food);
                                }}
                                activeOpacity={0.85}
                                style={{
                                  maxWidth: '100%',
                                  paddingVertical: 7,
                                  paddingHorizontal: 12,
                                  borderRadius: radius.sm,
                                  backgroundColor: colors.primaryMuted,
                                  borderWidth: 1,
                                  borderColor: colors.primary + '35',
                                }}
                              >
                                <Text
                                  style={[commonStyles.textSmall, { fontWeight: '600', color: colors.primary, fontSize: 12 }]}
                                  numberOfLines={2}
                                >
                                  {food.name?.trim() || 'Food'}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </>
                      ) : (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.error, flexShrink: 0 }} />
                            <Text style={[commonStyles.text, { fontWeight: '700', fontSize: 14, color: colors.error }]}>
                              No match found
                            </Text>
                          </View>
                          <Text style={[commonStyles.textSmall, { fontSize: 12, color: colors.textLight, marginLeft: 12 }]}>
                            &ldquo;{line.nameQuery}&rdquo; &mdash; edit text and search again
                          </Text>
                        </>
                      )}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                      {line.status === 'ok' && line.food ? (
                        <TouchableOpacity
                          style={[styles.iconBtn, { backgroundColor: colors.secondaryMuted }]}
                          onPress={() => {
                            void hapticLight();
                            onEditLine(line);
                          }}
                        >
                          <Icon name="create-outline" size={12} color={colors.secondary} />
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        style={[styles.iconBtn, { backgroundColor: colors.errorMuted }]}
                        onPress={() => {
                          void hapticMedium();
                          onRemoveLine(line.id);
                        }}
                      >
                        <Icon name="trash-outline" size={12} color={colors.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => {
                  void hapticLight();
                  onPhaseChange('input');
                }}
                style={{ marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Icon name="arrow-back" size={13} color={colors.primary} />
                <Text style={[commonStyles.textSmall, { color: colors.primary, fontWeight: '700' }]}>Edit Text</Text>
              </TouchableOpacity>
            </SmoothScrollView>
            {renderFooterDock(true)}
            </View>
          )}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
  },
  headerWrap: {
    flexShrink: 0,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  phase: {
    flex: 1,
    minHeight: 0,
  },
  inputMain: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm2,
    paddingBottom: spacing.sm,
  },
  inputCard: {
    overflow: 'hidden',
  },
  reviewScroll: {
    flex: 1,
    minHeight: 0,
  },
  reviewScrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm2,
    paddingBottom: spacing.lg,
    flexGrow: 1,
  },
  footerDock: {
    flexShrink: 0,
  },
  footerMeal: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm2,
  },
  ingredientInfoBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  ingredientInfoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingredientInfoTextCol: {
    flex: 1,
    minWidth: 0,
  },
  ingredientInfoTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  ingredientInfoBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  textLogInput: {
    minHeight: 130,
    maxHeight: 220,
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    fontSize: 16,
    lineHeight: 24,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
