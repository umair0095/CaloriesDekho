import React, { useMemo, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Pressable } from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { DraxView, DraxList } from 'react-native-drax';
import Icon from '../Icon';
import { useTheme } from '../../theme/useTheme';
import { radius, elevation } from '../../styles/tokens';
import type { ThemeColors } from '../../theme/themes';
import { FoodEntry } from '../../types';
import { hapticLight, hapticMedium, hapticSelection } from '../../utils/haptics';
import { normalizeMacroRow, formatMacroGrams } from '../../utils/nutritionNumbers';

type MealKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';

interface MealCardProps {
  sectionMeal: MealKey;
  title: string;
  entries: FoodEntry[];
  totalCalories: number;
  totalProtein?: number;
  totalCarbs?: number;
  totalFats?: number;
  onAddFood: () => void;
  onQuickAdd: (meal: MealKey) => void;
  onEditEntry: (entry: FoodEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onCopyFromYesterday?: (meal: MealKey, opts?: { silent?: boolean }) => void;
  isExpanded?: boolean;
  onToggleExpanded?: (expanded: boolean) => void;
  dragEnabled?: boolean;
  onReorderMealEntries?: (meal: MealKey, ordered: FoodEntry[]) => void;
  onReceiveEntryFromOtherMeal?: (entryId: string, fromMeal: MealKey, toMeal: MealKey) => void;
  /** Softer diary card layout; header uses standard kcal / macro summary. */
  diaryStyle?: boolean;
}

type MealMeta = { icon: string; iconBg: string; tint: string; quickBg: string };

const MEAL_META_LIGHT: Record<MealKey, MealMeta> = {
  breakfast: { icon: 'cafe-outline', iconBg: '#FFF3CC', tint: '#C58A00', quickBg: '#C58A00' },
  lunch: { icon: 'restaurant-outline', iconBg: '#E6F3FF', tint: '#2E7D5B', quickBg: '#2E7D5B' },
  snack: { icon: 'ice-cream-outline', iconBg: '#FFE0E0', tint: '#C23B3B', quickBg: '#C23B3B' },
  dinner: { icon: 'moon-outline', iconBg: '#E3ECFF', tint: '#1F4DA3', quickBg: '#1F4DA3' },
};

function getMealMeta(meal: MealKey, isDark: boolean, colors: ThemeColors): MealMeta {
  const base = MEAL_META_LIGHT[meal];
  if (!isDark) return base;
  const darkIconBg: Record<MealKey, string> = {
    breakfast: colors.warningMuted,
    lunch: colors.primaryMuted,
    snack: colors.errorMuted,
    dinner: colors.infoMuted,
  };
  return { ...base, iconBg: darkIconBg[meal] };
}

const DOUBLE_TAP_MS = 300;

function isFoodEntryDragPayload(payload: unknown): payload is { item: FoodEntry } {
  return (
    !!payload &&
    typeof payload === 'object' &&
    'item' in payload &&
    !!(payload as { item: FoodEntry }).item &&
    typeof (payload as { item: FoodEntry }).item.id === 'string'
  );
}

function shouldShowEntryAmount(entry: FoodEntry): boolean {
  const isManual =
    entry.food.category === 'Manual' ||
    entry.food.tags?.includes('manual');

  if (!isManual) return true;
  return typeof entry.food.servingSize === 'number' && entry.food.servingSize > 0;
}

/** "2 servings" / "1.5 cup" when the entry was logged by serving, else null. */
function formatServingAmount(entry: FoodEntry): string | null {
  if (typeof entry.servingCount !== 'number' || entry.servingCount <= 0) return null;
  const count = entry.servingCount;
  const countStr = count % 1 === 0 ? String(count) : count.toFixed(1);
  const label = entry.servingLabel?.trim() || 'serving';
  const plural = label === 'serving' && count !== 1 ? 'servings' : label;
  return `${countStr} ${plural}`;
}

/** The leading amount label for an entry row (serving takes priority over grams). */
function entryAmountPrefix(entry: FoodEntry): string | null {
  const serving = formatServingAmount(entry);
  if (serving) return serving;
  if (shouldShowEntryAmount(entry)) return `${Math.round(entry.amount)}g`;
  return null;
}

type MealCardStyles = ReturnType<typeof createMealCardStyles>;

function createMealCardStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      marginHorizontal: 20,
      marginVertical: 5,
      backgroundColor: colors.card,
      borderRadius: radius.card,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 12,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.divider,
      ...elevation.medium,
      shadowColor: colors.shadow,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingTop: 12,
      paddingBottom: 10,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceElevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.divider,
    },
    headerCollapsedOnly: {
      paddingBottom: 12,
    },
    iconWrap: {
      width: 38,
      height: 38,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
      letterSpacing: -0.1,
    },
    subtitle: {
      fontSize: 11,
      color: colors.textLight,
      marginTop: 2,
    },
    chevronWrap: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    entriesBox: {
      alignSelf: 'stretch',
      width: '100%',
      marginTop: 8,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      overflow: 'hidden',
      paddingHorizontal: 10,
      paddingVertical: 2,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    entriesBoxDropOnly: {
      minHeight: 92,
    },
    entryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
    },
    entryRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    dragHandleHit: {
      paddingRight: 8,
      paddingVertical: 4,
      justifyContent: 'center',
    },
    // The original row left behind while its copy is being dragged.
    entryDragging: {
      opacity: 0.25,
    },
    // The floating copy that follows the finger — lifts out as a solid card.
    entryHoverPop: {
      backgroundColor: colors.card,
      borderRadius: radius.md,
      paddingHorizontal: 12,
      borderWidth: 1.5,
      borderColor: colors.primary,
      transform: [{ scale: 1.04 }],
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.22,
      shadowRadius: 16,
      elevation: 12,
    },
    entryReleased: {
      opacity: 1,
    },
    entryName: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
    },
    entrySub: {
      marginTop: 2,
      fontSize: 11,
      color: colors.textLight,
    },
    iconBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyRow: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 28,
      minHeight: 88,
      backgroundColor: 'transparent',
      borderRadius: 0,
    },
    emptyRowPressed: {
      opacity: 0.92,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 12,
    },
    copyHint: {
      color: colors.textMuted,
      fontSize: 10,
      marginTop: 4,
      fontStyle: 'italic',
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 0,
      paddingTop: 10,
      paddingBottom: 0,
    },
    actionBtn: {
      flex: 1,
      minHeight: 40,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
    },
    actionBtnText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '600',
    },
    diaryCard: {
      marginHorizontal: 16,
      marginVertical: 6,
      borderRadius: radius.xl,
      paddingHorizontal: 14,
      paddingVertical: 14,
    },
    diaryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 0,
      paddingTop: 0,
      paddingBottom: 0,
      borderRadius: 0,
      backgroundColor: 'transparent',
      borderWidth: 0,
    },
    diaryIconWrap: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}

