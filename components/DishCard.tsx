import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Linking,
  Image,
  Platform,
  StyleSheet,
  Modal,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Food } from '../types';
import Icon from './Icon';
import SmoothScrollView from './ui/SmoothScrollView';
import { hapticSelection, hapticMedium } from '../utils/haptics';
import { useSupabaseAuth } from '../hooks/useSupabaseAuth';
import { FavoriteService } from '../services/favoriteService';
import { toastSuccess } from '../lib/toast';
import { normalizeMacroRow } from '../utils/nutritionNumbers';
import logger from '../utils/logger';
import { appAlert } from '../lib/appAlert';
import { paper, paperFont, paperRadius, mealHues, type MealKey } from './paper/paperTheme';
import { usePaperFonts } from './paper/usePaperFonts';

interface DishCardProps {
  food: Food;
  onAddToLog: (payload: {
    food: Food;
    amountGrams: number;
    meal: string;
    selectedUnit: '100g' | 'serving';
    servingGrams?: number;
    servingNutrition?: Food['nutrition'];
    servingCount?: number;
    servingLabel?: string;
  }) => void | Promise<void>;
  onClose: () => void;
  initialAmountGrams?: number;
  initialMeal?: MealKey;
  hideMealSelection?: boolean;
  ctaLabel?: string;
}

type Macro = { calories: number; protein: number; carbs: number; fat: number };
type ServingOpt = {
  key: string;
  label: string;
  grams: number;
  nut: Macro;
  description?: string;
  isServing: boolean;
};

