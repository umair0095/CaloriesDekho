import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Pressable, Animated, Easing, Modal } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { DailyLogService } from '../../services/dailyLogService';
import { NutritionService } from '../../services/nutritionService';
import { loadStreakSnapshot } from '../../services/streakService';
import { stepBurn, dayEnergy } from '../../services/energyService';
import { normalizeMacroRow } from '../../utils/nutritionNumbers';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import DishCard from '../DishCard';
import ManualDishCard from '../ManualDishCard';
import LogEntrySheet, { type LogMetric } from '../paper/LogEntrySheet';
import { hapticLight, hapticSelection, hapticMedium } from '../../utils/haptics';
import { appAlert } from '../../lib/appAlert';
import { finalizeHealthUser } from '../../lib/healthProfileRecalc';
import { toastSuccess } from '../../lib/toast';
import logger from '../../utils/logger';
import { createFoodEntryId } from '../../utils/foodEntryId';
import {
  toLocalCalendarDate,
  parseLocalCalendarDate,
  getCalendarWeekDateRange,
  listCalendarDaysInRange,
} from '../../utils/calendarDate';
import type { User, FoodEntry, DailyLog, Food } from '../../types';
import type { AddTabIntent } from '../../types/navigation';
import { paper, paperFont, paperRadius, macroColors, usePaperTheme, type MealKey } from '../paper/paperTheme';
import FoodIcon, { resolveFoodIconKey } from '../paper/FoodIcon';
import { usePaperFonts } from '../paper/usePaperFonts';

interface DailyTabProps {
  user: User;
  selectedDate?: string;
  onSelectedDateChange?: (date: string) => void;
  onNavigateToAdd: (intent: AddTabIntent) => void;
  onUserUpdate?: (user: User) => Promise<void> | void;
  refreshTrigger?: number;
  /** Bumped when the Daily tab is re-tapped while active → jump back to today. */
  resetSignal?: number;
  /** Fired (debounced) after a manual macro adjustment so other tabs (Progress) can re-read totals. */
  onNutritionChanged?: () => void;
}

type SectionKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';
const MEAL_ORDER: { key: SectionKey; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'snack', label: 'Snacks' },
  { key: 'dinner', label: 'Dinner' },
];

function addDays(date: string, delta: number): string {
  const d = parseLocalCalendarDate(date);
  d.setDate(d.getDate() + delta);
  return toLocalCalendarDate(d);
}

/** Time-of-day greeting word. */
function greetingWord(): string {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

const STREAK_GOLD = '#C7973E';

function categoryIcon(cat?: string): string {
  const c = (cat ?? '').toLowerCase();
  if (c.includes('drink') || c.includes('bever')) return 'cafe-outline';
  if (c.includes('dairy')) return 'water-outline';
  if (c.includes('seafood') || c.includes('fish')) return 'fish-outline';
  if (c.includes('fruit')) return 'nutrition-outline';
  if (c.includes('nut')) return 'leaf-outline';
  if (c.includes('manual')) return 'create-outline';
  return 'restaurant-outline';
}

/** Calories-remaining ring: accent arc = eaten/goal, remainder is the track. */
function CaloriesRing({ eaten, goal, ready }: { eaten: number; goal: number; ready: boolean }) {
  const size = 120;
  const stroke = 13;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const frac = goal > 0 ? Math.min(1, eaten / goal) : 0;
  const diff = Math.round(goal - eaten);
  const over = diff < 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={paper.ringTrack} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={paper.accent}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${frac * C} ${C - frac * C}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: ready ? paperFont.serifBold : undefined, fontSize: 34, color: over ? paper.workout : paper.text, lineHeight: 38 }}>
            {Math.abs(diff).toLocaleString()}
          </Text>
          <Text
            style={{
              fontFamily: ready ? paperFont.bodySemibold : undefined,
              fontSize: 10.5,
              letterSpacing: 0.8,
              color: over ? paper.workout : paper.muted,
              marginTop: 1,
            }}
          >
            {over ? 'OVER' : 'LEFT'}
          </Text>
        </View>
      </View>
    </View>
  );
}

