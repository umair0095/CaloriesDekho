
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Keyboard, Modal, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { User, Food, FoodEntry, SavedMeal } from '../../types';
import { createFoodEntryId } from '../../utils/foodEntryId';
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth';
import Icon from '../Icon';
import { FoodService } from '../../services/foodService';
import { SupabaseFoodService } from '../../services/supabaseFoodService';
import { searchFoodsForTextLogWithFallback } from '../../services/textLogFoodSearch';
import { DailyLogService } from '../../services/dailyLogService';
import { CustomDishService } from '../../services/customDishService';
import { SavedMealService } from '../../services/savedMealService';
import { FavoriteService } from '../../services/favoriteService';
import DishCard from '../DishCard';
import { type TextLogPreviewLine, type TextLogMealKey } from '../TextLogScreen';
import LogViaTextScreen from '../paper/LogViaTextScreen';
import { paper, paperFont } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';
import FoodIcon, { resolveFoodIconKey } from '../paper/FoodIcon';
import CustomDishCard from '../CustomDishCard';
import CreateMealScreen from '../paper/CreateMealScreen';
import DishFinderScreen from '../paper/DishFinderScreen';
import SavedMealCard from '../paper/SavedMealCard';
import SmoothScrollView from '../ui/SmoothScrollView';
import { useTabScreenStyles } from '../ui/TabScreenUi';
import { type DishMealKey } from '../dish/DishScreenChrome';
import logger from '../../utils/logger';
import { toLocalCalendarDate } from '../../utils/calendarDate';
import { hapticLight, hapticMedium } from '../../utils/haptics';
import { normalizeMacroRow } from '../../utils/nutritionNumbers';
import { parseTextFoodLogInput, formatAmountForDisplay } from '../../utils/parseTextFoodLog';
import type { AddTabIntent } from '../../types/navigation';
import { useFoodSearch } from '../../hooks/useFoodSearch';
import { useOnline } from '../../hooks/useOnline';
import { appAlert } from '../../lib/appAlert';
import { toastSuccess, toastError } from '../../lib/toast';
import { AddTabListSkeleton } from '../skeletons/AddTabSkeleton';
import { VALIDATION } from '../../constants/validation';
import {
  sanitizeMultiline,
  sanitizeSearchQuery,
  sanitizeText,
  sanitizeTextInput,
} from '../../utils/sanitize';

type MealKey = DishMealKey;

interface AddTabProps {
  user: User;
  onFoodAdded?: (loggedDate?: string) => void;
  intent?: AddTabIntent | null;
  onIntentHandled?: () => void;
  /** Bumped when the Add tab is re-tapped while active → clear search & close sheets. */
  resetSignal?: number;
}

type FFn = (fam: string) => string | undefined;

function PaperFavChip({ food, onPress, ff }: { food: Food; onPress: () => void; ff: FFn }) {
  return (
    <TouchableOpacity style={pr.chip} activeOpacity={0.85} onPress={onPress}>
      <View style={pr.chipCircle}><FoodIcon iconKey={resolveFoodIconKey(food.name, food.category)} size={24} /></View>
      <Text style={[pr.chipName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={2}>{food.name}</Text>
    </TouchableOpacity>
  );
}

function PaperFoodRow({ food, kcal, serving, onPress, ff }: { food: Food; kcal: number; serving: string; onPress: () => void; ff: FFn }) {
  return (
    <TouchableOpacity style={pr.row} activeOpacity={0.7} onPress={onPress}>
      <View style={pr.rowIcon}><FoodIcon iconKey={resolveFoodIconKey(food.name, food.category)} size={20} /></View>
      <View style={{ flex: 1 }}>
        <Text style={[pr.rowName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{food.name}</Text>
        <Text style={[pr.rowMeta, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{serving} · {Math.round(kcal)} kcal</Text>
      </View>
      <Icon name="chevron-forward" size={16} color={paper.muted4} />
    </TouchableOpacity>
  );
}

const pr = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },
  content: { paddingHorizontal: 24, paddingBottom: 120 },
  title: { fontSize: 24, color: paper.text, textAlign: 'center', paddingVertical: 6 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: paper.chipBg,
    borderRadius: 14, height: 46, paddingHorizontal: 14, marginBottom: 20,
  },
  searchInput: { flex: 1, fontSize: 14, color: paper.text3, paddingVertical: 0 },
  label: { fontSize: 11, letterSpacing: 1.2, color: paper.muted2, marginBottom: 10 },
  chip: { width: 64, alignItems: 'center', gap: 6 },
  chipCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  chipName: { fontSize: 11, color: paper.text3, textAlign: 'center' },
  cardsRow: { flexDirection: 'row', gap: 9, marginBottom: 22 },
  entryCard: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 16, padding: 13, gap: 9 },
  finderCard: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 18, paddingVertical: 15, paddingHorizontal: 16 },
  finderIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#FFFFFFE6', alignItems: 'center', justifyContent: 'center' },
  finderHeading: { fontSize: 15, color: '#FBFFFC' },
  finderSub: { fontSize: 12, color: '#EAF5EC', marginTop: 2 },
  entryIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  entryHeading: { fontSize: 12.5, color: paper.text2, lineHeight: 15 },
  entrySub: { fontSize: 10.5, color: paper.muted, lineHeight: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: paper.divider },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: 14.5, color: paper.text2 },
  rowMeta: { fontSize: 12, color: paper.muted, marginTop: 1 },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: paper.divider },
  mealIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#5E7BB824', alignItems: 'center', justifyContent: 'center' },
  mealKebab: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  renameBackdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  renameCard: { width: '100%', backgroundColor: paper.surface, borderRadius: 22, padding: 22 },
  renameTitle: { fontSize: 22, color: paper.text, marginBottom: 14 },
  renameInput: { borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 14, paddingHorizontal: 14, height: 48, fontSize: 15, color: paper.text2 },
  renameBtn: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  renameBtnText: { fontSize: 15 },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText: { fontSize: 14, color: paper.muted, textAlign: 'center' },

  // ── Custom foods home ──
  cfHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  cfBack: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  cfTitle: { fontSize: 24, color: paper.text },
  cfCreate: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 22 },
  cfCreateIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cfCreateText: { fontSize: 14.5 },
  cfListHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 },
  cfCount: { fontSize: 11.5, color: paper.muted3 },
  cfRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: paper.divider },
  cfRowIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' },
  cfBadge: { position: 'absolute', bottom: -1, right: -1, width: 15, height: 15, borderRadius: 8, backgroundColor: paper.accent, borderWidth: 2, borderColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  cfRowName: { fontSize: 14.5, color: paper.text2 },
  cfRowMeta: { fontSize: 12, color: paper.muted, marginTop: 1 },
  cfKebab: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cfEmpty: { alignItems: 'center', textAlign: 'center', gap: 14, paddingTop: 34, paddingHorizontal: 20, paddingBottom: 20 },
  cfEmptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  cfEmptyText: { fontSize: 13.5, color: paper.muted, maxWidth: 240, lineHeight: 20, textAlign: 'center' },
});