const MEALS: { key: MealKey; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'partly-sunny-outline' },
  { key: 'lunch', label: 'Lunch', icon: 'sunny-outline' },
  { key: 'dinner', label: 'Dinner', icon: 'moon-outline' },
  { key: 'snack', label: 'Snacks', icon: 'fast-food-outline' },
];

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Donut ring showing the three macros by calorie share, calories in the centre. */
function MacroRing({ nut, ready }: { nut: Macro; ready: boolean }) {
  const size = 112;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;

  const pCal = nut.protein * 4;
  const cCal = nut.carbs * 4;
  const fCal = nut.fat * 9;
  const total = pCal + cCal + fCal || 1;
  const segs = [
    { frac: pCal / total, color: paper.protein },
    { frac: cCal / total, color: paper.carbs },
    { frac: fCal / total, color: paper.fat },
  ];

  let offset = 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={paper.ringTrack} strokeWidth={stroke} fill="none" />
        {segs.map((s, i) => {
          const len = s.frac * C;
          const el = (
            <Circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={s.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
          offset += len;
          return el;
        })}
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: ready ? paperFont.serifBold : undefined, fontSize: 34, color: paper.text, lineHeight: 38 }}>
            {Math.round(nut.calories)}
          </Text>
          <Text
            style={{
              fontFamily: ready ? paperFont.bodySemibold : undefined,
              fontSize: 10.5,
              letterSpacing: 1,
              color: paper.muted,
              marginTop: 1,
            }}
          >
            KCAL
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function DishCard({
  food,
  onAddToLog,
  onClose,
  initialMeal,
  hideMealSelection = false,
  ctaLabel,
}: DishCardProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);

  const per100 = useMemo(() => normalizeMacroRow(food.nutrition), [food]);
  const hasPer100 = [per100.calories, per100.protein, per100.carbs, per100.fat].some((v) => v > 0);

  // Build the serving-size dropdown options from the dish's real servings, plus a
  // per-100 g option when the food carries per-100 g macros.
  const options = useMemo<ServingOpt[]>(() => {
    const out: ServingOpt[] = [];
    (food.servings ?? []).forEach((s, i) => {
      const grams = s.grams && s.grams > 0 ? s.grams : food.defaultPieceGrams ?? 100;
      const nut: Macro = s.nutrition
        ? normalizeMacroRow(s.nutrition)
        : {
            calories: (per100.calories * grams) / 100,
            protein: (per100.protein * grams) / 100,
            carbs: (per100.carbs * grams) / 100,
            fat: (per100.fat * grams) / 100,
          };
      out.push({
        key: `s${i}`,
        label: s.name?.trim() || `Serving ${i + 1}`,
        grams,
        nut,
        description: s.description?.trim() || (s.grams ? `1 serving = ${s.grams} g` : undefined),
        isServing: true,
      });
    });
    if (hasPer100) {
      out.push({
        key: '100g',
        label: '100 g portion',
        grams: 100,
        nut: per100,
        description: 'Per 100 g of this dish.',
        isServing: false,
      });
    }
    if (out.length === 0) {
      out.push({ key: 'none', label: '1 serving', grams: 100, nut: per100, isServing: false });
    }
    return out;
  }, [food, per100, hasPer100]);

  const [optIndex, setOptIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [meal, setMeal] = useState<MealKey>(initialMeal ?? 'lunch');
  const [favorite, setFavorite] = useState(false);
  const [logged, setLogged] = useState(false);

  const { user: authUser } = useSupabaseAuth();
  useEffect(() => {
    let alive = true;
    if (authUser?.id) {
      void FavoriteService.isFavorite(authUser.id, food.id).then((f) => { if (alive) setFavorite(f); });
    }
    return () => { alive = false; };
  }, [authUser?.id, food.id]);

  const toggleFavorite = async () => {
    void hapticSelection();
    if (!authUser?.id) { setFavorite((f) => !f); return; }
    const next = await FavoriteService.toggleFavorite(authUser.id, food);
    setFavorite(next);
    toastSuccess(next ? 'Added to favorites' : 'Removed from favorites');
  };
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const opt = options[Math.min(optIndex, options.length - 1)];
  const cur: Macro = {
    calories: opt.nut.calories * qty,
    protein: opt.nut.protein * qty,
    carbs: opt.nut.carbs * qty,
    fat: opt.nut.fat * qty,
  };

  const pCal = cur.protein * 4;
  const cCal = cur.carbs * 4;
  const fCal = cur.fat * 9;
  const totalCal = pCal + cCal + fCal || 1;
  const pPct = Math.round((pCal / totalCal) * 100);
  const cPct = Math.round((cCal / totalCal) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  const resetLogged = () => setLogged(false);

  // Serving quantity: 0.1 steps, floor at 0.1, no upper limit.
  const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  const stepQty = useCallback((dir: 1 | -1) => {
    void hapticSelection();
    setQty((q) => {
      const n = Math.round((q + dir * 0.1) * 10) / 10;
      return n < 0.1 ? 0.1 : n;
    });
    setLogged(false);
  }, []);
  // Press-and-hold auto-repeat (with per-tick haptic), mirroring the macro steppers.
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopHold = useCallback(() => {
    if (holdTimeoutRef.current) { clearTimeout(holdTimeoutRef.current); holdTimeoutRef.current = null; }
    if (holdIntervalRef.current) { clearInterval(holdIntervalRef.current); holdIntervalRef.current = null; }
  }, []);
  const startHold = useCallback((dir: 1 | -1) => {
    stopHold();
    stepQty(dir);
    let ticks = 0;
    const spin = (ms: number) => {
      holdIntervalRef.current = setInterval(() => {
        stepQty(dir);
        ticks += 1;
        if (ticks === 10 && holdIntervalRef.current) { clearInterval(holdIntervalRef.current); spin(45); }
      }, ms);
    };
    holdTimeoutRef.current = setTimeout(() => spin(95), 350);
  }, [stepQty, stopHold]);
  useEffect(() => stopHold, [stopHold]);

  // ── Video ──
  const videoLink = food.youtubeLink || food.sourceUrl;
  const isYouTube = (u?: string) => !!u && /youtube\.com|youtu\.be/i.test(u);
  const ytId = (u: string) => {
    const m =
      u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/) ||
      u.match(/youtube\.com\/.*[?&]v=([^&\n?#]+)/);
    return m?.[1] ?? null;
  };
  const thumbnail =
    videoLink && isYouTube(videoLink) && ytId(videoLink)
      ? `https://img.youtube.com/vi/${ytId(videoLink)}/maxresdefault.jpg`
      : null;
  const openVideo = async () => {
    if (!videoLink) return;
    try {
      const ok = await Linking.canOpenURL(videoLink);
      if (ok) await Linking.openURL(videoLink);
      else appAlert('Error', 'Unable to open video link');
    } catch (e) {
      logger.error('DishCard video:', e);
      appAlert('Error', 'Failed to open video link');
    }
  };

  const chefName = food.cookedBy?.trim() || food.brand?.trim() || null;

  const handleLog = async () => {
    void hapticMedium();
    try {
      await onAddToLog({
        food,
        amountGrams: opt.grams * qty,
        meal,
        selectedUnit: opt.isServing ? 'serving' : '100g',
        servingGrams: opt.isServing ? opt.grams : undefined,
        servingNutrition: opt.isServing ? opt.nut : undefined,
        servingCount: opt.isServing ? qty : undefined,
        servingLabel: opt.isServing ? opt.label : undefined,
      });
    } catch {
      return; // parent surfaces the error
    }
    setLogged(true);
    setTimeout(() => onClose(), 950);
  };

  const s = styles;
  const mealColor = mealHues[meal].color;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen" statusBarTranslucent>
      <GestureHandlerRootView style={[s.root, { paddingTop: insets.top }]}>
        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 40 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Top nav */}
          <View style={s.navRow}>
            <TouchableOpacity onPress={() => { void hapticSelection(); onClose(); }} style={s.navBtn} accessibilityLabel="Back">
              <Icon name="chevron-back" size={20} color={paper.text3} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { void toggleFavorite(); }}
              style={s.navBtn}
              accessibilityLabel="Favorite"
            >
              <Icon name={favorite ? 'heart' : 'heart-outline'} size={19} color={favorite ? paper.workout : paper.text3} />
            </TouchableOpacity>
          </View>

          {/* 2. Video thumbnail */}
          <View style={[s.thumb, { width: width - 48 }]}>
            {thumbnail ? (
              <Image source={{ uri: thumbnail }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <View style={[StyleSheet.absoluteFill, s.thumbPlaceholder]}>
                <Icon name="restaurant-outline" size={34} color={paper.muted3} />
              </View>
            )}
            {videoLink ? (
              <TouchableOpacity style={s.playBtn} onPress={openVideo} activeOpacity={0.85} accessibilityLabel="Play video">
                <Icon name="play" size={24} color={paper.accent} style={{ marginLeft: 3 }} />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* 3. Chef row */}
          {chefName ? (
            <View style={s.chefRow}>
              <View style={s.chefAvatar}>
                <Text style={[s.chefInitials, { fontFamily: ff(paperFont.bodySemibold) }]}>
                  {chefName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text style={[s.chefName, { fontFamily: ff(paperFont.bodySemibold) }]}>{chefName}</Text>
            </View>
          ) : null}

          {/* 4. Dish name */}
          <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>{food.name}</Text>

          {/* 5. Description */}
          {food.description?.trim() ? (
            <Text style={[s.desc, { fontFamily: ff(paperFont.body) }]}>{food.description.trim()}</Text>
          ) : null}

          <View style={[s.divider, { marginTop: 24, marginBottom: 24 }]} />

          {/* 7. Serving control */}
          <View style={s.servingHeader}>
            <Text style={[s.sectionTitle, { fontFamily: ff(paperFont.serif) }]}>Serving</Text>
            <Text style={[s.servingReadout, { fontFamily: ff(paperFont.body) }]}>
              {Math.round(opt.grams * qty)} g
            </Text>
          </View>

          <View style={s.controlRow}>
            <TouchableOpacity
              style={s.dropdown}
              activeOpacity={0.85}
              disabled={options.length <= 1}
              onPress={() => { void hapticSelection(); setDropdownOpen(true); }}
            >
              <Text style={[s.dropdownText, { fontFamily: ff(paperFont.bodyMedium) }]} numberOfLines={1}>
                {opt.label}
              </Text>
              {options.length > 1 ? <Icon name="chevron-down" size={16} color={paper.muted3} /> : null}
            </TouchableOpacity>

            <View style={s.stepper}>
              <Pressable
                style={s.stepperBtn}
                onPressIn={() => startHold(-1)}
                onPressOut={stopHold}
                accessibilityLabel="Decrease servings"
              >
                <Icon name="remove" size={18} color={paper.text3} />
              </Pressable>
              <Text style={[s.stepperVal, { fontFamily: ff(paperFont.bodySemibold) }]}>{fmtQty(qty)}</Text>
              <Pressable
                style={s.stepperBtn}
                onPressIn={() => startHold(1)}
                onPressOut={stopHold}
                accessibilityLabel="Increase servings"
              >
                <Icon name="add" size={18} color={paper.text3} />
              </Pressable>
            </View>
          </View>

          {/* 8. Serving description */}
          {opt.description ? (
            <View style={s.servingDescRow}>
              <Icon name="checkmark-circle-outline" size={16} color={paper.accent} />
              <Text style={[s.servingDesc, { fontFamily: ff(paperFont.body) }]}>{opt.description}</Text>
            </View>
          ) : null}

          {/* 9. Nutrition ring card */}
          <View style={s.nutCard}>
            <MacroRing nut={cur} ready={ready} />
            <View style={s.legend}>
              {[
                { label: 'Protein', g: cur.protein, pct: pPct, color: paper.protein },
                { label: 'Carbs', g: cur.carbs, pct: cPct, color: paper.carbs },
                { label: 'Fat', g: cur.fat, pct: fPct, color: paper.fat },
              ].map((m) => (
                <View key={m.label} style={s.legendRow}>
                  <View style={[s.dot, { backgroundColor: m.color }]} />
                  <Text style={[s.legendLabel, { fontFamily: ff(paperFont.body) }]}>{m.label}</Text>
                  <Text style={[s.legendGrams, { fontFamily: ff(paperFont.bodySemibold) }]}>{Math.round(m.g)}g</Text>
                  <Text style={[s.legendPct, { fontFamily: ff(paperFont.body) }]}>{m.pct}%</Text>
                </View>
              ))}
            </View>
          </View>

          {/* 10 + 11. Meal picker */}
          {!hideMealSelection ? (
            <>
              <View style={[s.divider, { marginTop: 4, marginBottom: 24 }]} />
              <Text style={[s.logToLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>LOG TO</Text>
              <View style={s.mealRow}>
                {MEALS.map((m) => {
                  const active = meal === m.key;
                  const hue = mealHues[m.key];
                  return (
                    <TouchableOpacity
                      key={m.key}
                      activeOpacity={0.85}
                      onPress={() => { void hapticSelection(); setMeal(m.key); resetLogged(); }}
                      style={[
                        s.mealTile,
                        active
                          ? { backgroundColor: hue.color, borderColor: 'transparent' }
                          : { backgroundColor: hue.tint, borderColor: paper.border },
                      ]}
                    >
                      <Icon name={m.icon as 'sunny-outline'} size={18} color={active ? '#fff' : hue.color} />
                      <Text
                        style={[
                          s.mealLabel,
                          { fontFamily: ff(paperFont.tab), color: active ? '#fff' : hue.color },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          {/* 12. Log button */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleLog}
            style={[
              s.logBtn,
              logged
                ? { backgroundColor: paper.loggedBg }
                : { backgroundColor: mealColor, shadowColor: mealColor },
            ]}
          >
            <Text style={[s.logBtnText, { fontFamily: ff(paperFont.bodySemibold), color: logged ? paper.loggedText : '#fff' }]}>
              {logged ? `Added to ${capitalize(meal)}` : ctaLabel ?? `Log to ${capitalize(meal)}`}
            </Text>
          </TouchableOpacity>
        </SmoothScrollView>

        {/* Serving dropdown */}
        <Modal visible={dropdownOpen} transparent animationType="fade" onRequestClose={() => setDropdownOpen(false)}>
          <Pressable style={s.ddBackdrop} onPress={() => setDropdownOpen(false)}>
            <View style={s.ddSheet}>
              {options.map((o, i) => {
                const active = i === optIndex;
                return (
                  <TouchableOpacity
                    key={o.key}
                    style={s.ddRow}
                    onPress={() => {
                      void hapticSelection();
                      setOptIndex(i);
                      setDropdownOpen(false);
                      resetLogged();
                    }}
                  >
                    <Text style={[s.ddRowText, { fontFamily: ff(paperFont.bodyMedium), color: active ? paper.accent : paper.text3 }]}>
                      {o.label}
                    </Text>
                    <Text style={[s.ddRowMeta, { fontFamily: ff(paperFont.body) }]}>{Math.round(o.nut.calories)} kcal</Text>
                    {active ? <Icon name="checkmark" size={18} color={paper.accent} /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Modal>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: paper.surface },

  navRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: paper.chipBg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  thumb: {
    aspectRatio: 4 / 3,
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 24,
    backgroundColor: paper.trackBg,
  },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  playBtn: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 66,
    height: 66,
    borderRadius: 33,
    marginLeft: -33,
    marginTop: -33,
    backgroundColor: 'rgba(254,252,249,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2E2821',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 6,
  },

  chefRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 },
  chefAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: paper.chipBg,
    borderWidth: 1,
    borderColor: paper.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chefInitials: { fontSize: 15, color: paper.text3 },
  chefName: { fontSize: 14, color: paper.text3 },

  title: { fontSize: 34, lineHeight: 38, letterSpacing: -0.3, color: paper.text, marginBottom: 12 },
  desc: { fontSize: 15, lineHeight: 24, color: paper.textSecondary },

  divider: { height: 1, backgroundColor: paper.border },

  servingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 },
  sectionTitle: { fontSize: 22, color: paper.text2 },
  servingReadout: { fontSize: 13, color: paper.muted },

  controlRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  dropdown: {
    flex: 1,
    height: 52,
    borderWidth: 1,
    borderColor: paper.borderStrong,
    borderRadius: 16,
    backgroundColor: paper.input,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: { fontSize: 15, color: paper.text2, flex: 1 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: paper.borderStrong,
    borderRadius: 16,
    backgroundColor: paper.input,
  },
  stepperBtn: { width: 38, height: 50, alignItems: 'center', justifyContent: 'center' },
  stepperVal: { minWidth: 26, textAlign: 'center', fontSize: 16, color: paper.text2 },

  servingDescRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', marginBottom: 28 },
  servingDesc: { flex: 1, fontSize: 13, lineHeight: 19, color: paper.textSecondary2 },

  nutCard: {
    flexDirection: 'row',
    gap: 24,
    alignItems: 'center',
    backgroundColor: paper.heroCard,
    borderRadius: 24,
    padding: 24,
    marginBottom: 28,
  },
  legend: { flex: 1, gap: 14 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 14, color: paper.textValue },
  legendGrams: { fontSize: 15, color: paper.text2 },
  legendPct: { width: 34, textAlign: 'right', fontSize: 12, color: paper.muted4 },

  logToLabel: { fontSize: 12, letterSpacing: 1.2, color: paper.muted, marginBottom: 12 },
  mealRow: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  mealTile: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  mealLabel: { fontSize: 10.5, letterSpacing: 0.2 },

  logBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 5,
  },
  logBtnText: { fontSize: 16, letterSpacing: 0.2 },

  ddBackdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.35)', justifyContent: 'center', paddingHorizontal: 40 },
  ddSheet: { backgroundColor: paper.surface, borderRadius: 18, paddingVertical: 6, overflow: 'hidden' },
  ddRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 14 },
  ddRowText: { flex: 1, fontSize: 15 },
  ddRowMeta: { fontSize: 13, color: paper.muted },
});
