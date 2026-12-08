import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { DailyLogService } from '../../services/dailyLogService';
import { NutritionService } from '../../services/nutritionService';
import {
  recommendDishes, targetCalories, CRAVINGS, HUNGERS, MACROS,
  type CravingKey, type HungerKey, type MacroKey, type DishPick,
} from '../../services/dishRecommenderService';
import { toLocalCalendarDate } from '../../utils/calendarDate';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import { macroColors } from './paperTheme';
import logger from '../../utils/logger';
import type { Food, User } from '../../types';
import { paper, paperFont, usePaperTheme } from './paperTheme';
import { usePaperFonts } from './usePaperFonts';

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
  /** Parent opens the DishCard preset to this serving so the user can log it. */
  onPick: (food: Food, grams: number) => void;
}

// Display metadata (label/tag/colour/icon) keyed by the service's answer keys.
const CRAVING_UI: Record<CravingKey, { label: string; tag: string; color: string; icon: string }> = {
  desi: { label: 'Desi', tag: 'Karahi, biryani, daal', color: '#B15C3E', icon: 'restaurant-outline' },
  bbq: { label: 'BBQ & grill', tag: 'Kebabs, tikka, wings', color: '#9B7038', icon: 'flame-outline' },
  fastfood: { label: 'Fast food', tag: 'Burgers, fries, pizza', color: '#C79A3B', icon: 'fast-food-outline' },
  chinese: { label: 'Chinese', tag: 'Fried rice, noodles', color: '#6E6AB2', icon: 'nutrition-outline' },
  light: { label: 'Light & fresh', tag: 'Salads, soups, wraps', color: '#4F9B6B', icon: 'leaf-outline' },
  sweet: { label: 'Something sweet', tag: 'Kheer, ice cream, cake', color: '#C16A72', icon: 'ice-cream-outline' },
};
const HUNGER_UI: Record<HungerKey, { label: string; tag: string; icon: string }> = {
  snack: { label: 'Just a snack', tag: 'A small bite', icon: 'cafe-outline' },
  light: { label: 'Light meal', tag: 'Something modest', icon: 'restaurant-outline' },
  full: { label: 'Full meal', tag: "I'm properly hungry", icon: 'flame-outline' },
};
const MACRO_UI: Record<MacroKey, { label: string; tag: string; icon: string }> = {
  protein: { label: 'High protein', tag: 'Prioritize protein', icon: 'barbell-outline' },
  balanced: { label: 'Balanced', tag: 'A bit of everything', icon: 'options-outline' },
  lowcal: { label: 'Low calorie', tag: 'Keep it light', icon: 'leaf-outline' },
};

const WARN = '#B5502F';

/** Three-segment macro donut (by calorie share) with calories in the centre. */
function MacroRing({ p, c, f, calories, ready }: { p: number; c: number; f: number; calories: number; ready: boolean }) {
  const size = 96, stroke = 12, r = (size - stroke) / 2, C = 2 * Math.PI * r;
  const segs = [
    { v: p * 4, col: macroColors.protein },
    { v: c * 4, col: macroColors.carbs },
    { v: f * 9, col: macroColors.fat },
  ];
  const tot = segs.reduce((a, s) => a + s.v, 0) || 1;
  let acc = 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={paper.macroTrack} strokeWidth={stroke} fill="none" />
        {segs.map((s, i) => {
          const dash = (s.v / tot) * C;
          const rot = -90 + (acc / tot) * 360;
          acc += s.v;
          if (dash <= 0) return null;
          return (
            <Circle
              key={i} cx={size / 2} cy={size / 2} r={r} stroke={s.col} strokeWidth={stroke} fill="none"
              strokeDasharray={`${dash} ${C - dash}`} transform={`rotate(${rot} ${size / 2} ${size / 2})`}
            />
          );
        })}
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: ready ? paperFont.serifBold : undefined, fontSize: 26, color: paper.text, lineHeight: 28 }}>{calories}</Text>
          <Text style={{ fontFamily: ready ? paperFont.bodySemibold : undefined, fontSize: 9, letterSpacing: 0.8, color: paper.muted, marginTop: 1 }}>KCAL</Text>
        </View>
      </View>
    </View>
  );
}