function MealSummaryBlock({
  title,
  totalCalories,
  entriesCount,
  totalProtein,
  totalCarbs,
  totalFats,
  styles,
  colors,
}: {
  title: string;
  totalCalories: number;
  entriesCount: number;
  totalProtein: number;
  totalCarbs: number;
  totalFats: number;
  styles: MealCardStyles;
  colors: ThemeColors;
}) {
  return (
    <View style={{ flex: 1, marginLeft: 12 }}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>
        {Math.round(totalCalories)} kcal · {entriesCount} item{entriesCount !== 1 ? 's' : ''}
      </Text>
      {entriesCount > 0 ? (
        <Text style={[styles.subtitle, { marginTop: 2, color: colors.textSecondary }]}>
          P {Math.round(totalProtein)}g · C {Math.round(totalCarbs)}g · F {Math.round(totalFats)}g
        </Text>
      ) : null}
    </View>
  );
}

function DoubleTapEmptyRow({
  mealKey,
  onCopyFromYesterday,
  styles,
  colors,
}: {
  mealKey: MealKey;
  onCopyFromYesterday?: (meal: MealKey, opts?: { silent?: boolean }) => void;
  styles: MealCardStyles;
  colors: ThemeColors;
}) {
  const [triggered, setTriggered] = React.useState(false);
  const lastPressAt = React.useRef(0);

  const onPress = () => {
    if (!onCopyFromYesterday || triggered) return;
    const now = Date.now();
    if (now - lastPressAt.current < DOUBLE_TAP_MS) {
      lastPressAt.current = 0;
      setTriggered(true);
      void hapticMedium();
      onCopyFromYesterday(mealKey, { silent: true });
      setTimeout(() => setTriggered(false), 2000);
    } else {
      lastPressAt.current = now;
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.emptyRow, pressed && styles.emptyRowPressed]}
      onPress={onPress}
      disabled={!onCopyFromYesterday}
    >
      <Text style={styles.emptyText}>{triggered ? '✓ Yesterday\'s meal copied!' : 'No items logged yet'}</Text>
      {!triggered && (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
          <Icon name="restaurant-outline" size={14} color={colors.textLight} />
        </View>
      )}
      {onCopyFromYesterday && !triggered && (
        <Text style={styles.copyHint}>Double-tap to copy yesterday's meal</Text>
      )}
    </Pressable>
  );
}