export default function AddTab({ user, onFoodAdded, intent, onIntentHandled, resetSignal }: AddTabProps) {
  const insets = useSafeAreaInsets();
  const paperReady = usePaperFonts();
  const ff = (fam: string) => (paperReady ? fam : undefined);
  const tabStyles = useTabScreenStyles();
  const { user: authUser } = useSupabaseAuth();
  const [searchQuery, setSearchQuery] = useState('');
  // useFoodSearch replaces the local filteredFoods state + debounced search useEffect
  const { results: filteredFoods, isSearching } = useFoodSearch(searchQuery);
  const online = useOnline();
  const [recentlyLoggedFoods, setRecentlyLoggedFoods] = useState<Food[]>([]);
  const [customDishes, setCustomDishes] = useState<Food[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [viewingMeal, setViewingMeal] = useState<SavedMeal | null>(null);
  const [renamingMeal, setRenamingMeal] = useState<SavedMeal | null>(null);
  const [renameText, setRenameText] = useState('');
  const [favorites, setFavorites] = useState<Food[]>([]);
  const [showCreateMeal, setShowCreateMeal] = useState(false);
  const [isLoadingBrowse, setIsLoadingBrowse] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState<MealKey>('breakfast');
  const [showCustomDish, setShowCustomDish] = useState(false);
  const [showDishCard, setShowDishCard] = useState(false);
  const [selectedFoodForCard, setSelectedFoodForCard] = useState<Food | null>(null);
  // Dish finder → opens the DishCard preset to a recommended serving.
  const [showDishFinder, setShowDishFinder] = useState(false);
  const [presetGrams, setPresetGrams] = useState<number | undefined>(undefined);
  // Ref (not state) so the DishCard's delayed onClose doesn't read a stale value.
  const didLogFromDishCardRef = useRef(false);
  const [showMyDishes, setShowMyDishes] = useState(false);

  const [showTextLogScreen, setShowTextLogScreen] = useState(false);
  const [textLogMeal, setTextLogMeal] = useState<TextLogMealKey>('breakfast');
  const [textLogPhase, setTextLogPhase] = useState<'input' | 'review'>('input');
  const [textLogRawInput, setTextLogRawInput] = useState('');
  const [textLogLines, setTextLogLines] = useState<TextLogPreviewLine[]>([]);
  const [textLogSearching, setTextLogSearching] = useState(false);
  const [textLogConfirming, setTextLogConfirming] = useState(false);
  const [textLogEditLineId, setTextLogEditLineId] = useState<string | null>(null);
  // The date we should log into (defaults to today, can be overridden by intent.date)
  const [logDate, setLogDate] = useState(toLocalCalendarDate());
  const scrollRef = useRef<React.ElementRef<typeof SmoothScrollView> | null>(null);
  const searchInputRef = useRef<TextInput | null>(null);

  const resetTextLogScreen = useCallback(() => {
    setTextLogPhase('input');
    setTextLogRawInput('');
    setTextLogLines([]);
    setTextLogSearching(false);
    setTextLogConfirming(false);
    setTextLogEditLineId(null);
  }, []);

  const closeTextLogScreen = useCallback(() => {
    setShowTextLogScreen(false);
    resetTextLogScreen();
  }, [resetTextLogScreen]);

  const loadBrowseLists = useCallback(async () => {
    setIsLoadingBrowse(true);
    try {
      const [recent, custom, favs, meals] = await Promise.all([
        DailyLogService.getRecentlyLoggedFoods(15),
        CustomDishService.getCustomDishes(authUser?.id ?? null),
        authUser?.id ? FavoriteService.getUserFavorites(authUser.id) : Promise.resolve([]),
        SavedMealService.getMeals(authUser?.id ?? null),
      ]);
      setRecentlyLoggedFoods(recent);
      setCustomDishes(custom);
      setFavorites(favs);
      setSavedMeals(meals);
    } catch (error) {
      logger.error('Error loading browse lists:', error);
    } finally {
      setIsLoadingBrowse(false);
    }
  }, [authUser?.id]);

  useEffect(() => {
    void loadBrowseLists();
  }, [loadBrowseLists]);

  // Re-tapping the Add tab while active clears search & closes any open sheets.
  const firstResetRef = useRef(true);
  useEffect(() => {
    if (firstResetRef.current) { firstResetRef.current = false; return; }
    setSearchQuery('');
    setShowDishCard(false);
    setSelectedFoodForCard(null);
    setShowMyDishes(false);
    setShowCustomDish(false);
    setShowTextLogScreen(false);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [resetSignal]);

  useEffect(() => {
    if (!intent) return;

    if (intent.meal) {
      setSelectedMeal(intent.meal);
    }

    if (intent.date) {
      setLogDate(intent.date);
    }

    if (intent.type === 'search') {
      setSearchQuery(intent.query ?? '');
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }

    if (intent.type === 'recent') {
      setSearchQuery('');
    }

    onIntentHandled?.();
  }, [intent, onIntentHandled]);

  const getServingNutrition = (food: Food) => {
    const base = normalizeMacroRow(food.nutrition);
    const firstServing = food.servings?.[0];
    if (!firstServing) {
      return {
        nutrition: {
          calories: base.calories,
          protein: base.protein,
          carbs: base.carbs,
          fat: base.fat,
        },
        label: 'per 100g',
      };
    }

    if (firstServing.nutrition) {
      const sn = normalizeMacroRow(firstServing.nutrition);
      return {
        nutrition: {
          calories: sn.calories,
          protein: sn.protein,
          carbs: sn.carbs,
          fat: sn.fat,
        },
        label: `per ${firstServing.name || 'serving'}`,
      };
    }

    if (firstServing.grams && firstServing.grams > 0) {
      const ratio = firstServing.grams / 100;
      return {
        nutrition: {
          calories: Math.round(base.calories * ratio),
          protein: Number((base.protein * ratio).toFixed(1)),
          carbs: Number((base.carbs * ratio).toFixed(1)),
          fat: Number((base.fat * ratio).toFixed(1)),
        },
        label: `per ${firstServing.name || `${firstServing.grams}g serving`}`,
      };
    }

    return {
      nutrition: {
        calories: base.calories,
        protein: base.protein,
        carbs: base.carbs,
        fat: base.fat,
      },
      label: 'per 100g',
    };
  };

  const getServingDescriptionLine = (food: Food): string | null => {
    const top = food.servingDescription?.trim();
    if (top) return top;
    const s0 = food.servings?.[0];
    const fromServing = s0?.description?.trim();
    if (fromServing) return fromServing;
    return null;
  };

  const handleFoodSelect = (food: Food) => {
    void hapticLight();
    Keyboard.dismiss();
    setSelectedFoodForCard(food);
    setShowDishCard(true);
  };


  const handleTextLogParse = useCallback(async () => {
    const parsed = parseTextFoodLogInput(textLogRawInput.trim());
    if (parsed.length === 0) {
      appAlert('Nothing to search', 'Add at least one dish, for example: 200g chicken cooked');
      return;
    }
    setTextLogSearching(true);
    try {
      const next: TextLogPreviewLine[] = [];
      for (const p of parsed) {
        const { matches, suggestions } = await searchFoodsForTextLogWithFallback(p.query, 15, 8);
        const base = {
          id: createFoodEntryId(),
          amountGrams: p.amountGrams,
          nameQuery: p.query,
          displayAmount: p.displayAmount,
          displayUnit: p.displayUnit,
        };
        if (matches.length > 0) {
          next.push({
            ...base,
            food: matches[0],
            status: 'ok',
            alternates: matches.slice(1, 7),
          });
        } else if (suggestions.length > 0) {
          next.push({
            ...base,
            food: null,
            status: 'suggest',
            suggestions,
          });
        } else {
          next.push({
            ...base,
            food: null,
            status: 'not_found',
          });
        }
      }
      setTextLogLines(next);
      setTextLogPhase('review');
    } catch (e) {
      logger.error('Text log search failed:', e);
      appAlert('Search failed', 'Could not search the database. Try again.');
    } finally {
      setTextLogSearching(false);
    }
  }, [textLogRawInput]);

  const handleTextLogEditLine = useCallback((line: TextLogPreviewLine) => {
    if (!line.food) return;
    void hapticLight();
    Keyboard.dismiss();
    setTextLogEditLineId(line.id);
    setSelectedFoodForCard(line.food);
    setShowDishCard(true);
  }, []);

  const handleTextLogPickSuggestion = useCallback((lineId: string, food: Food) => {
    void hapticMedium();
    setTextLogLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? { ...l, food, status: 'ok' as const, suggestions: undefined }
          : l
      )
    );
  }, []);

  /**
   * Swap to an alternate match for an OK item. Keeps the original gram amount
   * (and display unit) so the user's typed quantity is preserved.
   */
  const handleTextLogPickAlternate = useCallback((lineId: string, food: Food) => {
    void hapticLight();
    setTextLogLines((prev) =>
      prev.map((l) => {
        if (l.id !== lineId) return l;
        const remaining = (l.alternates ?? []).filter((a) => a.id !== food.id);
        // Move the previously-chosen food into the alternates list so it stays accessible
        if (l.food && l.food.id !== food.id) {
          remaining.unshift(l.food);
        }
        return { ...l, food, alternates: remaining.slice(0, 6) };
      })
    );
  }, []);

  const handleTextLogConfirm = async () => {
    const okLines = textLogLines.filter((l) => l.status === 'ok' && l.food);
    if (okLines.length === 0) return;
    setTextLogConfirming(true);
    try {
      for (const line of okLines) {
        const food = line.food!;
        const foodEntry: FoodEntry = {
          id: createFoodEntryId(),
          foodId: food.id || food.name,
          food,
          amount: line.amountGrams,
          meal: textLogMeal,
          date: logDate,
        };
        await DailyLogService.addFoodEntry(foodEntry);
      }
      void hapticMedium();
      onFoodAdded?.(logDate);
      closeTextLogScreen();
    } catch (error) {
      logger.error('Text log batch add failed:', error);
      const msg = error instanceof Error ? error.message : 'Failed to log foods.';
      appAlert('Error', msg);
    } finally {
      setTextLogConfirming(false);
    }
  };

  const promptDeleteCustomDish = (food: Food) => {
    appAlert('Delete custom dish?', `Remove "${food.name}" from your dishes?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void handleDeleteCustomDish(food); } },
    ]);
  };

  const handleDeleteCustomDish = async (food: Food) => {
    try {
      await CustomDishService.removeCustomDish(authUser?.id ?? null, food.id);
      await loadBrowseLists();
      toastSuccess(`“${food.name}” deleted`);
    } catch (error) {
      logger.error('Error deleting custom dish:', error);
      toastError('Could not delete this dish.');
    }
  };

  const handleMealSaved = async (meal: SavedMeal) => {
    try {
      await SavedMealService.upsertMeal(authUser?.id ?? null, meal);
      await loadBrowseLists();
    } catch (error) {
      logger.error('Error saving meal:', error);
      toastError('Could not save this meal.');
    }
    setShowCreateMeal(false);
  };

  const openMealMenu = (meal: SavedMeal) => {
    void hapticLight();
    appAlert(meal.name, undefined, [
      { text: 'Rename', onPress: () => { setRenameText(meal.name); setRenamingMeal(meal); } },
      { text: 'Delete', style: 'destructive', onPress: () => promptDeleteMeal(meal) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const confirmRename = async () => {
    const meal = renamingMeal;
    if (!meal) return;
    const name = renameText.trim();
    if (!name) { appAlert('Name required', 'Please enter a meal name.'); return; }
    setRenamingMeal(null);
    try {
      await SavedMealService.upsertMeal(authUser?.id ?? null, { ...meal, name });
      await loadBrowseLists();
      toastSuccess('Meal renamed');
    } catch (error) {
      logger.error('Error renaming meal:', error);
      toastError('Could not rename this meal.');
    }
  };

  const promptDeleteMeal = (meal: SavedMeal) => {
    appAlert('Delete meal?', `Remove "${meal.name}" from your meals?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: () => {
          void (async () => {
            try {
              await SavedMealService.removeMeal(authUser?.id ?? null, meal.id);
              await loadBrowseLists();
              toastSuccess(`“${meal.name}” deleted`);
            } catch { toastError('Could not delete this meal.'); }
          })();
        },
      },
    ]);
  };

  // Log one serving of a saved meal (recipe totals ÷ servings) into its target meal.
  const logSavedMeal = async (meal: SavedMeal) => {
    setViewingMeal(null);
    const per = Math.max(1, meal.makesServings);
    try {
      for (const item of meal.items) {
        const grams = (item.servingGrams * item.qty) / per;
        const entry: FoodEntry = {
          id: createFoodEntryId(),
          foodId: item.food.id || item.food.name,
          food: item.food,
          amount: grams,
          meal: meal.logTo,
          date: logDate,
        };
        await DailyLogService.addFoodEntry(entry);
      }
      toastSuccess(`Logged “${meal.name}”`);
      const d = logDate;
      setTimeout(() => onFoodAdded?.(d), 350);
    } catch (error) {
      logger.error('Error logging saved meal:', error);
      toastError('Could not log this meal.');
    }
  };

  const handleCreateCustomDish = async (payload: {
    name: string;
    servingSizeGrams?: number;
    servingLabel?: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }) => {
    const { name, servingSizeGrams, servingLabel, calories, protein, carbs, fat } = payload;
    const hasServing = servingSizeGrams != null && servingSizeGrams > 0;
    const label = servingLabel?.trim();

    try {
      const customFood: Food = {
        id: `custom_${Date.now()}`,
        name,
        description: '',
        category: 'Custom',
        tags: ['custom', 'user-created'],
        aliases: [],
        nutrition: {
          calories,
          protein: protein || 0,
          carbs: carbs || 0,
          fat: fat || 0,
        },
        defaultPieceGrams: hasServing ? servingSizeGrams : 100,
        servingSize: hasServing ? servingSizeGrams : undefined,
        servingDescription: label || undefined,
        servings: hasServing
          ? [
              { name: '100g', grams: 100 },
              {
                name: label || `1 serving (${Math.round(servingSizeGrams!)}g)`,
                grams: servingSizeGrams!,
                description: label ? `1 ${label} = ${Math.round(servingSizeGrams!)} g` : undefined,
              },
            ]
          : [
              { name: '100g', grams: 100 },
              { name: label || '1 serving', grams: 100 },
            ],
      };

      await CustomDishService.upsertCustomDish(authUser?.id ?? null, customFood);
      await loadBrowseLists();

      setShowCustomDish(false);
      setShowMyDishes(false);
      toastSuccess(`“${customFood.name}” saved to your dishes`);
      // Open the Dish Card only after the create/list modals have fully dismissed —
      // overlapping native modal transitions orphan a layer and freeze touches.
      setTimeout(() => { setSelectedFoodForCard(customFood); setShowDishCard(true); }, 380);
    } catch (error) {
      logger.error('Error creating custom dish:', error);
      toastError('Could not save dish. Please try again.');
    }
  };

  return (
    <>
    <SmoothScrollView
      ref={scrollRef}
      style={pr.screen}
      contentContainerStyle={[pr.content, { paddingTop: 12 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View>
        <Text style={[pr.title, { fontFamily: ff(paperFont.serif) }]}>Add food</Text>

        <View style={pr.search}>
          <Icon name="search-outline" size={16} color={paper.muted} />
          <TextInput
            ref={searchInputRef}
            style={[pr.searchInput, { fontFamily: ff(paperFont.body) }]}
            placeholder="Search or scan a barcode"
            placeholderTextColor={paper.muted}
            value={searchQuery}
            onChangeText={(t) => setSearchQuery(sanitizeSearchQuery(t, VALIDATION.searchQuery.maxLength))}
            autoFocus={false}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="close-circle" size={18} color={paper.muted3} />
            </TouchableOpacity>
          ) : null}
        </View>

        {!searchQuery ? (
          <>
            {favorites.length > 0 ? (
              <View style={{ marginBottom: 20 }}>
                <Text style={[pr.label, { fontFamily: ff(paperFont.bodySemibold) }]}>FAVORITES</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
                  {favorites.map((food) => (
                    <PaperFavChip key={food.id} food={food} ff={ff} onPress={() => handleFoodSelect(food)} />
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Dish finder banner */}
            <TouchableOpacity
              activeOpacity={0.9}
              accessibilityLabel="Find a dish to eat"
              onPress={() => { void hapticLight(); setShowDishFinder(true); }}
              style={{ marginBottom: 20 }}
            >
              <LinearGradient
                colors={[paper.accent, '#3C6349']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0.5 }}
                style={pr.finderCard}
              >
                <View style={pr.finderIcon}>
                  <Icon name="restaurant-outline" size={22} color={paper.accent} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[pr.finderHeading, { fontFamily: ff(paperFont.bodySemibold) }]}>Find me a dish</Text>
                  <Text style={[pr.finderSub, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>Answer 3 questions, get a dish that fits your day</Text>
                </View>
                <Icon name="arrow-forward" size={18} color="#FFFFFFDD" />
              </LinearGradient>
            </TouchableOpacity>

            {/* Custom food / meal / log via text */}
            <View style={pr.cardsRow}>
              <TouchableOpacity
                style={pr.entryCard}
                activeOpacity={0.88}
                accessibilityLabel="Create custom food"
                onPress={() => { void hapticLight(); setShowMyDishes(true); }}
              >
                <View style={[pr.entryIcon, { backgroundColor: paper.accent + '24' }]}>
                  <Icon name="add" size={18} color={paper.accent} />
                </View>
                <View>
                  <Text style={[pr.entryHeading, { fontFamily: ff(paperFont.bodySemibold) }]}>Custom food</Text>
                  <Text style={[pr.entrySub, { fontFamily: ff(paperFont.body) }]}>From scratch</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={pr.entryCard}
                activeOpacity={0.88}
                accessibilityLabel="Create custom meal"
                onPress={() => { void hapticLight(); setShowCreateMeal(true); }}
              >
                <View style={[pr.entryIcon, { backgroundColor: '#5E7BB824' }]}>
                  <Icon name="layers-outline" size={18} color="#5E7BB8" />
                </View>
                <View>
                  <Text style={[pr.entryHeading, { fontFamily: ff(paperFont.bodySemibold) }]}>Custom meal</Text>
                  <Text style={[pr.entrySub, { fontFamily: ff(paperFont.body) }]}>Combine foods</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={pr.entryCard}
                activeOpacity={0.88}
                accessibilityLabel="Log via text"
                onPress={() => { void hapticLight(); resetTextLogScreen(); setTextLogMeal(selectedMeal); setShowTextLogScreen(true); }}
              >
                <View style={[pr.entryIcon, { backgroundColor: paper.stepsTint }]}>
                  <Icon name="reorder-three-outline" size={18} color={paper.steps} />
                </View>
                <View>
                  <Text style={[pr.entryHeading, { fontFamily: ff(paperFont.bodySemibold) }]}>Log via text</Text>
                  <Text style={[pr.entrySub, { fontFamily: ff(paperFont.body) }]}>Type it out</Text>
                </View>
              </TouchableOpacity>
            </View>

            {savedMeals.length > 0 ? (
              <View style={{ marginBottom: 8 }}>
                <Text style={[pr.label, { fontFamily: ff(paperFont.bodySemibold) }]}>YOUR MEALS</Text>
                {savedMeals.map((meal) => (
                  <TouchableOpacity key={meal.id} style={pr.mealRow} activeOpacity={0.7} onPress={() => { void hapticLight(); setViewingMeal(meal); }}>
                    <View style={pr.mealIcon}><Icon name="layers-outline" size={17} color="#5E7BB8" /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[pr.rowName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{meal.name}</Text>
                      <Text style={[pr.rowMeta, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>
                        {meal.items.length} item{meal.items.length === 1 ? '' : 's'} · {Math.round((meal.nutrition.calories || 0) / Math.max(1, meal.makesServings))} kcal / serving
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => openMealMenu(meal)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={pr.mealKebab}>
                      <Icon name="ellipsis-horizontal" size={16} color={paper.muted4} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </>
        ) : null}

        {/* Recently logged */}
        {!searchQuery && (
          <View>
            {isLoadingBrowse ? (
              <AddTabListSkeleton />
            ) : (
              <>
                <Text style={[pr.label, { fontFamily: ff(paperFont.bodySemibold) }]}>RECENT</Text>
                {recentlyLoggedFoods.length > 0 ? (
                  recentlyLoggedFoods.map((food) => {
                    const sd = getServingNutrition(food);
                    return (
                      <PaperFoodRow
                        key={food.id}
                        food={food}
                        kcal={normalizeMacroRow(sd.nutrition).calories}
                        serving={sd.label}
                        ff={ff}
                        onPress={() => handleFoodSelect(food)}
                      />
                    );
                  })
                ) : (
                  <View style={pr.empty}>
                    <Icon name="restaurant-outline" size={34} color={paper.muted3} />
                    <Text style={[pr.emptyText, { fontFamily: ff(paperFont.body) }]}>Foods you log will show up here.</Text>
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* Search results */}
        {searchQuery && !online && (
          <View style={pr.empty}>
            <Icon name="cloud-offline-outline" size={34} color={paper.muted3} />
            <Text style={[pr.emptyText, { fontFamily: ff(paperFont.body) }]}>
              Search needs a connection. Recent & custom dishes are still available.
            </Text>
          </View>
        )}

        {searchQuery && online && (
          <View>
            <Text style={[pr.label, { fontFamily: ff(paperFont.bodySemibold) }]}>
              {isSearching ? 'SEARCHING…' : `${filteredFoods.length} RESULT${filteredFoods.length === 1 ? '' : 'S'}`}
            </Text>
            {isSearching ? (
              <AddTabListSkeleton rows={4} />
            ) : filteredFoods.length > 0 ? (
              filteredFoods.map((food) => {
                const sd = getServingNutrition(food);
                return (
                  <PaperFoodRow
                    key={food.id}
                    food={food}
                    kcal={normalizeMacroRow(sd.nutrition).calories}
                    serving={sd.label}
                    ff={ff}
                    onPress={() => handleFoodSelect(food)}
                  />
                );
              })
            ) : (
              <View style={pr.empty}>
                <Icon name="search-outline" size={34} color={paper.muted3} />
                <Text style={[pr.emptyText, { fontFamily: ff(paperFont.body) }]}>No foods found.</Text>
                <TouchableOpacity
                  onPress={() => { void hapticMedium(); setShowCustomDish(true); }}
                  activeOpacity={0.85}
                  style={{ marginTop: 6, backgroundColor: paper.accent, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12 }}
                >
                  <Text style={{ color: '#fff', fontFamily: ff(paperFont.bodySemibold), fontSize: 15 }}>Create custom dish</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

      </View>
    </SmoothScrollView>

      <CustomDishCard
        visible={showCustomDish && !showMyDishes}
        onClose={() => setShowCustomDish(false)}
        onConfirm={handleCreateCustomDish}
      />

      <CreateMealScreen
        visible={showCreateMeal}
        userId={authUser?.id ?? null}
        initialMeal={selectedMeal}
        onClose={() => setShowCreateMeal(false)}
        onSaved={handleMealSaved}
      />

      <SavedMealCard
        meal={viewingMeal}
        onClose={() => setViewingMeal(null)}
        onLog={(meal) => { void logSavedMeal(meal); }}
      />

      {/* Rename saved meal */}
      <Modal visible={renamingMeal != null} transparent animationType="fade" onRequestClose={() => setRenamingMeal(null)}>
        <View style={pr.renameBackdrop}>
          <View style={pr.renameCard}>
            <Text style={[pr.renameTitle, { fontFamily: ff(paperFont.serif) }]}>Rename meal</Text>
            <TextInput
              value={renameText}
              onChangeText={(t) => setRenameText(sanitizeTextInput(t, 80))}
              placeholder="Meal name"
              placeholderTextColor={paper.muted3}
              autoFocus
              style={[pr.renameInput, { fontFamily: ff(paperFont.body) }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity style={[pr.renameBtn, { backgroundColor: paper.chipBg }]} onPress={() => setRenamingMeal(null)}>
                <Text style={[pr.renameBtnText, { fontFamily: ff(paperFont.bodySemibold), color: paper.text3 }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[pr.renameBtn, { backgroundColor: renameText.trim() ? paper.accent : paper.chipBg }]}
                disabled={!renameText.trim()}
                onPress={() => { void confirmRename(); }}
              >
                <Text style={[pr.renameBtnText, { fontFamily: ff(paperFont.bodySemibold), color: renameText.trim() ? '#fff' : paper.muted3 }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {showTextLogScreen && !showDishCard ? (
        <LogViaTextScreen
          visible
          date={logDate}
          initialMeal={textLogMeal}
          onClose={closeTextLogScreen}
          onLogged={() => { const d = logDate; setTimeout(() => onFoodAdded?.(d), 350); }}
        />
      ) : null}

      {/* Custom foods home */}
      <Modal
        visible={showMyDishes}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setShowMyDishes(false)}
      >
        <View style={{ flex: 1, backgroundColor: paper.pageBg, paddingTop: insets.top }}>
          <View style={pr.cfHeader}>
            <TouchableOpacity
              onPress={() => { void hapticLight(); setShowMyDishes(false); }}
              style={pr.cfBack}
              accessibilityLabel="Back"
            >
              <Icon name="chevron-back" size={18} color={paper.text3} />
            </TouchableOpacity>
            <Text style={[pr.cfTitle, { fontFamily: ff(paperFont.serif) }]}>Custom foods</Text>
          </View>

          <SmoothScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <TouchableOpacity
              onPress={() => { void hapticMedium(); setShowCustomDish(true); }}
              activeOpacity={0.88}
              style={[pr.cfCreate, { backgroundColor: paper.accent + '24' }]}
            >
              <View style={[pr.cfCreateIcon, { backgroundColor: paper.accent }]}>
                <Icon name="add" size={16} color="#fff" />
              </View>
              <Text style={[pr.cfCreateText, { fontFamily: ff(paperFont.bodySemibold), color: paper.accent }]}>
                Create new custom food
              </Text>
            </TouchableOpacity>

            {customDishes.length > 0 ? (
              <>
                <View style={pr.cfListHead}>
                  <Text style={[pr.label, { fontFamily: ff(paperFont.bodySemibold), marginBottom: 0 }]}>YOUR CUSTOM FOODS</Text>
                  <Text style={[pr.cfCount, { fontFamily: ff(paperFont.body) }]}>
                    {customDishes.length === 1 ? '1 food' : `${customDishes.length} foods`}
                  </Text>
                </View>
                {customDishes.map((food) => {
                  const n = normalizeMacroRow(getServingNutrition(food).nutrition);
                  const servingDesc = getServingDescriptionLine(food) ?? getServingNutrition(food).label;
                  return (
                    <View key={food.id} style={pr.cfRow}>
                      <TouchableOpacity
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}
                        activeOpacity={0.7}
                        onPress={() => { setShowMyDishes(false); setTimeout(() => handleFoodSelect(food), 380); }}
                      >
                        <View style={pr.cfRowIcon}>
                          <FoodIcon iconKey={resolveFoodIconKey(food.name, food.category)} size={22} />
                          <View style={pr.cfBadge}><Icon name="add" size={8} color="#fff" /></View>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[pr.cfRowName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{food.name}</Text>
                          <Text style={[pr.cfRowMeta, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>
                            {servingDesc} · {Math.round(n.calories)} kcal
                          </Text>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={pr.cfKebab}
                        onPress={() => promptDeleteCustomDish(food)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel={`Options for ${food.name}`}
                      >
                        <Icon name="ellipsis-horizontal" size={16} color={paper.muted4} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </>
            ) : (
              <View style={pr.cfEmpty}>
                <View style={pr.cfEmptyIcon}>
                  <Icon name="restaurant-outline" size={24} color={paper.muted3} />
                </View>
                <Text style={[pr.cfEmptyText, { fontFamily: ff(paperFont.body) }]}>
                  No custom foods yet — create your first one above and it'll show up here.
                </Text>
              </View>
            )}
          </SmoothScrollView>

          {/* Rendered inside the Custom foods modal so it stacks above it. */}
          <CustomDishCard
            visible={showCustomDish}
            onClose={() => setShowCustomDish(false)}
            onConfirm={handleCreateCustomDish}
          />
        </View>
      </Modal>

      <DishFinderScreen
        visible={showDishFinder}
        user={user}
        onClose={() => setShowDishFinder(false)}
        onPick={(food, grams) => {
          // Close the finder first, then open the DishCard preset — deferring the
          // open avoids the orphaned-modal touch freeze when one dismisses as
          // another appears in the same batch.
          setShowDishFinder(false);
          setTimeout(() => {
            setSelectedFoodForCard(food);
            setPresetGrams(grams);
            setShowDishCard(true);
          }, 380);
        }}
      />

      {/* Food Card */}
        {showDishCard && selectedFoodForCard && (
          <DishCard
            key={`dc-${selectedFoodForCard.id}`}
            food={selectedFoodForCard}
            onAddToLog={async (payload) => {
              try {
                if (!payload || !payload.food) {
                  throw new Error('No food payload received from DishCard.');
                }

                const { food, amountGrams, meal, selectedUnit, servingGrams, servingNutrition, servingCount, servingLabel } = payload;
                const derivePer100FromServing = (): Food['nutrition'] | null => {
                  if (selectedUnit !== 'serving') return null;
                  if (!servingNutrition) return null;
                  const grams = servingGrams ?? 0;
                  if (!grams || grams <= 0) return null;
                  const scale = 100 / grams;
                  const per100: Record<string, number> = {};
                  for (const [key, value] of Object.entries(servingNutrition)) {
                    if (typeof value === 'number' && Number.isFinite(value)) {
                      per100[key] = value * scale;
                    }
                  }
                  return per100 as unknown as Food['nutrition'];
                };

                const overriddenNutrition = derivePer100FromServing();
                const foodForEntry: Food = overriddenNutrition
                  ? { ...food, nutrition: { ...food.nutrition, ...overriddenNutrition } }
                  : food;

                if (textLogEditLineId) {
                  const editId = textLogEditLineId;
                  setTextLogLines((prev) =>
                    prev.map((l) =>
                      l.id === editId ? { ...l, food: foodForEntry, amountGrams, status: 'ok' as const } : l
                    )
                  );
                  return;
                }

                const foodEntry: FoodEntry = {
                  id: createFoodEntryId(),
                  foodId: food.id || food.name,
                  food: foodForEntry,
                  amount: amountGrams,
                  meal: meal as 'breakfast' | 'lunch' | 'snack' | 'dinner',
                  date: logDate,
                  ...(selectedUnit === 'serving' && servingCount
                    ? { servingCount, servingLabel }
                    : {}),
                };

                await DailyLogService.addFoodEntry(foodEntry);
                didLogFromDishCardRef.current = true;
              } catch (error) {
                logger.error('Error adding food to log:', error);
              }
            }}
            onClose={() => {
              setTextLogEditLineId(null);
              setShowDishCard(false);
              setSelectedFoodForCard(null);
              setPresetGrams(undefined);
              if (didLogFromDishCardRef.current) {
                didLogFromDishCardRef.current = false;
                void loadBrowseLists();
                // Defer the tab switch until the modal has fully dismissed —
                // switching tabs mid-dismiss orphans the native modal window and
                // leaves an invisible layer that swallows taps on the Add tab.
                const d = logDate;
                setTimeout(() => onFoodAdded?.(d), 350);
              }
            }}
            initialMeal={showTextLogScreen || textLogEditLineId ? textLogMeal : selectedMeal}
            initialAmountGrams={
              textLogEditLineId
                ? textLogLines.find((l) => l.id === textLogEditLineId)?.amountGrams
                : presetGrams
            }
            hideMealSelection={!!textLogEditLineId}
            ctaLabel={textLogEditLineId ? 'Apply' : 'Confirm'}
          />
        )}
    </>
  );
}