export default function DishFinderScreen({ visible, user, onClose, onPick }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const [step, setStep] = useState(0); // 0 intro · 1–3 questions · 4 result
  const [craving, setCraving] = useState<CravingKey | null>(null);
  const [hunger, setHunger] = useState<HungerKey | null>(null);
  const [macro, setMacro] = useState<MacroKey | null>(null);
  const [caloriesLeft, setCaloriesLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [picks, setPicks] = useState<DishPick[]>([]);
  const [pickIdx, setPickIdx] = useState(0);
  const [target, setTarget] = useState(0);

  const reset = () => {
    setStep(0); setCraving(null); setHunger(null); setMacro(null);
    setPicks([]); setPickIdx(0); setLoading(false); setTarget(0);
  };

  useEffect(() => {
    if (!visible) return;
    reset();
    (async () => {
      try {
        const log = await DailyLogService.getLogForDate(toLocalCalendarDate());
        const eaten = log ? NutritionService.getDayTotalNutrition(log).calories : 0;
        setCaloriesLeft(Math.round((user.dailyCalories || 0) - eaten));
      } catch (e) {
        logger.error('DishFinder calories left:', e);
        setCaloriesLeft(user.dailyCalories || 0);
      }
    })();
  }, [visible, user.dailyCalories]);

  const left = caloriesLeft ?? user.dailyCalories ?? 0;
  const over = left <= 0;

  const runRecommend = async (cr: CravingKey, hu: HungerKey, ma: MacroKey) => {
    setLoading(true);
    setStep(4);
    setTarget(targetCalories(hu, left));
    try {
      const results = await recommendDishes({ craving: cr, hunger: hu, macro: ma }, left);
      setPicks(results);
      setPickIdx(0);
    } catch (e) {
      logger.error('DishFinder search:', e);
      setPicks([]);
    } finally {
      setLoading(false);
    }
  };

  const chooseCraving = (k: CravingKey) => { void hapticSelection(); setCraving(k); setStep(2); };
  const chooseHunger = (k: HungerKey) => { void hapticSelection(); setHunger(k); setStep(3); };
  const chooseMacro = (k: MacroKey) => { void hapticSelection(); setMacro(k); void runRecommend(craving!, hunger!, k); };

  const goBack = () => {
    void hapticSelection();
    if (step === 4) { setPicks([]); setStep(3); return; }
    setStep((v) => Math.max(0, v - 1));
  };

  const pick = picks[Math.min(pickIdx, Math.max(0, picks.length - 1))];

  // One swipeable page: reason + dish preview + fit-vs-target, for a single pick.
  const renderPickPage = (pk: DishPick) => {
    const cu = craving ? CRAVING_UI[craving] : CRAVING_UI.desi;
    const diff = pk.calories - target;
    const fit = Math.abs(diff) <= 15
      ? { label: 'Lands right on your target', color: paper.accent, icon: 'checkmark' }
      : diff < 0
        ? { label: `${-diff} kcal under target`, color: '#4F9B6B', icon: 'arrow-down' }
        : { label: `${diff} kcal over target`, color: WARN, icon: 'arrow-up' };
    return (
      <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <Text style={[s.reason, { fontFamily: ff(paperFont.serif) }]}>{pk.reason}</Text>
        <View style={s.previewCard}>
          <View style={[s.media, { backgroundColor: cu.color + '18' }]}>
            <View style={s.mediaIcon}>
              <Icon name={cu.icon as 'restaurant-outline'} size={30} color={cu.color} />
            </View>
            <View style={s.mediaPill}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: cu.color }} />
              <Text style={[s.mediaPillText, { fontFamily: ff(paperFont.bodySemibold) }]}>{cu.label}</Text>
            </View>
          </View>
          <View style={{ padding: 18 }}>
            <Text style={[s.dishName, { fontFamily: ff(paperFont.serifBold) }]}>{pk.food.name}</Text>
            <Text style={[s.dishSub, { fontFamily: ff(paperFont.body) }]}>Serving ≈ {pk.grams} g · portioned to your target</Text>
            <View style={s.nutRow}>
              <MacroRing p={pk.protein} c={pk.carbs} f={pk.fat} calories={pk.calories} ready={ready} />
              <View style={{ flex: 1, gap: 11 }}>
                {[
                  { label: 'Protein', g: pk.protein, col: macroColors.protein },
                  { label: 'Carbs', g: pk.carbs, col: macroColors.carbs },
                  { label: 'Fat', g: pk.fat, col: macroColors.fat },
                ].map((m) => (
                  <View key={m.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: m.col }} />
                    <Text style={[s.macroName, { fontFamily: ff(paperFont.body) }]}>{m.label}</Text>
                    <Text style={[s.macroG, { fontFamily: ff(paperFont.bodySemibold) }]}>{m.g}g</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>
        <View style={s.fitChip}>
          <View style={[s.fitIcon, { backgroundColor: fit.color + '20' }]}>
            <Icon name={fit.icon as 'checkmark'} size={17} color={fit.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.fitLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{fit.label}</Text>
            <Text style={[s.fitSub, { fontFamily: ff(paperFont.body) }]}>Target ≈ {target} kcal for this meal</Text>
          </View>
        </View>
      </SmoothScrollView>
    );
  };

  // ── Option card ──
  const OptionCard = ({ active, color, icon, label, tag, cols, onPress }: {
    active: boolean; color: string; icon: string; label: string; tag: string; cols: 1 | 2; onPress: () => void;
  }) => (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={[
        s.optCard,
        cols === 1 && { flexDirection: 'row', alignItems: 'center' },
        active ? { borderColor: color, borderWidth: 1.5, backgroundColor: color + '18' } : null,
      ]}
    >
      <View style={[s.optIcon, active && { backgroundColor: paper.surface }]}>
        <Icon name={icon as 'restaurant-outline'} size={22} color={active ? color : paper.text3} />
      </View>
      <View style={{ flex: cols === 1 ? 1 : undefined }}>
        <Text style={[s.optLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{label}</Text>
        <Text style={[s.optTag, { fontFamily: ff(paperFont.body) }]}>{tag}</Text>
      </View>
      {active ? (
        <View style={[s.optCheck, { backgroundColor: color }]}>
          <Icon name="checkmark" size={12} color="#fff" />
        </View>
      ) : null}
    </TouchableOpacity>
  );

  const qStep = step === 1 ? 1 : step === 2 ? 2 : 3;
  const qTitle = step === 1 ? 'What are you craving?' : step === 2 ? 'How hungry are you?' : 'Any macro focus?';
  const qSub = step === 1 ? "Pick the vibe you're after." : step === 2 ? 'This sets the portion size.' : "We'll rank dishes to match.";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[s.screen, { paddingTop: insets.top + 4 }]}>

        {/* ── INTRO ── */}
        {step === 0 ? (
          <View style={{ flex: 1, paddingHorizontal: 28, paddingBottom: 24 + insets.bottom }}>
            <View style={s.introTop}>
              <TouchableOpacity onPress={onClose} style={s.roundBtn} accessibilityLabel="Close">
                <Icon name="close" size={16} color={paper.text3} />
              </TouchableOpacity>
              <Text style={[s.capLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>DISH FINDER</Text>
              <View style={{ width: 36 }} />
            </View>

            <View style={{ marginTop: 'auto' }}>
              <View style={s.introIcon}>
                <Icon name="restaurant-outline" size={34} color={paper.accent} />
              </View>
              <Text style={[s.introHead, { fontFamily: ff(paperFont.serifBold) }]}>Not sure{'\n'}what to eat?</Text>
              <Text style={[s.introBody, { fontFamily: ff(paperFont.body) }]}>
                Answer three quick questions and we'll find a real dish from your food database that fits what's left in your day.
              </Text>

              <View style={s.leftPanel}>
                <View style={[s.leftIcon, { backgroundColor: (over ? WARN : paper.accent) + '20' }]}>
                  <Icon name="time-outline" size={22} color={over ? WARN : paper.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                    <Text style={[s.leftBig, { fontFamily: ff(paperFont.serifBold), color: over ? WARN : paper.text }]}>
                      {caloriesLeft == null ? '—' : Math.abs(left).toLocaleString()}
                    </Text>
                    <Text style={[s.leftUnit, { fontFamily: ff(paperFont.body) }]}>kcal {over ? 'over' : 'left'}</Text>
                  </View>
                  <Text style={[s.leftSub, { fontFamily: ff(paperFont.body) }]}>
                    {over ? "You're past today's goal — we'll suggest something light." : 'Left in today’s calorie budget.'}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={s.cta} activeOpacity={0.9} onPress={() => { void hapticMedium(); setStep(1); }}>
              <Text style={[s.ctaText, { fontFamily: ff(paperFont.bodySemibold) }]}>Find me a dish</Text>
              <Icon name="arrow-forward" size={17} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* ── QUESTIONS ── */}
        {step >= 1 && step <= 3 ? (
          <>
            <View style={{ paddingHorizontal: 24 }}>
              <View style={s.qHead}>
                <TouchableOpacity onPress={goBack} style={s.roundBtnBordered} accessibilityLabel="Back">
                  <Icon name="chevron-back" size={15} color={paper.text3} />
                </TouchableOpacity>
                <View style={s.progressWrap}>
                  {[1, 2, 3].map((i) => (
                    <View key={i} style={[s.progSeg, { backgroundColor: i <= qStep ? paper.accent : paper.macroTrack }]} />
                  ))}
                </View>
                <Text style={[s.stepLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{qStep} of 3</Text>
              </View>
              <Text style={[s.qTitle, { fontFamily: ff(paperFont.serifBold) }]}>{qTitle}</Text>
              <Text style={[s.qSub, { fontFamily: ff(paperFont.body) }]}>{qSub}</Text>
            </View>

            <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24, paddingBottom: 24 + insets.bottom }} showsVerticalScrollIndicator={false}>
              {step === 1 ? (
                <View style={s.grid2}>
                  {CRAVINGS.map((c) => {
                    const ui = CRAVING_UI[c.key];
                    return <OptionCard key={c.key} active={craving === c.key} color={ui.color} icon={ui.icon} label={ui.label} tag={ui.tag} cols={2} onPress={() => chooseCraving(c.key)} />;
                  })}
                </View>
              ) : null}
              {step === 2 ? (
                <View style={{ gap: 11 }}>
                  {HUNGERS.map((h) => {
                    const ui = HUNGER_UI[h.key];
                    return <OptionCard key={h.key} active={hunger === h.key} color={paper.accent} icon={ui.icon} label={ui.label} tag={ui.tag} cols={1} onPress={() => chooseHunger(h.key)} />;
                  })}
                </View>
              ) : null}
              {step === 3 ? (
                <View style={{ gap: 11 }}>
                  {MACROS.map((m) => {
                    const ui = MACRO_UI[m.key];
                    return <OptionCard key={m.key} active={macro === m.key} color={paper.accent} icon={ui.icon} label={ui.label} tag={ui.tag} cols={1} onPress={() => chooseMacro(m.key)} />;
                  })}
                </View>
              ) : null}
            </SmoothScrollView>
          </>
        ) : null}

        {/* ── RESULT ── */}
        {step === 4 ? (
          <>
            <View style={[s.resHead, { paddingHorizontal: 24 }]}>
              <TouchableOpacity onPress={goBack} style={s.roundBtnBordered} accessibilityLabel="Back">
                <Icon name="chevron-back" size={15} color={paper.text3} />
              </TouchableOpacity>
              <Text style={[s.capLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>YOUR PICK</Text>
              <TouchableOpacity onPress={() => { void hapticSelection(); reset(); }} style={s.roundBtnBordered} accessibilityLabel="Start over">
                <Icon name="refresh" size={15} color={paper.text3} />
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={s.loadingBox}>
                <ActivityIndicator color={paper.accent} />
                <Text style={[s.loadingText, { fontFamily: ff(paperFont.body) }]}>Finding your dish…</Text>
              </View>
            ) : pick ? (
              <>
                {renderPickPage(pick)}

                <View style={[s.footer, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
                  <View style={s.pager}>
                    {picks.map((_, i) => (
                      <View key={i} style={[s.dot, { backgroundColor: i === pickIdx ? paper.accent : paper.dashed }]} />
                    ))}
                    <Text style={[s.pagerLabel, { fontFamily: ff(paperFont.body) }]}>{pickIdx + 1} of {picks.length}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 11 }}>
                    {picks.length > 1 ? (
                      <TouchableOpacity style={s.anotherBtn} activeOpacity={0.85} onPress={() => { void hapticSelection(); setPickIdx((i) => (i + 1) % picks.length); }}>
                        <Icon name="refresh" size={16} color={paper.text3} />
                        <Text style={[s.anotherText, { fontFamily: ff(paperFont.bodySemibold) }]}>Another</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity style={s.chooseBtn} activeOpacity={0.9} onPress={() => { void hapticMedium(); onPick(pick.food, pick.grams); }}>
                      <Text style={[s.chooseText, { fontFamily: ff(paperFont.bodySemibold) }]}>Choose this dish</Text>
                      <Icon name="arrow-forward" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            ) : (
              <View style={s.emptyBox}>
                <View style={s.emptyIcon}><Icon name="search-outline" size={28} color={paper.muted3} /></View>
                <Text style={[s.emptyTitle, { fontFamily: ff(paperFont.serifBold) }]}>No match this time</Text>
                <Text style={[s.emptyBody, { fontFamily: ff(paperFont.body) }]}>We couldn't find a dish that fits those answers. Try a different craving or portion size.</Text>
                <TouchableOpacity style={s.startOver} activeOpacity={0.9} onPress={() => { void hapticSelection(); reset(); }}>
                  <Text style={[s.startOverText, { fontFamily: ff(paperFont.bodySemibold) }]}>Start over</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : null}
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },

  roundBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  roundBtnBordered: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  capLabel: { fontSize: 11, letterSpacing: 1.4, color: paper.muted },

  // intro
  introTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  introIcon: { width: 72, height: 72, borderRadius: 22, backgroundColor: paper.accent + '1F', alignItems: 'center', justifyContent: 'center', marginBottom: 26 },
  introHead: { fontSize: 42, lineHeight: 43, letterSpacing: -0.5, color: paper.text, marginBottom: 14 },
  introBody: { fontSize: 15.5, lineHeight: 25, color: paper.textValue, marginBottom: 26, maxWidth: 300 },
  leftPanel: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: paper.heroCard, borderRadius: 18, padding: 15 },
  leftIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  leftBig: { fontSize: 26, lineHeight: 28 },
  leftUnit: { fontSize: 13, color: paper.muted },
  leftSub: { fontSize: 12, color: paper.muted, marginTop: 1 },
  cta: { marginTop: 26, height: 56, borderRadius: 16, backgroundColor: paper.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  ctaText: { fontSize: 16, color: '#fff' },

  // questions
  qHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  progressWrap: { flex: 1, flexDirection: 'row', gap: 6 },
  progSeg: { flex: 1, height: 5, borderRadius: 3 },
  stepLabel: { fontSize: 12, color: paper.muted },
  qTitle: { fontSize: 30, letterSpacing: -0.3, color: paper.text, marginBottom: 4 },
  qSub: { fontSize: 14, color: paper.muted },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  optCard: { width: '47%', flexGrow: 1, gap: 12, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 18, padding: 15 },
  optIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  optLabel: { fontSize: 15, color: paper.text2 },
  optTag: { fontSize: 11.5, color: paper.muted, marginTop: 3 },
  optCheck: { position: 'absolute', top: 13, right: 13, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  // result
  resHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13, color: paper.muted },
  reason: { fontSize: 22, lineHeight: 30, color: paper.text3, marginBottom: 20, marginTop: 4 },

  previewCard: { borderWidth: 1, borderColor: paper.border, borderRadius: 24, overflow: 'hidden', backgroundColor: paper.surface, marginBottom: 16 },
  media: { width: '100%', aspectRatio: 16 / 10, alignItems: 'center', justifyContent: 'center' },
  mediaIcon: { width: 66, height: 66, borderRadius: 20, backgroundColor: paper.surface + 'E6', alignItems: 'center', justifyContent: 'center' },
  mediaPill: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper.surface + 'F2', borderRadius: 20, paddingVertical: 5, paddingHorizontal: 10 },
  mediaPillText: { fontSize: 11, color: paper.text3 },
  dishName: { fontSize: 26, letterSpacing: -0.2, color: paper.text, marginBottom: 4 },
  dishSub: { fontSize: 13, color: paper.muted },
  nutRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 18 },
  macroName: { fontSize: 13.5, color: paper.textValue, flex: 1 },
  macroG: { fontSize: 14, color: paper.text2 },

  fitChip: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: paper.heroCard, borderRadius: 16, padding: 13, marginBottom: 8 },
  fitIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  fitLabel: { fontSize: 13.5, color: paper.text3 },
  fitSub: { fontSize: 12, color: paper.muted, marginTop: 1 },

  footer: { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: paper.divider, backgroundColor: paper.pageBg },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 11 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pagerLabel: { fontSize: 11.5, color: paper.muted, marginLeft: 5 },
  anotherBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 54, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface },
  anotherText: { fontSize: 15, color: paper.text3 },
  chooseBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 54, borderRadius: 16, backgroundColor: paper.accent },
  chooseText: { fontSize: 16, color: '#fff' },

  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 15, paddingHorizontal: 40 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 26, color: paper.text2 },
  emptyBody: { fontSize: 14, lineHeight: 22, color: paper.muted, textAlign: 'center' },
  startOver: { marginTop: 6, height: 50, paddingHorizontal: 26, borderRadius: 15, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center' },
  startOverText: { fontSize: 15, color: '#fff' },
});