function MacroBar({
  label,
  grams,
  goal,
  color,
  ready,
}: {
  label: string;
  grams: number;
  goal: number;
  color: string;
  ready: boolean;
}) {
  const pct = goal > 0 ? Math.min(100, (grams / goal) * 100) : 0;
  const styles = useMemo(makeStyles, [usePaperTheme()]);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: ready ? paperFont.body : undefined, fontSize: 13, color: paper.textValue }}>{label}</Text>
        <Text style={{ fontFamily: ready ? paperFont.bodySemibold : undefined, fontSize: 12.5, color: paper.text3 }}>
          {Math.round(grams)} / {Math.round(goal)} g
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** Tiny weight sparkline for the daily-landing weight card. */
function MiniSpark({ points, color }: { points: number[]; color: string }) {
  const W = 80, H = 24, pad = 3;
  if (points.length < 2) return <View style={{ height: H }} />;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const xs = points.map((_, i) => pad + (i / (points.length - 1)) * (W - pad * 2));
  const ys = points.map((p) => pad + (1 - (p - min) / span) * (H - pad * 2));
  const poly = xs.map((x, i) => `${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
  return (
    <Svg width={W} height={H}>
      <Polyline points={poly} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={xs[xs.length - 1]} cy={ys[ys.length - 1]} r={2.4} fill={color} />
    </Svg>
  );
}

export default function DailyTab({ user, selectedDate, onSelectedDateChange, onNavigateToAdd, refreshTrigger, resetSignal, onNutritionChanged, onUserUpdate }: DailyTabProps) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const themeName = usePaperTheme();
  const styles = useMemo(makeStyles, [themeName]);
  const ff = (fam: string) => (ready ? fam : undefined);
  const todayStr = toLocalCalendarDate();

  const [currentDate, setCurrentDate] = useState(selectedDate ?? todayStr);
  const [currentLog, setCurrentLog] = useState<DailyLog>({ date: currentDate, entries: [] });
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [showManualDishCard, setShowManualDishCard] = useState(false);
  const [manualDraft, setManualDraft] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  const [manualEntryMeal, setManualEntryMeal] = useState<SectionKey>('breakfast');
  const [editingManualEntry, setEditingManualEntry] = useState<FoodEntry | null>(null);
  // Entry lifted via long-press, awaiting a destination meal.
  const [movingEntry, setMovingEntry] = useState<FoodEntry | null>(null);
  // Swipe-to-delete rows: keep refs so only one stays open and rows can be closed.
  const swipeRefs = useRef<Record<string, Swipeable | null>>({});
  const openRowRef = useRef<string | null>(null);
  const closeOpenRow = () => {
    const id = openRowRef.current;
    if (id) swipeRefs.current[id]?.close();
    openRowRef.current = null;
  };
  const loadReqRef = useRef(0);

  // ── Daily-landing summary context (stat grid + streak) ──
  const [statLogMetric, setStatLogMetric] = useState<LogMetric | null>(null);
  const [streak, setStreak] = useState({ count: 0, weekLogged: 0 });
  const [weightHist, setWeightHist] = useState<{ date: string; weight: number }[]>([]);
  const [weekLogs, setWeekLogs] = useState<DailyLog[]>([]);

  const loadContext = useCallback(async () => {
    // Load each source independently so a failure in one (e.g. the streak
    // snapshot, which hits the stats service) doesn't block the others —
    // otherwise the workout dots / weight card would silently stay stale.
    const week = getCalendarWeekDateRange(todayStr);
    await Promise.all([
      DailyLogService.getDailyLogsInRange(week.startDate, week.endDate)
        .then(setWeekLogs)
        .catch((e) => logger.error('DailyTab week logs:', e)),
      DailyLogService.getWeightHistory()
        .then((weights) => setWeightHist(weights.filter((w) => w.weight > 0).sort((a, b) => a.date.localeCompare(b.date))))
        .catch((e) => logger.error('DailyTab weight history:', e)),
      loadStreakSnapshot(user.id ?? null, user)
        .then((snap) => setStreak({ count: snap.currentStreak, weekLogged: snap.weekLoggedDays }))
        .catch((e) => logger.error('DailyTab streak:', e)),
    ]);
  }, [todayStr, user]);

  // Reload on refresh signals and whenever the viewed day changes (so logging
  // for another day, e.g. yesterday, re-fills the weekly workout dots).
  useEffect(() => { void loadContext(); }, [loadContext, refreshTrigger, currentDate]);

  // Keep the profile's "Current weight" identical to the most recent daily
  // weigh-in: the weight log is the single source of truth. When a newer
  // weigh-in exists, push it into the profile (recomputing BMR/TDEE/macros).
  useEffect(() => {
    if (!onUserUpdate || weightHist.length === 0) return;
    const latest = weightHist[weightHist.length - 1].weight;
    if (latest > 0 && Math.round(latest * 10) !== Math.round((user.weight || 0) * 10)) {
      void onUserUpdate(finalizeHealthUser({ ...user, weight: latest }));
    }
  }, [weightHist, user, onUserUpdate]);

  useEffect(() => {
    if (selectedDate && selectedDate !== currentDate) setCurrentDate(selectedDate);
  }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-tapping the Daily tab while it's active jumps back to today.
  const firstResetRef = useRef(true);
  useEffect(() => {
    if (firstResetRef.current) { firstResetRef.current = false; return; }
    setCurrentDate(todayStr);
    onSelectedDateChange?.(todayStr);
    setEditingEntry(null);
    setShowManualDishCard(false);
  }, [resetSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadDailyLog = useCallback(async (date: string) => {
    const reqId = ++loadReqRef.current;
    try {
      const log = await DailyLogService.getLogForDate(date);
      if (reqId !== loadReqRef.current) return;
      setCurrentLog(log ?? { date, entries: [] });
    } catch (error) {
      if (reqId !== loadReqRef.current) return;
      logger.error('Error loading daily log:', error);
      setCurrentLog({ date, entries: [] });
    }
  }, []);

  useEffect(() => {
    setCurrentLog({ date: currentDate, entries: [] });
    void loadDailyLog(currentDate);
    setFlipped(false);
    flip.setValue(0);
  }, [currentDate, loadDailyLog]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (refreshTrigger) void loadDailyLog(currentDate);
  }, [refreshTrigger, currentDate, loadDailyLog]);

  const goToDay = (delta: number) => {
    void hapticSelection();
    const next = addDays(currentDate, delta);
    setCurrentDate(next);
    onSelectedDateChange?.(next);
  };

  const entriesByMeal = useMemo(() => {
    const map: Record<SectionKey, FoodEntry[]> = { breakfast: [], lunch: [], snack: [], dinner: [] };
    for (const e of currentLog.entries) {
      const m = e.meal as SectionKey;
      if (map[m]) map[m].push(e);
    }
    (Object.keys(map) as SectionKey[]).forEach((m) =>
      map[m].sort((a, b) => (a.logOrder ?? 0) - (b.logOrder ?? 0) || a.id.localeCompare(b.id)),
    );
    return map;
  }, [currentLog.entries]);

  const mealTotals = useMemo(() => {
    const zero = () => ({ calories: 0, protein: 0, carbs: 0, fat: 0 });
    const map: Record<SectionKey, ReturnType<typeof zero>> = {
      breakfast: zero(), lunch: zero(), snack: zero(), dinner: zero(),
    };
    for (const e of currentLog.entries) {
      const m = e.meal as SectionKey;
      if (!map[m]) continue;
      const n = normalizeMacroRow(e.food.nutrition);
      const f = e.amount / 100;
      map[m].calories += n.calories * f;
      map[m].protein += n.protein * f;
      map[m].carbs += n.carbs * f;
      map[m].fat += n.fat * f;
    }
    return map;
  }, [currentLog.entries]);

  const totals = useMemo(() => {
    const fromEntries = NutritionService.calculateTotalNutrition(currentLog.entries);
    const manual = currentLog.manualNutrition ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
    // Manual adjustment is a signed offset on top of dish totals; clamp display ≥ 0.
    return {
      calories: Math.max(0, fromEntries.calories + manual.calories),
      protein: Math.max(0, fromEntries.protein + manual.protein),
      carbs: Math.max(0, fromEntries.carbs + manual.carbs),
      fat: Math.max(0, fromEntries.fat + manual.fat),
    };
  }, [currentLog.entries, currentLog.manualNutrition]);

  const goal = user.dailyCalories || 0;
  const macros = user.macros ?? { protein: user.proteinTarget, carbs: user.carbsTarget, fat: user.fatTarget };

  // ── Flip-to-manual-macro-adjust on the summary card ──
  const flip = useRef(new Animated.Value(0)).current;
  const [flipped, setFlipped] = useState(false);
  const toggleFlip = () => {
    void hapticSelection();
    const to = flipped ? 0 : 1;
    setFlipped(!flipped);
    Animated.timing(flip, { toValue: to, duration: 600, easing: Easing.bezier(0.4, 0.1, 0.2, 1), useNativeDriver: true }).start();
  };
  const manualAdj = currentLog.manualNutrition ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
  // Ref mirrors the manual values so hold-to-repeat always adjusts from the
  // latest total (a plain closure would go stale on the second tick).
  const manualRef = useRef(manualAdj);
  useEffect(() => {
    manualRef.current = currentLog.manualNutrition ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
  }, [currentLog.manualNutrition]);
  // Persist + cross-tab refresh are debounced so a long hold doesn't hammer storage.
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistManual = useCallback((value: typeof manualAdj) => {
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    persistTimerRef.current = setTimeout(() => {
      void DailyLogService.setManualNutrition(currentDate, value).catch((e) => logger.error('Manual adjust:', e));
      onNutritionChanged?.();
    }, 400);
  }, [currentDate, onNutritionChanged]);

  const adjustMacro = useCallback((key: keyof typeof manualAdj, delta: number) => {
    void hapticSelection();
    // No clamp — the manual adjustment can go as high or low as the user wants.
    const next = { ...manualRef.current, [key]: (manualRef.current[key] ?? 0) + delta };
    manualRef.current = next;
    setCurrentLog((p) => ({ ...p, manualNutrition: next }));
    persistManual(next);
  }, [persistManual]);

  // Press-and-hold auto-repeat: one tick on press, then ramp up while held.
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopHold = useCallback(() => {
    if (holdTimeoutRef.current) { clearTimeout(holdTimeoutRef.current); holdTimeoutRef.current = null; }
    if (holdIntervalRef.current) { clearInterval(holdIntervalRef.current); holdIntervalRef.current = null; }
  }, []);
  const startHold = useCallback((key: keyof typeof manualAdj, delta: number) => {
    stopHold();
    adjustMacro(key, delta); // immediate tick
    let ticks = 0;
    const spin = (intervalMs: number) => {
      holdIntervalRef.current = setInterval(() => {
        adjustMacro(key, delta);
        ticks += 1;
        // Accelerate after a while for large jumps.
        if (ticks === 10 && holdIntervalRef.current) {
          clearInterval(holdIntervalRef.current);
          spin(45);
        }
      }, intervalMs);
    };
    holdTimeoutRef.current = setTimeout(() => spin(95), 350);
  }, [adjustMacro, stopHold]);
  useEffect(() => stopHold, [stopHold]);
  const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
  const adjustRows: { key: keyof typeof manualAdj; label: string; step: number }[] = [
    { key: 'calories', label: 'Calories', step: 20 },
    { key: 'protein', label: 'Protein (g)', step: 5 },
    { key: 'carbs', label: 'Carbs (g)', step: 5 },
    { key: 'fat', label: 'Fat (g)', step: 5 },
  ];
  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  const dayLabel = useMemo(() => {
    if (currentDate === todayStr) return 'Today';
    if (currentDate === addDays(todayStr, -1)) return 'Yesterday';
    if (currentDate === addDays(todayStr, 1)) return 'Tomorrow';
    return parseLocalCalendarDate(currentDate).toLocaleDateString('en-US', { weekday: 'long' });
  }, [currentDate, todayStr]);
  const dateLine = parseLocalCalendarDate(currentDate).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric',
  });
  const isToday = currentDate === todayStr;
  const firstName = (user.name || '').trim().split(' ')[0] || 'there';
  // Eyebrow date, e.g. "WED · JULY 8".
  const eyebrow = useMemo(() => {
    const d = parseLocalCalendarDate(currentDate);
    const wd = d.toLocaleDateString('en-US', { weekday: 'short' });
    const md = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    return `${wd} · ${md}`.toUpperCase();
  }, [currentDate]);

  // ── Stat-grid data (today-centric) ──
  const bodyW = (weightHist.length ? weightHist[weightHist.length - 1].weight : 0) || user.weight;

  // Workout: this week's days with a logged workout (rest days excluded).
  const workoutWeek = useMemo(() => {
    const week = getCalendarWeekDateRange(todayStr);
    const byDate = new Map(weekLogs.map((l) => [l.date, l]));
    const dots = listCalendarDaysInRange(week.startDate, week.endDate).map(
      (d) => (byDate.get(d)?.exerciseMinutes ?? 0) > 0,
    );
    return { dots, count: dots.filter(Boolean).length };
  }, [weekLogs, todayStr]);
  const workoutToday = currentLog.exerciseMinutes && currentLog.exerciseMinutes > 0
    ? `${currentLog.exerciseTitle?.replace(/^Gym:.*/, 'Gym') || 'Workout'} · ${Math.round(currentLog.exerciseMinutes)} min`
    : currentLog.exerciseTitle === 'Rest day' ? 'Rest day' : 'No workout logged';

  // Steps: selected day; bar vs a daily target; estimated burn.
  const stepsToday = currentLog.steps ?? 0;
  const stepGoal = user.stepsPerWeek > 0 ? Math.round(user.stepsPerWeek / 7) : 10000;
  const stepPct = stepGoal > 0 ? Math.min(1, stepsToday / stepGoal) : 0;
  const stepBurnKcal = Math.round(stepBurn(stepsToday, bodyW, user.height));

  // ── Calories burned + live daily calorie balance (selected day) ──
  // Out = BMR + logged steps & workouts (measured activity, no TDEE double-count).
  const energy = useMemo(
    () => dayEnergy(currentLog, user, bodyW),
    [currentLog, user, bodyW],
  );

  // Weight: latest weigh-in + this-week trend.
  const weightNow = weightHist.length ? weightHist[weightHist.length - 1].weight : null;
  const weightWeek = useMemo(() => {
    const week = getCalendarWeekDateRange(todayStr);
    const inWeek = weightHist.filter((w) => w.date >= week.startDate && w.date <= week.endDate);
    const pts = weightHist.slice(-7).map((w) => w.weight);
    const delta = inWeek.length >= 2 ? inWeek[inWeek.length - 1].weight - inWeek[0].weight : null;
    return { pts, delta };
  }, [weightHist, todayStr]);

  // Colour the trend by whether the week's move is *toward* the user's goal.
  const { weightTrendColor, weightTrendIcon } = useMemo(() => {
    const d = weightWeek.delta;
    if (d == null || Math.abs(d) < 0.05) {
      return { weightTrendColor: paper.muted, weightTrendIcon: 'remove' as const };
    }
    const goal = user.goal; // 'lose' | 'maintain' | 'gain'
    const towardGoal = goal === 'lose' ? d < 0 : goal === 'gain' ? d > 0 : Math.abs(d) < 0.3;
    return {
      weightTrendColor: towardGoal ? paper.weight : paper.workout,
      weightTrendIcon: (d < 0 ? 'trending-down' : 'trending-up') as 'trending-down' | 'trending-up',
    };
  }, [weightWeek.delta, user.goal]);

  const openStat = (metric: LogMetric) => { void hapticSelection(); setStatLogMetric(metric); };

  // Double-tap a meal header to copy that meal from the previous day.
  const lastTapRef = useRef<{ meal: SectionKey; time: number }>({ meal: 'breakfast', time: 0 });
  const handleMealHeaderTap = (meal: SectionKey) => {
    const now = Date.now();
    if (lastTapRef.current.meal === meal && now - lastTapRef.current.time < 300) {
      lastTapRef.current = { meal, time: 0 };
      void copyMealFromYesterday(meal);
    } else {
      lastTapRef.current = { meal, time: now };
    }
  };

  const copyMealFromYesterday = async (meal: SectionKey) => {
    try {
      const yesterday = addDays(currentDate, -1);
      const yLog = await DailyLogService.getLogForDate(yesterday);
      const yEntries = (yLog?.entries ?? []).filter((e) => e.meal === meal);
      if (yEntries.length === 0) {
        appAlert('Nothing to copy', `No ${meal} entries in yesterday's log.`);
        return;
      }
      const existing = new Set(entriesByMeal[meal].map((e) => `${e.foodId}|${Math.round(e.amount)}`));
      const toAdd = yEntries.filter((e) => !existing.has(`${e.foodId}|${Math.round(e.amount)}`));
      if (toAdd.length === 0) {
        appAlert('Already copied', `Yesterday's ${meal} is already in this day.`);
        return;
      }
      void hapticMedium();
      for (const e of toAdd) {
        await DailyLogService.addFoodEntry({ ...e, id: createFoodEntryId(), date: currentDate, meal });
      }
      toastSuccess(`Added ${toAdd.length} item${toAdd.length === 1 ? '' : 's'} from yesterday`);
      await loadDailyLog(currentDate);
    } catch (error) {
      logger.error('Copy meal from yesterday:', error);
      appAlert('Error', error instanceof Error ? error.message : 'Could not copy yesterday.');
    }
  };

  const handleAddFood = (meal: SectionKey) => {
    void hapticLight();
    onNavigateToAdd({ type: 'search', meal, date: currentDate });
  };

  const handleEditEntry = (entry: FoodEntry) => {
    void hapticSelection();
    const isManual = entry.food.category === 'Manual' || entry.food.tags?.includes('manual');
    if (isManual) {
      setEditingManualEntry(entry);
      setManualEntryMeal((entry.meal === 'favorite' ? 'breakfast' : entry.meal) as SectionKey);
      const n = normalizeMacroRow(entry.food.nutrition);
      const amt = Math.max(1, entry.amount);
      setManualDraft({
        calories: Math.round((n.calories * amt) / 100),
        protein: Number(((n.protein * amt) / 100).toFixed(1)),
        carbs: Number(((n.carbs * amt) / 100).toFixed(1)),
        fat: Number(((n.fat * amt) / 100).toFixed(1)),
      });
      setShowManualDishCard(true);
      return;
    }
    setEditingEntry(entry);
  };

  const handleDeleteEntry = async (entry: FoodEntry) => {
    void hapticMedium();
    // Optimistically drop it from the UI, then persist — no confirmation prompt.
    setCurrentLog((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.id !== entry.id) }));
    try {
      await DailyLogService.deleteFoodEntry(entry.id, currentDate);
      await loadDailyLog(currentDate);
    } catch (error) {
      logger.error('Error deleting entry:', error);
      appAlert('Error', error instanceof Error ? error.message : 'Failed to remove entry.');
      await loadDailyLog(currentDate);
    }
  };

  const handleSaveEntry = async (updated: FoodEntry) => {
    try {
      await DailyLogService.updateFoodEntry(updated.id, updated, currentDate);
      await loadDailyLog(currentDate);
    } catch (error) {
      logger.error('Error updating entry:', error);
      appAlert('Error', error instanceof Error ? error.message : 'Failed to update entry.');
    }
  };

  const moveEntryToMeal = async (entry: FoodEntry, target: SectionKey) => {
    setMovingEntry(null);
    if (entry.meal === target) return;
    void hapticMedium();
    const moved: FoodEntry = { ...entry, meal: target };
    // Optimistically re-file it into the new meal.
    setCurrentLog((prev) => ({ ...prev, entries: prev.entries.map((e) => (e.id === entry.id ? moved : e)) }));
    try {
      await DailyLogService.updateFoodEntry(entry.id, moved, currentDate);
      await loadDailyLog(currentDate);
    } catch (error) {
      logger.error('Error moving entry:', error);
      appAlert('Error', error instanceof Error ? error.message : 'Failed to move entry.');
      await loadDailyLog(currentDate);
    }
  };

  const buildManualFood = (payload: {
    name: string; calories: number; protein: number; carbs: number; fat: number;
    servingSizeGrams?: number; servingLabel?: string;
  }) => {
    const grams = payload.servingSizeGrams && payload.servingSizeGrams > 0 ? payload.servingSizeGrams : 100;
    const scale = 100 / grams;
    const label = payload.servingLabel?.trim();
    const servings =
      payload.servingSizeGrams && payload.servingSizeGrams > 0
        ? [{ name: '100g' as const, grams: 100 }, { name: label || `1 serving (${Math.round(grams)}g)`, grams }]
        : ([{ name: 'Entry', grams: 100, description: 'Manual entry' }] as const);
    const food: Food = {
      id: `manual_${createFoodEntryId()}`,
      name: payload.name,
      description: 'Manual macro entry',
      category: 'Manual',
      tags: ['manual'],
      aliases: [],
      nutrition: {
        calories: payload.calories * scale,
        protein: payload.protein * scale,
        carbs: payload.carbs * scale,
        fat: payload.fat * scale,
      },
      defaultPieceGrams: grams,
      servingSize: payload.servingSizeGrams && payload.servingSizeGrams > 0 ? grams : undefined,
      servings: [...servings],
    };
    return { food, grams, label };
  };

  const handleManualConfirm = async (payload: any) => {
    const { food, grams, label } = buildManualFood(payload);
    if (editingManualEntry) {
      const updated: FoodEntry = {
        ...editingManualEntry,
        amount: grams,
        food: { ...editingManualEntry.food, ...food, id: editingManualEntry.food.id },
        meal: payload.meal,
      };
      await handleSaveEntry(updated);
    } else {
      await DailyLogService.addFoodEntry({
        id: createFoodEntryId(),
        foodId: food.id,
        food,
        amount: grams,
        meal: payload.meal,
        date: currentDate,
        ...(label ? { servingCount: 1, servingLabel: label } : {}),
      });
      await loadDailyLog(currentDate);
    }
    setShowManualDishCard(false);
    setEditingManualEntry(null);
  };

  const entryServingText = (e: FoodEntry) => {
    if (e.servingCount != null && e.servingLabel) {
      const n = e.servingCount % 1 === 0 ? String(e.servingCount) : e.servingCount.toFixed(1);
      return `${n} ${e.servingLabel}`;
    }
    return `${Math.round(e.amount)} g`;
  };
  const entryCalories = (e: FoodEntry) =>
    Math.round((normalizeMacroRow(e.food.nutrition).calories * e.amount) / 100);

  return (
    <View style={{ flex: 1, backgroundColor: paper.pageBg }}>
      <SmoothScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 12, paddingBottom: 110 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting header — keeps day chevrons for navigation */}
        <View style={styles.dayNav}>
          <TouchableOpacity style={styles.chevBtn} onPress={() => goToDay(-1)} accessibilityLabel="Previous day">
            <Icon name="chevron-back" size={18} color={paper.text3} />
          </TouchableOpacity>
          <View style={{ flex: 1, paddingHorizontal: 12 }}>
            <Text style={[styles.eyebrow, { fontFamily: ff(paperFont.bodySemibold) }]}>{eyebrow}</Text>
            <Text style={[styles.greeting, { fontFamily: ff(paperFont.serif) }]} numberOfLines={1}>
              {isToday ? `Good ${greetingWord()}, ${firstName}` : dayLabel}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.chevBtn, isToday && { opacity: 0.35 }]}
            disabled={isToday}
            onPress={() => goToDay(1)}
            accessibilityLabel="Next day"
          >
            <Icon name="chevron-forward" size={18} color={paper.text3} />
          </TouchableOpacity>
        </View>

        {/* Summary hero — tap to flip to manual macro adjust */}
        {/* Front: tapping anywhere flips to the manual editor. Back: only the
            left-half zone flips back, so the steppers on the right stay safe. */}
        <Pressable onPress={() => { if (!flipped) toggleFlip(); }}>
          <View style={styles.flipWrap}>
            <Animated.View
              pointerEvents={flipped ? 'none' : 'auto'}
              style={[styles.hero, styles.flipFace, { transform: [{ perspective: 1600 }, { rotateY: frontRotate }] }]}
            >
              <CaloriesRing eaten={totals.calories} goal={goal} ready={ready} />
              <View style={{ flex: 1, gap: 12 }}>
                <MacroBar label="Protein" grams={totals.protein} goal={macros.protein} color={macroColors.protein} ready={ready} />
                <MacroBar label="Carbs" grams={totals.carbs} goal={macros.carbs} color={macroColors.carbs} ready={ready} />
                <MacroBar label="Fat" grams={totals.fat} goal={macros.fat} color={macroColors.fat} ready={ready} />
              </View>
            </Animated.View>

            <Animated.View
              pointerEvents={flipped ? 'auto' : 'none'}
              style={[styles.heroBack, styles.flipFace, { transform: [{ perspective: 1600 }, { rotateY: backRotate }] }]}
            >
              {adjustRows.map((row) => (
                <View key={row.key} style={styles.adjRow}>
                  <Text style={[styles.adjLabel, { fontFamily: ff(paperFont.body) }]}>{row.label}</Text>
                  <View style={styles.adjGroup}>
                    <Pressable
                      style={styles.adjBtn}
                      onPressIn={() => startHold(row.key, -row.step)}
                      onPressOut={stopHold}
                      accessibilityLabel={`Decrease ${row.label}`}
                    >
                      <Icon name="remove" size={13} color={paper.text3} />
                    </Pressable>
                    <Text style={[styles.adjValue, { fontFamily: ff(paperFont.bodySemibold) }]}>{signed(manualAdj[row.key] ?? 0)}</Text>
                    <Pressable
                      style={styles.adjBtn}
                      onPressIn={() => startHold(row.key, row.step)}
                      onPressOut={stopHold}
                      accessibilityLabel={`Increase ${row.label}`}
                    >
                      <Icon name="add" size={13} color={paper.text3} />
                    </Pressable>
                  </View>
                </View>
              ))}
              {/* Left half → flip back. Right half is inert (steppers live there). */}
              <Pressable style={styles.backFlipZone} onPress={toggleFlip} accessibilityLabel="Back to macros" />
            </Animated.View>
          </View>
        </Pressable>
        <Text style={[styles.flipHint, { fontFamily: ff(paperFont.body) }]}>
          {flipped ? 'Tap to flip back' : 'Tap card to adjust manually'}
        </Text>
        <Text style={[styles.caption, { fontFamily: ff(paperFont.body) }]}>
          {Math.round(totals.calories).toLocaleString()} kcal eaten · {goal.toLocaleString()} kcal goal
        </Text>

        {/* Stat grid */}
        <View style={styles.statGrid}>
          {/* Workout */}
          <TouchableOpacity style={styles.statCard} activeOpacity={0.8} onPress={() => openStat('workout')}>
            <View style={styles.statTop}>
              <Text style={[styles.statLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>WORKOUT</Text>
              <Text style={[styles.statCount, { fontFamily: ff(paperFont.bodyBold), color: paper.workout }]}>{workoutWeek.count}/7</Text>
            </View>
            <View style={styles.dotRow}>
              {workoutWeek.dots.map((on, i) => (
                <View key={i} style={[styles.wkDot, { backgroundColor: on ? paper.workout : paper.workoutTint }]} />
              ))}
            </View>
            <Text style={[styles.statSub, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{workoutToday}</Text>
          </TouchableOpacity>

          {/* Steps */}
          <TouchableOpacity style={styles.statCard} activeOpacity={0.8} onPress={() => openStat('steps')}>
            <Text style={[styles.statLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>STEPS</Text>
            <Text style={[styles.statBig, { fontFamily: ff(paperFont.serifBold) }]}>{stepsToday.toLocaleString()}</Text>
            <View style={styles.statTrack}>
              <View style={[styles.statFill, { width: `${Math.round(stepPct * 100)}%`, backgroundColor: paper.steps }]} />
            </View>
            <Text style={[styles.statSub, { fontFamily: ff(paperFont.body) }]}>{stepBurnKcal > 0 ? `≈ ${stepBurnKcal} kcal burned` : `Goal ${stepGoal.toLocaleString()}`}</Text>
          </TouchableOpacity>

          {/* Weight */}
          <TouchableOpacity style={styles.statCard} activeOpacity={0.8} onPress={() => openStat('weight')}>
            <View style={styles.wHead}>
              <Text style={[styles.statLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>WEIGHT</Text>
              {weightWeek.delta != null ? (
                <View style={[styles.wTrendPill, { backgroundColor: weightTrendColor + '1E' }]}>
                  <Icon name={weightTrendIcon} size={11} color={weightTrendColor} />
                  <Text style={[styles.wTrendText, { fontFamily: ff(paperFont.bodyBold), color: weightTrendColor }]}>{Math.abs(weightWeek.delta).toFixed(1)}</Text>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 2 }}>
              <Text style={[styles.statBig, { fontFamily: ff(paperFont.serifBold) }]}>{weightNow != null ? weightNow.toFixed(1) : '—'}</Text>
              {weightNow != null ? <Text style={[styles.statUnit, { fontFamily: ff(paperFont.body) }]}>kg</Text> : null}
            </View>
            <MiniSpark points={weightWeek.pts} color={weightTrendColor} />
            <Text style={[styles.statSub, { fontFamily: ff(paperFont.body), color: paper.muted }]}>
              {weightWeek.delta != null ? 'this week' : 'Log a weigh-in'}
            </Text>
          </TouchableOpacity>

          {/* Streak (wide) */}
          <View style={[styles.statCard, styles.statWide]}>
            <View style={{ gap: 2 }}>
              <Text style={[styles.statLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>STREAK</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={[styles.statBig, { fontFamily: ff(paperFont.serifBold) }]}>{streak.count}</Text>
                <Text style={[styles.statSub, { fontFamily: ff(paperFont.body) }]}>days on track</Text>
              </View>
            </View>
            <View style={styles.dotRow}>
              {Array.from({ length: 7 }).map((_, i) => (
                <View key={i} style={[styles.streakDot, { backgroundColor: i < streak.weekLogged ? STREAK_GOLD : paper.dashed }]} />
              ))}
            </View>
          </View>
        </View>

        {/* Today's meals divider */}
        <View style={styles.mealsDivider}>
          <Icon name="chevron-down" size={18} color={paper.muted} />
          <Text style={[styles.mealsDividerText, { fontFamily: ff(paperFont.bodySemibold) }]}>
            {isToday ? "TODAY'S MEALS" : 'MEALS'}
          </Text>
        </View>

        {/* Meal cards */}
        {MEAL_ORDER.map((m) => {
          const rows = entriesByMeal[m.key];
          const t = mealTotals[m.key];
          return (
            <View key={m.key} style={styles.mealCard}>
              <Pressable
                style={styles.mealHeader}
                onPress={() => handleMealHeaderTap(m.key)}
                accessibilityLabel={`${m.label}. Double-tap to copy from yesterday`}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <Text style={[styles.mealName, { fontFamily: ff(paperFont.serif) }]}>{m.label}</Text>
                  <Text style={[styles.mealKcal, { fontFamily: ff(paperFont.bodySemibold) }]}>{Math.round(t.calories)} kcal</Text>
                </View>
                <View style={styles.mealMacroRow}>
                  {[
                    { k: 'P', v: t.protein, c: macroColors.protein },
                    { k: 'C', v: t.carbs, c: macroColors.carbs },
                    { k: 'F', v: t.fat, c: macroColors.fat },
                  ].map((x) => (
                    <View key={x.k} style={styles.mealMacroChip}>
                      <View style={[styles.macroDot, { backgroundColor: x.c }]} />
                      <Text style={[styles.mealMacroText, { fontFamily: ff(paperFont.body) }]}>
                        {x.k} {Math.round(x.v)}
                      </Text>
                    </View>
                  ))}
                </View>
              </Pressable>

              {rows.map((e) => (
                <Swipeable
                  key={e.id}
                  ref={(r) => { swipeRefs.current[e.id] = r; }}
                  renderRightActions={() => (
                    <TouchableOpacity
                      style={styles.deleteAction}
                      activeOpacity={0.85}
                      onPress={() => handleDeleteEntry(e)}
                      accessibilityLabel={`Delete ${e.food.name}`}
                    >
                      <Icon name="trash-outline" size={20} color="#fff" />
                    </TouchableOpacity>
                  )}
                  overshootRight={false}
                  // Easier + smoother: row follows the finger closely (low friction),
                  // latches open with a short pull, and needs little horizontal intent to start.
                  friction={1.4}
                  rightThreshold={24}
                  overshootFriction={8}
                  onSwipeableWillOpen={() => {
                    // Only one row open at a time.
                    if (openRowRef.current && openRowRef.current !== e.id) swipeRefs.current[openRowRef.current]?.close();
                    openRowRef.current = e.id;
                  }}
                  onSwipeableClose={() => { if (openRowRef.current === e.id) openRowRef.current = null; }}
                >
                  <TouchableOpacity
                    style={styles.dishRow}
                    activeOpacity={0.7}
                    onPress={() => {
                      // If this row's delete is showing, a tap just puts it back.
                      if (openRowRef.current === e.id) { closeOpenRow(); return; }
                      handleEditEntry(e);
                    }}
                    onLongPress={() => { void hapticMedium(); setMovingEntry(e); }}
                    delayLongPress={280}
                  >
                    <View style={styles.dishIcon}>
                      <FoodIcon iconKey={resolveFoodIconKey(e.food.name, e.food.category)} size={18} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.dishName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>
                        {e.food.name}
                      </Text>
                      <Text style={[styles.dishServing, { fontFamily: ff(paperFont.body) }]}>{entryServingText(e)}</Text>
                    </View>
                    <Text style={[styles.dishKcal, { fontFamily: ff(paperFont.bodySemibold) }]}>{entryCalories(e)}</Text>
                    <View style={styles.pencil}>
                      <Icon name="pencil" size={13} color={paper.muted3} />
                    </View>
                  </TouchableOpacity>
                </Swipeable>
              ))}

              <TouchableOpacity style={styles.addRow} activeOpacity={0.7} onPress={() => handleAddFood(m.key)}>
                <Icon name="add" size={18} color={paper.accent} />
                <Text style={[styles.addText, { fontFamily: ff(paperFont.bodySemibold) }]}>Add food</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </SmoothScrollView>

      <ManualDishCard
        visible={showManualDishCard}
        fullScreen
        initial={manualDraft}
        initialMeal={manualEntryMeal}
        initialName={editingManualEntry?.food.name}
        initialServingSize={editingManualEntry != null ? String(Math.round(editingManualEntry.amount)) : undefined}
        onClose={() => { setShowManualDishCard(false); setEditingManualEntry(null); }}
        onConfirm={(payload) => { void handleManualConfirm(payload); }}
      />

      {editingEntry ? (
        <DishCard
          food={editingEntry.food}
          initialAmountGrams={editingEntry.amount}
          initialMeal={(editingEntry.meal === 'favorite' ? 'breakfast' : editingEntry.meal) as MealKey}
          hideMealSelection
          ctaLabel="Save quantity"
          onAddToLog={async (payload) => {
            await handleSaveEntry({ ...editingEntry, amount: payload.amountGrams, meal: editingEntry.meal });
          }}
          onClose={() => setEditingEntry(null)}
        />
      ) : null}

      {/* Long-press a dish → pop it out and move it to another meal. */}
      <Modal visible={movingEntry != null} transparent animationType="fade" onRequestClose={() => setMovingEntry(null)}>
        <Pressable style={styles.moveBackdrop} onPress={() => setMovingEntry(null)}>
          <Pressable style={styles.moveSheet} onPress={() => {}}>
            {movingEntry ? (
              <>
                <View style={styles.moveLifted}>
                  <View style={styles.dishIcon}>
                    <FoodIcon iconKey={resolveFoodIconKey(movingEntry.food.name, movingEntry.food.category)} size={18} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.dishName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{movingEntry.food.name}</Text>
                    <Text style={[styles.dishServing, { fontFamily: ff(paperFont.body) }]}>{entryServingText(movingEntry)}</Text>
                  </View>
                  <Text style={[styles.dishKcal, { fontFamily: ff(paperFont.bodySemibold) }]}>{entryCalories(movingEntry)}</Text>
                </View>
                <Text style={[styles.moveTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>MOVE TO</Text>
                {MEAL_ORDER.filter((m) => m.key !== movingEntry.meal).map((m) => (
                  <TouchableOpacity key={m.key} style={styles.moveOption} activeOpacity={0.8} onPress={() => { void moveEntryToMeal(movingEntry, m.key); }}>
                    <Icon name="arrow-forward" size={16} color={paper.accent} />
                    <Text style={[styles.moveOptionText, { fontFamily: ff(paperFont.bodySemibold) }]}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={[styles.moveOption, { borderColor: paper.destructive + '55' }]}
                  activeOpacity={0.8}
                  onPress={() => { const entry = movingEntry; setMovingEntry(null); void handleDeleteEntry(entry); }}
                >
                  <Icon name="trash-outline" size={16} color={paper.destructive} />
                  <Text style={[styles.moveOptionText, { fontFamily: ff(paperFont.bodySemibold), color: paper.destructive }]}>Delete</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.moveCancel} activeOpacity={0.8} onPress={() => setMovingEntry(null)}>
                  <Text style={[styles.moveCancelText, { fontFamily: ff(paperFont.bodySemibold) }]}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Stat-card log sheets (workout / steps / weight) */}
      <LogEntrySheet
        visible={statLogMetric != null}
        metric={statLogMetric}
        date={currentDate}
        bodyWeightKg={bodyW}
        onClose={() => setStatLogMetric(null)}
        onSaved={() => { void loadDailyLog(currentDate); void loadContext(); }}
      />
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  dayNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  chevBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: paper.chipBg,
    alignItems: 'center', justifyContent: 'center',
  },
  dayName: { fontSize: 26, color: paper.text },
  dayDate: { fontSize: 12.5, color: paper.muted, marginTop: 1 },
  eyebrow: { fontSize: 11, letterSpacing: 1.4, color: paper.muted2 },
  greeting: { fontSize: 26, color: paper.text, marginTop: 1 },

  // Stat grid
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11, marginBottom: 24 },
  statCard: {
    width: '48%', flexGrow: 1, backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border,
    borderRadius: 22, padding: 15, gap: 8, minHeight: 104,
  },
  statWide: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 0 },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statLabel: { fontSize: 11, letterSpacing: 0.6, color: paper.muted },
  statCount: { fontSize: 12.5 },
  statBig: { fontSize: 26, color: paper.text, lineHeight: 28 },
  statUnit: { fontSize: 12, color: paper.muted },
  statSub: { fontSize: 11, color: paper.muted },
  wHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wTrendPill: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  wTrendText: { fontSize: 10.5 },
  statTrack: { height: 6, borderRadius: 4, backgroundColor: paper.macroTrack, overflow: 'hidden' },
  statFill: { height: 6, borderRadius: 4 },
  dotRow: { flexDirection: 'row', gap: 6 },
  wkDot: { flex: 1, height: 8, borderRadius: 4 },
  streakDot: { width: 11, height: 11, borderRadius: 6 },

  mealsDivider: { alignItems: 'center', gap: 4, marginBottom: 16 },
  mealsDividerText: { fontSize: 10.5, letterSpacing: 1, color: paper.muted },

  hero: {
    flexDirection: 'row', gap: 24, alignItems: 'center',
    backgroundColor: paper.heroCard, borderRadius: paperRadius.hero, padding: 24,
  },
  flipWrap: { height: 168, marginBottom: 6 },
  flipFace: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backfaceVisibility: 'hidden' },
  heroBack: {
    backgroundColor: paper.heroCard, borderRadius: paperRadius.hero,
    paddingHorizontal: 22, paddingVertical: 16, justifyContent: 'center', gap: 9,
  },
  adjRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  adjLabel: { fontSize: 12.5, color: paper.textValue },
  adjGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  adjBtn: { width: 26, height: 26, borderRadius: 8, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.input, alignItems: 'center', justifyContent: 'center' },
  adjValue: { minWidth: 46, textAlign: 'center', fontSize: 14, color: paper.text2 },
  backFlipZone: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%' },
  flipHint: { textAlign: 'center', fontSize: 10.5, color: paper.muted4, marginBottom: 22 },
  caption: { textAlign: 'center', fontSize: 12.5, color: paper.muted, marginBottom: 28, marginTop: -14 },
  track: { height: 7, borderRadius: 4, backgroundColor: paper.macroTrack, overflow: 'hidden' },
  trackFill: { height: 7, borderRadius: 4 },

  mealCard: {
    backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border,
    borderRadius: paperRadius.card, overflow: 'hidden', marginBottom: 14,
  },
  mealHeader: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: paper.divider, gap: 10 },
  mealName: { fontSize: 21, color: paper.text2 },
  mealKcal: { fontSize: 15, color: paper.text3 },
  mealMacroRow: { flexDirection: 'row', gap: 14 },
  mealMacroChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroDot: { width: 7, height: 7, borderRadius: 4 },
  mealMacroText: { fontSize: 12, color: paper.textValue },

  dishRow: {
    flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: paper.surface,
    paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: paper.divider,
  },
  deleteAction: {
    width: 72, backgroundColor: paper.destructive,
    alignItems: 'center', justifyContent: 'center',
  },
  dishIcon: {
    width: 34, height: 34, borderRadius: 11, backgroundColor: paper.chipBg,
    alignItems: 'center', justifyContent: 'center',
  },
  dishName: { fontSize: 15, color: paper.text2 },
  dishServing: { fontSize: 12.5, color: paper.muted, marginTop: 1 },
  dishKcal: { fontSize: 14, color: paper.textValue },

  moveBackdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.45)', justifyContent: 'flex-end' },
  moveSheet: { backgroundColor: paper.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 34 },
  moveLifted: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: paper.heroCard,
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16,
    shadowColor: '#1B1712', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.22, shadowRadius: 16, elevation: 6,
  },
  moveTitle: { fontSize: 11, letterSpacing: 1.2, color: paper.muted2, marginBottom: 10, marginLeft: 2 },
  moveOption: {
    flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: paper.border,
    backgroundColor: paper.surface, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 8,
  },
  moveOptionText: { fontSize: 15, color: paper.text2 },
  moveCancel: { height: 50, borderRadius: 14, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  moveCancelText: { fontSize: 15, color: paper.text3 },
  pencil: {
    width: 30, height: 30, borderRadius: 9, backgroundColor: paper.chipBg,
    alignItems: 'center', justifyContent: 'center',
  },

  addRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 13 },
  addText: { fontSize: 14, color: paper.accent },
});