function EntryRowContent({
  entry,
  onEditEntry,
  onDeleteEntry,
  isLast,
  styles,
  colors,
}: {
  entry: FoodEntry;
  onEditEntry: (entry: FoodEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  isLast: boolean;
  styles: MealCardStyles;
  colors: ThemeColors;
}) {
  return (
    <View style={[styles.entryRow, !isLast && styles.entryRowBorder]}>
      <View style={styles.dragHandleHit} accessibilityLabel="Hold row to reorder or move to another meal">
        <Icon name="menu-outline" size={18} color={colors.textMuted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.entryName}>{entry.food.name?.trim() || 'Food Item'}</Text>
        <Text style={styles.entrySub}>
          {(() => {
            const n = normalizeMacroRow(entry.food.nutrition);
            const r = entry.amount / 100;
            const kcal = Math.round(n.calories * r);
            const p = n.protein * r;
            const c = n.carbs * r;
            const f = n.fat * r;
            const macros = `${kcal} kcal · P ${formatMacroGrams(p)}g · C ${formatMacroGrams(c)}g · F ${formatMacroGrams(f)}g`;
            const prefix = entryAmountPrefix(entry);
            return prefix ? `${prefix} · ${macros}` : macros;
          })()}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.secondaryMuted }]}
          onPress={() => {
            void hapticLight();
            onEditEntry(entry);
          }}
        >
          <Icon name="create-outline" size={12} color={colors.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.errorMuted }]}
          onPress={() => {
            void hapticMedium();
            onDeleteEntry(entry.id);
          }}
        >
          <Icon name="trash-outline" size={12} color={colors.error} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function MealCard({
  sectionMeal,
  title,
  entries,
  totalCalories,
  totalProtein = 0,
  totalCarbs = 0,
  totalFats = 0,
  onAddFood,
  onQuickAdd,
  onEditEntry,
  onDeleteEntry,
  onCopyFromYesterday,
  isExpanded,
  onToggleExpanded,
  dragEnabled = false,
  onReorderMealEntries,
  onReceiveEntryFromOtherMeal,
  diaryStyle = false,
}: MealCardProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createMealCardStyles(colors), [colors]);
  const meta = useMemo(() => getMealMeta(sectionMeal, isDark, colors), [sectionMeal, isDark, colors]);

  const [localExpanded, setLocalExpanded] = React.useState(true);
  const expanded = isExpanded ?? localExpanded;

  const toggle = () => {
    const next = !expanded;
    if (typeof isExpanded === 'boolean') onToggleExpanded?.(next);
    else {
      setLocalExpanded(next);
      onToggleExpanded?.(next);
    }
  };

  const acceptsExternalFoodDrag = useCallback(
    (payload: unknown) => {
      if (!onReceiveEntryFromOtherMeal) return false;
      if (!isFoodEntryDragPayload(payload)) return false;
      return payload.item.meal !== sectionMeal;
    },
    [onReceiveEntryFromOtherMeal, sectionMeal],
  );

  const onExternalDrop = useCallback(
    ({ dragged }: { dragged: { payload: unknown } }) => {
      if (!onReceiveEntryFromOtherMeal || !isFoodEntryDragPayload(dragged.payload)) return;
      const item = dragged.payload.item;
      if (item.meal === sectionMeal) return;
      onReceiveEntryFromOtherMeal(item.id, item.meal as MealKey, sectionMeal);
    },
    [onReceiveEntryFromOtherMeal, sectionMeal],
  );

  const renderStaticEntryRows = () =>
    entries.map((entry, idx) => (
      <View
        style={[styles.entryRow, idx < entries.length - 1 && styles.entryRowBorder]}
        key={entry.id}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.entryName}>{entry.food.name?.trim() || 'Food Item'}</Text>
          <Text style={styles.entrySub}>
            {(() => {
              const n = normalizeMacroRow(entry.food.nutrition);
              const r = entry.amount / 100;
              const kcal = Math.round(n.calories * r);
              const p = n.protein * r;
              const c = n.carbs * r;
              const f = n.fat * r;
              const macros = `${kcal} kcal · P ${formatMacroGrams(p)}g · C ${formatMacroGrams(c)}g · F ${formatMacroGrams(f)}g`;
              return shouldShowEntryAmount(entry)
                ? `${Math.round(entry.amount)}g · ${macros}`
                : macros;
            })()}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: colors.secondaryMuted }]}
            onPress={() => {
              void hapticLight();
              onEditEntry(entry);
            }}
          >
            <Icon name="create-outline" size={12} color={colors.secondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: colors.errorMuted }]}
            onPress={() => {
              void hapticMedium();
              onDeleteEntry(entry.id);
            }}
          >
            <Icon name="trash-outline" size={12} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    ));

  const headerPress = () => {
    void hapticSelection();
    toggle();
  };

  const summary = (
    <MealSummaryBlock
      title={title}
      totalCalories={totalCalories}
      entriesCount={entries.length}
      totalProtein={totalProtein}
      totalCarbs={totalCarbs}
      totalFats={totalFats}
      styles={styles}
      colors={colors}
    />
  );

  const chevron = (
    <View style={styles.chevronWrap}>
      <Icon name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={14} color={colors.textMuted} />
    </View>
  );

  return (
    <View style={[styles.card, diaryStyle && styles.diaryCard]}>
      {diaryStyle ? (
        <TouchableOpacity
          style={[styles.header, styles.diaryHeader, !expanded && styles.headerCollapsedOnly]}
          onPress={headerPress}
          activeOpacity={0.8}
        >
          <View style={[styles.diaryIconWrap, { backgroundColor: meta.iconBg }]}>
            <Icon name={meta.icon as 'cafe-outline'} size={22} color={meta.tint} />
          </View>
          {summary}
          {chevron}
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[styles.header, !expanded && styles.headerCollapsedOnly]}
          onPress={headerPress}
          activeOpacity={0.8}
        >
          <View style={[styles.iconWrap, { backgroundColor: meta.iconBg }]}>
            <Icon name={meta.icon as 'cafe-outline'} size={17} color={meta.tint} />
          </View>
          {summary}
          {chevron}
        </TouchableOpacity>
      )}

      {expanded ? (
        <View>
          {dragEnabled && onReorderMealEntries ? (
            <>
              {entries.length > 0 ? (
                <DraxView
                  style={styles.entriesBox}
                  receptive
                  acceptsDrag={acceptsExternalFoodDrag}
                  onReceiveDragDrop={onExternalDrop}
                >
                  <DraxList
                    component={FlatList}
                    data={entries}
                    keyExtractor={(e) => e.id}
                    scrollEnabled={false}
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                    onReorder={({ data }) => onReorderMealEntries(sectionMeal, data)}
                    longPressDelay={320}
                    itemDraxViewProps={{
                      dragHandle: false,
                      draggingStyle: styles.entryDragging,
                      hoverDraggingStyle: styles.entryHoverPop,
                      dragReleasedStyle: styles.entryReleased,
                      onDragStart: () => {
                        void hapticMedium();
                      },
                    }}
                    renderItem={({ item: entry, index }) => (
                      <EntryRowContent
                        entry={entry}
                        onEditEntry={onEditEntry}
                        onDeleteEntry={onDeleteEntry}
                        isLast={index === entries.length - 1}
                        styles={styles}
                        colors={colors}
                      />
                    )}
                  />
                </DraxView>
              ) : (
                <DraxView
                  style={[styles.entriesBox, styles.entriesBoxDropOnly]}
                  receptive
                  acceptsDrag={acceptsExternalFoodDrag}
                  onReceiveDragDrop={onExternalDrop}
                >
                  <DoubleTapEmptyRow
                    mealKey={sectionMeal}
                    onCopyFromYesterday={onCopyFromYesterday}
                    styles={styles}
                    colors={colors}
                  />
                </DraxView>
              )}
            </>
          ) : entries.length > 0 ? (
            <View style={styles.entriesBox}>{renderStaticEntryRows()}</View>
          ) : (
            <View style={[styles.entriesBox, styles.entriesBoxDropOnly]}>
              <DoubleTapEmptyRow
                mealKey={sectionMeal}
                onCopyFromYesterday={onCopyFromYesterday}
                styles={styles}
                colors={colors}
              />
            </View>
          )}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                void hapticLight();
                onAddFood();
              }}
              activeOpacity={0.85}
            >
              <Icon name="search-outline" size={13} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.actionBtnText}>Search</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: meta.quickBg }]}
              onPress={() => {
                void hapticMedium();
                onQuickAdd(sectionMeal);
              }}
              activeOpacity={0.85}
            >
              <Icon name="create-outline" size={13} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.actionBtnText}>Manual</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
}
