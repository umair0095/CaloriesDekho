import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Pressable, ScrollView, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PanGestureHandler, State, GestureHandlerRootView, type PanGestureHandlerStateChangeEvent } from 'react-native-gesture-handler';
import Icon from '../Icon';
import RulerPicker from '../ui/RulerPicker';
import { DailyLogService } from '../../services/dailyLogService';
import {
  estimateWorkoutBurn, findWorkoutType, findWorkoutSubtype,
  WORKOUT_TYPES, INTENSITY_OPTIONS, type Intensity,
} from '../../services/energyService';
import { parseLocalCalendarDate, toLocalCalendarDate, subtractCalendarDays } from '../../utils/calendarDate';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import { showToast } from '../../lib/toast';
import logger from '../../utils/logger';
import { paper, paperFont, paperRadius } from './paperTheme';
import { usePaperFonts } from './usePaperFonts';

export type LogMetric = 'sleep' | 'workout' | 'weight' | 'steps';

const META: Record<LogMetric, { title: string; color: string; tint: string; icon: string }> = {
  sleep: { title: 'sleep', color: paper.sleep, tint: paper.sleepTint, icon: 'moon-outline' },
  workout: { title: 'workout', color: paper.workout, tint: paper.workoutTint, icon: 'pulse-outline' },
  weight: { title: 'weight', color: paper.weight, tint: paper.weightTint, icon: 'speedometer-outline' },
  steps: { title: 'steps', color: paper.steps, tint: paper.stepsTint, icon: 'footsteps-outline' },
};

const ACTIVITIES = ['Cardio', 'HIIT', 'Strength', 'Pilates'];
/** Sentinel activity for an intentional rest/recovery day (logged with 0 minutes). */
const REST_DAY = 'Rest day';
const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Abs', 'Glutes', 'Quads', 'Hamstrings', 'Calves', 'Full Body'];

/** Muscles chosen for a Gym session are encoded into the activity string, e.g. "Gym: Chest, Back". */
function parseGymMuscles(activity: string): string[] {
  return activity.startsWith('Gym:') ? activity.slice(4).split(',').map((s) => s.trim()).filter(Boolean) : [];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
type Tag = { key: string; label: string };
const toTags = (labels: string[]): Tag[] => labels.map((l) => ({ key: slug(l), label: l }));

const WEIGHT_TAGS = toTags(['After meal', 'Water weight', 'With clothes', 'Without clothes', 'Empty stomach', 'Poor sleep', 'Sore']);
const SLEEP_TAGS = toTags(['Uninterrupted', 'Deep', 'Complete', 'Restful', 'Refreshing', 'Light', 'Broken', 'Restless']);
const WORKOUT_TAGS = toTags(['Energized', 'Sore', 'Exhausted', 'Strong', 'Motivated', 'Drained', 'Sluggish', 'Pumped']);

const SLEEP_WORDS = ['Terrible sleep', 'Very poor', 'Bad sleep', 'Poor sleep', 'So-so', 'Decent', 'Good sleep', 'Great sleep', 'Excellent', 'Amazing sleep'];
const WORKOUT_WORDS = ['Terrible', 'Very rough', 'Rough', 'Below average', 'So-so', 'Decent', 'Good session', 'Great session', 'Excellent', 'Best ever'];

export default function LogEntrySheet({
  visible,
  metric,
  date,
  bodyWeightKg,
  onClose,
  onSaved,
}: {
  visible: boolean;
  metric: LogMetric | null;
  date: string;
  /** Body weight (kg) for the workout calorie-burn estimate. */
  bodyWeightKg?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const today = toLocalCalendarDate();

  const [selDate, setSelDate] = useState(date);
  const [weight, setWeight] = useState(70);
  const [sleepH, setSleepH] = useState(7);
  const [sleepM, setSleepM] = useState(20);
  const [sleepRating, setSleepRating] = useState(7);
  const [steps, setSteps] = useState(8000);
  const [activity, setActivity] = useState(''); // '' = nothing selected yet
  const [workoutMin, setWorkoutMin] = useState(30);
  const [workoutRating, setWorkoutRating] = useState(7);
  // Per-activity detail (Cardio/HIIT/Strength/Pilates): sub-type + intensity + distance.
  const [workoutSubtype, setWorkoutSubtype] = useState<string | null>(null);
  const [workoutIntensity, setWorkoutIntensity] = useState<Intensity>('moderate');
  const [workoutDistanceKm, setWorkoutDistanceKm] = useState(0);
  const [optionsActivity, setOptionsActivity] = useState<string | null>(null); // options modal open for this activity
  const [optionsDraft, setOptionsDraft] = useState<string | null>(null);
  const [showWorkoutDetails, setShowWorkoutDetails] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  // Gym muscle-group modal (workout "Gym")
  const [showGym, setShowGym] = useState(false);
  const [gymDraft, setGymDraft] = useState<string[]>([]);
  const [gymMuscles, setGymMuscles] = useState<string[]>([]);
  // compare captions
  const [lastWeight, setLastWeight] = useState<number | null>(null);
  /** Whether the viewed day already has a saved weigh-in (vs. seeded default). */
  const [weightLogged, setWeightLogged] = useState(false);
  /** Whether the viewed day has an existing entry for this metric (enables delete). */
  const [hasExisting, setHasExisting] = useState(false);
  const [prevSteps, setPrevSteps] = useState<number | null>(null);

  // ── Smooth animated open/close (native slide + fade) ──
  const { height: winH } = useWindowDimensions();
  const anim = useRef(new Animated.Value(0)).current;
  const [rendered, setRendered] = useState(visible);
  // Retain the last metric through the exit animation so the content stays
  // visible as the sheet slides out (metric goes null the instant it closes).
  const shownMetricRef = useRef(metric);
  if (metric) shownMetricRef.current = metric;
  const activeMetric = metric ?? shownMetricRef.current;
  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.timing(anim, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else if (rendered) {
      Animated.timing(anim, { toValue: 0, duration: 230, easing: Easing.in(Easing.cubic), useNativeDriver: true })
        .start(({ finished }) => { if (finished) setRendered(false); });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const sheetTranslateY = anim.interpolate({ inputRange: [0, 1], outputRange: [winH, 0] });

  const meta = activeMetric ? META[activeMetric] : META.weight;
  // Workout activity classification + live burn estimate.
  const isSubtypeActivity = findWorkoutType(activity) != null;         // Cardio / HIIT / Strength / Pilates
  const subtypeDef = findWorkoutSubtype(activity, workoutSubtype ?? undefined);
  const isDistanceSubtype = !!subtypeDef?.distance;
  const burnEst = activeMetric === 'workout' && activity !== REST_DAY
    ? estimateWorkoutBurn({
        activity, subtype: workoutSubtype ?? undefined, intensity: workoutIntensity,
        minutes: workoutMin, distanceKm: workoutDistanceKm, weightKg: bodyWeightKg ?? 0,
      })
    : 0;
  const subtypeLabel = subtypeDef?.label ?? null;
  // Can't save a workout with nothing chosen, or a type-activity with no type picked.
  const workoutIncomplete = activeMetric === 'workout' && (!activity || (isSubtypeActivity && !workoutSubtype));

  useEffect(() => { if (visible) setSelDate(date); }, [visible, date]);

  useEffect(() => {
    if (!visible || !metric) return;
    setSaved(false);
    (async () => {
      try {
        const log = await DailyLogService.getLogForDate(selDate);
        setHasExisting(
          metric === 'weight' ? !!(log?.weight && log.weight > 0)
            : metric === 'sleep' ? (log?.sleepHours ?? 0) > 0
            : metric === 'steps' ? (log?.steps ?? 0) > 0
            : (log?.exerciseMinutes ?? 0) > 0 || log?.exerciseTitle === REST_DAY,
        );
        if (metric === 'weight') {
          setTags(log?.weightFactors ?? []);
          const hist = await DailyLogService.getWeightHistory();
          const prev = hist
            .filter((w) => w.weight > 0 && w.date < selDate)
            .sort((a, b) => a.date.localeCompare(b.date))
            .pop();
          setLastWeight(prev?.weight ?? null);
          // Start on this day's entry if it exists; otherwise the last weigh-in
          // before it, so the ruler opens where you left off and only needs a nudge.
          const hasWeight = !!(log?.weight && log.weight > 0);
          setWeightLogged(hasWeight);
          setWeight(hasWeight ? log!.weight! : prev?.weight ?? 70);
        } else if (metric === 'sleep') {
          const total = Math.round((log?.sleepHours ?? 0) * 60);
          setSleepH(Math.floor(total / 60));
          setSleepM(Math.round((total % 60) / 5) * 5);
          setSleepRating(log?.sleepRating && log.sleepRating > 0 ? log.sleepRating : 7);
          setTags(log?.sleepFactors ?? []);
        } else if (metric === 'steps') {
          setSteps(log?.steps && log.steps > 0 ? log.steps : 8000);
          setTags(log?.stepFactors ?? []);
          const y = await DailyLogService.getLogForDate(subtractCalendarDays(selDate, 1));
          setPrevSteps(y?.steps && y.steps > 0 ? y.steps : null);
        } else if (metric === 'workout') {
          setWorkoutMin(log?.exerciseMinutes && log.exerciseMinutes > 0 ? log.exerciseMinutes : 30);
          const rawTitle = log?.exerciseTitle?.trim() || '';
          const isGym = rawTitle === 'Gym' || rawTitle.startsWith('Gym:');
          setActivity(rawTitle === REST_DAY ? REST_DAY : isGym ? 'Gym' : rawTitle); // '' when nothing logged
          // Prefer the dedicated field; fall back to legacy title-encoded muscles.
          setGymMuscles(log?.exerciseMuscles ?? parseGymMuscles(rawTitle));
          setWorkoutSubtype(log?.exerciseSubtype ?? null);
          setWorkoutIntensity((log?.exerciseIntensity as Intensity) || 'moderate');
          setWorkoutDistanceKm(log?.exerciseDistanceKm ?? 0);
          setWorkoutRating(log?.exerciseRating && log.exerciseRating > 0 ? log.exerciseRating : 7);
          setTags(log?.exerciseFactors ?? []);
        }
      } catch (e) {
        logger.error('LogEntrySheet prefill:', e);
      }
    })();
  }, [visible, metric, selDate]);

  const tagSet: Tag[] = useMemo(() => {
    switch (activeMetric) {
      case 'weight': return WEIGHT_TAGS;
      case 'sleep': return SLEEP_TAGS;
      case 'workout': return WORKOUT_TAGS;
      default: return [];
    }
  }, [activeMetric]);
  const tagLabel = activeMetric === 'weight' || activeMetric === 'sleep' ? 'How do you feel?' : activeMetric === 'workout' ? 'How did it feel?' : '';

  const toggleTag = (key: string) => {
    void hapticSelection();
    const adding = !tags.includes(key);
    setTags((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    setSaved(false);
    // Quick reference on how much clothing typically adds to a weigh-in.
    if (adding && metric === 'weight' && key === slug('With clothes')) {
      showToast('In Pakistan, clothes add roughly 0.3–0.5 kg in summer and about 1–2 kg in winter.', 'info', 3600);
    }
  };
  const edit = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setSaved(false); };

  // ── Per-activity workout flow: options → details ──
  const openOptions = (a: string) => {
    void hapticSelection();
    edit(setActivity)(a);
    const def = findWorkoutType(a);
    setOptionsDraft(activity === a && workoutSubtype ? workoutSubtype : def?.subtypes[0]?.key ?? null);
    setOptionsActivity(a);
  };
  const confirmOptions = () => {
    void hapticSelection();
    edit(setWorkoutSubtype)(optionsDraft);
    setOptionsActivity(null);
    setShowWorkoutDetails(true);
  };

  const isToday = selDate >= today;
  const changeDay = (delta: number) => {
    if (delta > 0 && isToday) return;
    void hapticSelection();
    setSelDate((d) => {
      const next = subtractCalendarDays(d, -delta);
      return next > today ? d : next;
    });
    setSaved(false);
  };
  const onSwipe = (e: PanGestureHandlerStateChangeEvent) => {
    if (e.nativeEvent.state !== State.END) return;
    const dx = e.nativeEvent.translationX;
    if (dx <= -50) changeDay(-1);
    else if (dx >= 50) changeDay(1);
  };

  const dateLabel = useMemo(() => {
    const d = parseLocalCalendarDate(selDate);
    if (selDate === today) return 'Today';
    if (selDate === subtractCalendarDays(today, 1)) return 'Yesterday';
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }, [selDate, today]);

  // compare sub-captions
  const weightCompare = useMemo(() => {
    // No weigh-in saved for this day yet — flag it rather than showing a diff.
    if (!weightLogged) return lastWeight != null ? `Not logged yet · last ${lastWeight.toFixed(1)} kg` : 'Not logged yet';
    if (lastWeight == null) return 'First weigh-in';
    const diff = Math.round((weight - lastWeight) * 10) / 10;
    if (Math.abs(diff) < 0.05) return 'Same as last entry';
    return `${Math.abs(diff).toFixed(1)} kg ${diff < 0 ? 'down' : 'up'} since last entry`;
  }, [weight, lastWeight, weightLogged]);
  const stepsCompare = useMemo(() => {
    if (prevSteps == null) return 'Steps today';
    const diff = steps - prevSteps;
    if (diff === 0) return 'Same as yesterday';
    return `${Math.abs(diff).toLocaleString()} steps ${diff > 0 ? 'up' : 'down'} since yesterday`;
  }, [steps, prevSteps]);

  const handleSave = async () => {
    if (!metric) return;
    if (workoutIncomplete) return;
    try {
      if (metric === 'weight') {
        await DailyLogService.setWeight(selDate, Math.round(weight * 10) / 10, undefined, tags);
      } else if (metric === 'sleep') {
        await DailyLogService.setSleep(selDate, Math.round((sleepH + sleepM / 60) * 100) / 100, undefined, tags, sleepRating);
      } else if (metric === 'steps') {
        await DailyLogService.setSteps(selDate, Math.round(steps), tags);
      } else if (metric === 'workout') {
        if (activity === REST_DAY) {
          // Intentional rest: 0 minutes, no muscles/effort/tags/details.
          await DailyLogService.setExercise(selDate, 0, REST_DAY, undefined, [], undefined, [], { subtype: undefined, intensity: undefined, distanceKm: undefined });
        } else {
          const muscles = activity === 'Gym' ? gymMuscles : [];
          const details = isSubtypeActivity
            ? { subtype: workoutSubtype ?? undefined, intensity: workoutIntensity, distanceKm: isDistanceSubtype ? workoutDistanceKm : undefined }
            : { subtype: undefined, intensity: undefined, distanceKm: undefined };
          await DailyLogService.setExercise(selDate, Math.round(workoutMin), activity, undefined, tags, workoutRating, muscles, details);
        }
      }
      setSaved(true);
      onSaved();
      setTimeout(() => onClose(), 700);
    } catch (e) {
      logger.error('LogEntrySheet save:', e);
    }
  };

  const handleDelete = async () => {
    if (!metric) return;
    void hapticMedium();
    try {
      if (metric === 'weight') await DailyLogService.clearWeight(selDate);
      else if (metric === 'sleep') await DailyLogService.clearSleep(selDate);
      else if (metric === 'steps') await DailyLogService.clearSteps(selDate);
      else if (metric === 'workout') await DailyLogService.clearExercise(selDate);
      onSaved();
      onClose();
    } catch (e) {
      logger.error('LogEntrySheet delete:', e);
    }
  };

  if (!activeMetric) return null;

  const RatingScale = ({ value, onPick, word, lowLabel, highLabel }: { value: number; onPick: (n: number) => void; word: string; lowLabel: string; highLabel: string }) => (
    <View>
      <View style={s.rowBetween}>
        <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{activeMetric === 'sleep' ? 'HOW DID YOU SLEEP?' : 'EFFORT'}</Text>
        <Text style={[s.ratingWord, { fontFamily: ff(paperFont.bodySemibold), color: meta.color }]}>{value}/10 · {word}</Text>
      </View>
      <View style={s.ratingRow}>
        {Array.from({ length: 10 }).map((_, i) => {
          const n = i + 1;
          const on = value === n;
          return (
            <TouchableOpacity
              key={n}
              style={[s.ratingChip, on ? { backgroundColor: meta.color, borderColor: meta.color } : null]}
              onPress={() => { void hapticSelection(); onPick(n); setSaved(false); }}
            >
              <Text style={[s.ratingChipText, { fontFamily: ff(paperFont.tab), color: on ? '#fff' : paper.textValue }]}>{n}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={s.rowBetween}>
        <Text style={[s.endCap, { fontFamily: ff(paperFont.body) }]}>{lowLabel}</Text>
        <Text style={[s.endCap, { fontFamily: ff(paperFont.body) }]}>{highLabel}</Text>
      </View>
    </View>
  );

  const TagChips = () =>
    tagSet.length > 0 ? (
      <View style={{ marginTop: 26 }}>
        <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold), marginBottom: 12 }]}>{tagLabel.toUpperCase()}</Text>
        <View style={s.chipWrap}>
          {tagSet.map((t) => {
            const on = tags.includes(t.key);
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => toggleTag(t.key)}
                style={[s.chip, on ? { backgroundColor: meta.color, borderColor: meta.color } : null]}
              >
                <Text style={[s.chipText, { fontFamily: ff(paperFont.bodyMedium), color: on ? '#fff' : paper.textValue }]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    ) : null;

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[s.backdrop, { opacity: anim }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View style={[s.sheet, { transform: [{ translateY: sheetTranslateY }] }]}>
          <View style={s.grabber} />

          {/* Header + date (swipe here to change day) */}
          <PanGestureHandler onHandlerStateChange={onSwipe} activeOffsetX={[-20, 20]}>
            <View style={{ paddingHorizontal: 24, paddingTop: 12 }}>
              <View style={[s.rowBetween, { marginBottom: 18 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View style={[s.iconChip, { backgroundColor: meta.tint }]}>
                    <Icon name={meta.icon as 'moon-outline'} size={20} color={meta.color} />
                  </View>
                  <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Log {meta.title}</Text>
                </View>
                <TouchableOpacity style={s.closeBtn} onPress={onClose} accessibilityLabel="Close">
                  <Icon name="close" size={18} color={paper.muted2} />
                </TouchableOpacity>
              </View>

              <View style={s.dateRow}>
                <TouchableOpacity style={s.dayArrow} onPress={() => changeDay(-1)} accessibilityLabel="Previous day">
                  <Icon name="chevron-back" size={16} color={paper.text3} />
                </TouchableOpacity>
                <View style={s.dateChip}>
                  <Icon name="calendar-outline" size={15} color={paper.text3} />
                  <Text style={[s.dateChipText, { fontFamily: ff(paperFont.bodySemibold) }]}>{dateLabel}</Text>
                </View>
                <TouchableOpacity
                  style={[s.dayArrow, isToday && { backgroundColor: 'transparent' }]}
                  disabled={isToday}
                  onPress={() => changeDay(1)}
                  accessibilityLabel="Next day"
                >
                  <Icon name="chevron-forward" size={16} color={isToday ? paper.border : paper.text3} />
                </TouchableOpacity>
              </View>
            </View>
          </PanGestureHandler>

          {/* Body */}
          <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {activeMetric === 'weight' ? (
              <View style={{ alignItems: 'center' }}>
                <View style={s.bigReadout}>
                  <Text style={[s.bigValue, { fontFamily: ff(paperFont.serifBold) }]}>{weight.toFixed(1)}</Text>
                  <Text style={[s.bigUnit, { fontFamily: ff(paperFont.bodyMedium) }]}>kg</Text>
                </View>
                <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>{weightCompare}</Text>
                <View style={{ width: '100%', marginTop: 20 }}>
                  <RulerPicker value={weight} min={0} max={150} step={0.1} majorEvery={10} formatMajorLabel={(v) => String(Math.round(v))} onChange={edit(setWeight)} indicatorColor={meta.color} tickColor={paper.muted + '55'} labelColor={paper.muted} />
                </View>
                <Text style={[s.hint, { fontFamily: ff(paperFont.body) }]}>Drag the ruler to adjust</Text>
                <View style={{ width: '100%' }}><TagChips /></View>
              </View>
            ) : null}

            {activeMetric === 'sleep' ? (
              <>
                <View style={{ alignItems: 'center' }}>
                  <Text style={[s.bigValue, { fontFamily: ff(paperFont.serifBold) }]}>{sleepH}h {String(sleepM).padStart(2, '0')}m</Text>
                  <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>Time asleep</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 14, marginTop: 30 }}>
                  <StepperCard label="HOURS" value={sleepH} ready={ready} onDec={() => edit(setSleepH)(Math.max(0, sleepH - 1))} onInc={() => edit(setSleepH)(Math.min(14, sleepH + 1))} />
                  <StepperCard label="MINUTES" value={sleepM} ready={ready} onDec={() => edit(setSleepM)((sleepM + 55) % 60)} onInc={() => edit(setSleepM)((sleepM + 5) % 60)} />
                </View>
                <View style={{ marginTop: 30 }}>
                  <RatingScale value={sleepRating} onPick={setSleepRating} word={SLEEP_WORDS[sleepRating - 1]} lowLabel="Bad" highLabel="Great" />
                </View>
                <TagChips />
              </>
            ) : null}

            {activeMetric === 'workout' ? (
              <>
                <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>ACTIVITY</Text>
                <View style={[s.chipWrap, { marginTop: 12, marginBottom: 24 }]}>
                  {ACTIVITIES.map((a) => {
                    const on = activity === a;
                    const label = on && subtypeLabel ? `${a} · ${subtypeLabel}` : a;
                    return (
                      <TouchableOpacity key={a} onPress={() => openOptions(a)} style={[s.chip, on ? { backgroundColor: meta.color, borderColor: meta.color } : null]}>
                        <Text style={[s.chipText, { fontFamily: ff(on ? paperFont.bodySemibold : paperFont.bodyMedium), color: on ? '#fff' : paper.textValue }]}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {(() => {
                    const isGym = activity === 'Gym';
                    const gymLabel = isGym && gymMuscles.length
                      ? `Gym · ${gymMuscles.slice(0, 2).join(', ')}${gymMuscles.length > 2 ? ` +${gymMuscles.length - 2}` : ''}`
                      : 'Gym';
                    return (
                      <TouchableOpacity
                        onPress={() => { void hapticSelection(); setGymDraft(isGym ? gymMuscles : []); setShowGym(true); }}
                        style={[s.chip, isGym ? { backgroundColor: meta.color, borderColor: meta.color } : null]}
                      >
                        <Text style={[s.chipText, { fontFamily: ff(isGym ? paperFont.bodySemibold : paperFont.bodyMedium), color: isGym ? '#fff' : paper.textValue }]}>{gymLabel}</Text>
                      </TouchableOpacity>
                    );
                  })()}
                  {(() => {
                    const isRest = activity === REST_DAY;
                    return (
                      <TouchableOpacity onPress={() => edit(setActivity)(REST_DAY)} style={[s.chip, isRest ? { backgroundColor: meta.color, borderColor: meta.color } : null]}>
                        <Text style={[s.chipText, { fontFamily: ff(isRest ? paperFont.bodySemibold : paperFont.bodyMedium), color: isRest ? '#fff' : paper.textValue }]}>Rest day</Text>
                      </TouchableOpacity>
                    );
                  })()}
                </View>
                {activity === REST_DAY ? (
                  <View style={s.restCard}>
                    <View style={[s.iconChip, { backgroundColor: meta.tint }]}>
                      <Icon name="bed-outline" size={20} color={meta.color} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.restTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>Recovery day</Text>
                      <Text style={[s.restBody, { fontFamily: ff(paperFont.body) }]}>No training logged — rest counts too. We'll record it for your week.</Text>
                    </View>
                  </View>
                ) : isSubtypeActivity ? (
                  // Cardio/HIIT/Strength/Pilates: the options screen opens on the
                  // activity chip; the summary only appears once a type is chosen.
                  workoutSubtype ? (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => { void hapticSelection(); setShowWorkoutDetails(true); }}
                        style={s.summaryCard}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[s.summaryTitle, { fontFamily: ff(paperFont.bodySemibold) }]}>{subtypeLabel}</Text>
                          <Text style={[s.summaryMeta, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>
                            {workoutMin} min
                            {isDistanceSubtype && workoutDistanceKm > 0 ? ` · ${workoutDistanceKm} km` : ''}
                            {` · ${INTENSITY_OPTIONS.find((o) => o.key === workoutIntensity)?.label ?? 'Moderate'}`}
                          </Text>
                        </View>
                        <Icon name="chevron-forward" size={16} color={paper.muted3} />
                      </TouchableOpacity>
                      <View style={{ height: 24 }} />
                      <RatingScale value={workoutRating} onPick={setWorkoutRating} word={WORKOUT_WORDS[workoutRating - 1]} lowLabel="Rough" highLabel="Best ever" />
                      <TagChips />
                    </>
                  ) : null
                ) : activity === 'Gym' ? (
                  <>
                    <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>DURATION</Text>
                    <View style={[s.bigStepperRow, { marginTop: 8 }]}>
                      <RoundBtn icon="remove" big onPress={() => edit(setWorkoutMin)(Math.max(0, workoutMin - 5))} />
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                        <Text style={[s.bigValue, { fontFamily: ff(paperFont.serifBold) }]}>{workoutMin}</Text>
                        <Text style={[s.bigUnit, { fontFamily: ff(paperFont.bodyMedium) }]}>min</Text>
                      </View>
                      <RoundBtn icon="add" big onPress={() => edit(setWorkoutMin)(Math.min(360, workoutMin + 5))} />
                    </View>
                    <View style={{ height: 24 }} />
                    <RatingScale value={workoutRating} onPick={setWorkoutRating} word={WORKOUT_WORDS[workoutRating - 1]} lowLabel="Rough" highLabel="Best ever" />
                    <TagChips />
                  </>
                ) : null}
              </>
            ) : null}

            {activeMetric === 'steps' ? (
              <View style={{ alignItems: 'center' }}>
                <View style={s.bigReadout}>
                  <Text style={[s.bigValue, { fontFamily: ff(paperFont.serifBold) }]}>{steps.toLocaleString()}</Text>
                  <Text style={[s.bigUnit, { fontFamily: ff(paperFont.bodyMedium) }]}>steps</Text>
                </View>
                <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>{stepsCompare}</Text>
                <View style={s.bigStepperRow}>
                  <RoundBtn icon="remove" big onPress={() => edit(setSteps)(Math.max(0, steps - 100))} />
                  <Text style={[s.bigStepLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>± 100</Text>
                  <RoundBtn icon="add" big onPress={() => edit(setSteps)(Math.min(99999, steps + 100))} />
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={[s.saveBar, { paddingBottom: Math.max(24, insets.bottom + 8) }]}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity activeOpacity={0.9} disabled={workoutIncomplete} onPress={handleSave} style={[s.saveBtn, { flex: 1 }, workoutIncomplete && { opacity: 0.4 }, saved ? { backgroundColor: paper.loggedBg } : { backgroundColor: meta.color, shadowColor: meta.color }]}>
                <Text style={[s.saveText, { fontFamily: ff(paperFont.bodySemibold), color: saved ? paper.loggedText : '#fff' }]}>{saved ? 'Saved' : 'Save entry'}</Text>
              </TouchableOpacity>
              {hasExisting ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleDelete}
                  style={s.deleteBtn}
                  accessibilityLabel={`Delete ${meta.title} entry`}
                >
                  <Icon name="trash-outline" size={20} color={paper.destructive} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Muscle groups modal (Workout → Gym) */}
          {showGym ? (
            <View style={s.otherOverlay}>
              <Pressable style={{ flex: 1 }} onPress={() => setShowGym(false)} />
              <View style={[s.otherSheet, { paddingBottom: Math.max(30, insets.bottom + 12) }]}>
                <View style={s.grabber} />
                <Text style={[s.otherTitle, { fontFamily: ff(paperFont.serif) }]}>Muscle groups</Text>
                <Text style={[s.otherDesc, { fontFamily: ff(paperFont.body) }]}>Select everything you trained. You can pick more than one.</Text>
                <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                  <View style={s.chipWrap}>
                    {MUSCLES.map((m) => {
                      const on = gymDraft.includes(m);
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => { void hapticSelection(); setGymDraft((d) => (d.includes(m) ? d.filter((x) => x !== m) : [...d, m])); }}
                          style={[s.chip, on ? { backgroundColor: meta.color, borderColor: meta.color } : null]}
                        >
                          <Text style={[s.chipText, { fontFamily: ff(on ? paperFont.bodySemibold : paperFont.bodyMedium), color: on ? '#fff' : paper.textValue }]}>{m}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
                  <TouchableOpacity style={s.otherCancel} onPress={() => setShowGym(false)}>
                    <Text style={[s.otherCancelText, { fontFamily: ff(paperFont.bodySemibold) }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      const ordered = MUSCLES.filter((m) => gymDraft.includes(m));
                      setGymMuscles(ordered);
                      edit(setActivity)('Gym');
                      setShowGym(false);
                    }}
                    style={[s.otherAdd, { backgroundColor: meta.color }]}
                  >
                    <Text style={[s.otherAddText, { fontFamily: ff(paperFont.bodySemibold), color: '#fff' }]}>Done</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : null}

          {/* Options modal — choose a sub-type for the activity */}
          {optionsActivity ? (() => {
            const def = findWorkoutType(optionsActivity);
            return (
              <View style={s.otherOverlay}>
                <Pressable style={{ flex: 1 }} onPress={() => setOptionsActivity(null)} />
                <View style={[s.otherSheet, { paddingBottom: Math.max(30, insets.bottom + 12) }]}>
                  <View style={s.grabber} />
                  <Text style={[s.otherTitle, { fontFamily: ff(paperFont.serif) }]}>{def?.label ?? 'Activity'}</Text>
                  <Text style={[s.otherDesc, { fontFamily: ff(paperFont.body) }]}>What kind of {def?.label.toLowerCase()} was it?</Text>
                  <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                    <View style={s.chipWrap}>
                      {def?.subtypes.map((sub) => {
                        const on = optionsDraft === sub.key;
                        return (
                          <TouchableOpacity
                            key={sub.key}
                            onPress={() => { void hapticSelection(); setOptionsDraft(sub.key); }}
                            style={[s.chip, on ? { backgroundColor: meta.color, borderColor: meta.color } : null]}
                          >
                            <Text style={[s.chipText, { fontFamily: ff(on ? paperFont.bodySemibold : paperFont.bodyMedium), color: on ? '#fff' : paper.textValue }]}>{sub.label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
                    <TouchableOpacity style={s.otherCancel} onPress={() => setOptionsActivity(null)}>
                      <Text style={[s.otherCancelText, { fontFamily: ff(paperFont.bodySemibold) }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity disabled={!optionsDraft} onPress={confirmOptions} style={[s.otherAdd, { backgroundColor: meta.color, opacity: optionsDraft ? 1 : 0.4 }]}>
                      <Text style={[s.otherAddText, { fontFamily: ff(paperFont.bodySemibold), color: '#fff' }]}>Continue</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })() : null}

          {/* Details modal — intensity, distance, duration + live burn */}
          {showWorkoutDetails ? (
            <View style={s.otherOverlay}>
              <Pressable style={{ flex: 1 }} onPress={() => setShowWorkoutDetails(false)} />
              <View style={[s.otherSheet, { paddingBottom: Math.max(30, insets.bottom + 12) }]}>
                <View style={s.grabber} />
                <Text style={[s.otherTitle, { fontFamily: ff(paperFont.serif) }]}>{subtypeLabel ?? 'Details'}</Text>
                <Text style={[s.otherDesc, { fontFamily: ff(paperFont.body) }]}>Set the effort and details for an accurate estimate.</Text>
                <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                  {/* Duration */}
                  <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>TIME ELAPSED</Text>
                  <View style={[s.bigStepperRow, { marginTop: 8, marginBottom: 20 }]}>
                    <RoundBtn icon="remove" big onPress={() => edit(setWorkoutMin)(Math.max(0, workoutMin - 5))} />
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                      <Text style={[s.bigValue, { fontFamily: ff(paperFont.serifBold) }]}>{workoutMin}</Text>
                      <Text style={[s.bigUnit, { fontFamily: ff(paperFont.bodyMedium) }]}>min</Text>
                    </View>
                    <RoundBtn icon="add" big onPress={() => edit(setWorkoutMin)(Math.min(360, workoutMin + 5))} />
                  </View>

                  {/* Distance (distance subtypes only) */}
                  {isDistanceSubtype ? (
                    <>
                      <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>DISTANCE COVERED</Text>
                      <View style={[s.bigStepperRow, { marginTop: 8, marginBottom: 6 }]}>
                        <RoundBtn icon="remove" big onPress={() => edit(setWorkoutDistanceKm)(Math.max(0, Math.round((workoutDistanceKm - 0.5) * 10) / 10))} />
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                          <Text style={[s.bigValue, { fontFamily: ff(paperFont.serifBold) }]}>{workoutDistanceKm.toFixed(1)}</Text>
                          <Text style={[s.bigUnit, { fontFamily: ff(paperFont.bodyMedium) }]}>km</Text>
                        </View>
                        <RoundBtn icon="add" big onPress={() => edit(setWorkoutDistanceKm)(Math.min(200, Math.round((workoutDistanceKm + 0.5) * 10) / 10))} />
                      </View>
                      {workoutDistanceKm > 0 && workoutMin > 0 ? (
                        <Text style={[s.paceHint, { fontFamily: ff(paperFont.body) }]}>
                          ≈ {(workoutDistanceKm / (workoutMin / 60)).toFixed(1)} km/h
                        </Text>
                      ) : null}
                      <View style={{ height: 20 }} />
                    </>
                  ) : null}

                  {/* Intensity */}
                  <Text style={[s.uLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>INTENSITY</Text>
                  <View style={{ gap: 8, marginTop: 10 }}>
                    {INTENSITY_OPTIONS.map((o) => {
                      const on = workoutIntensity === o.key;
                      return (
                        <TouchableOpacity
                          key={o.key}
                          onPress={() => { void hapticSelection(); edit(setWorkoutIntensity)(o.key); }}
                          style={[s.intensityRow, on ? { borderColor: meta.color, backgroundColor: meta.color + '14' } : null]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[s.intensityLabel, { fontFamily: ff(paperFont.bodySemibold), color: on ? meta.color : paper.text2 }]}>{o.label}</Text>
                            <Text style={[s.intensityNote, { fontFamily: ff(paperFont.body) }]}>{o.note}</Text>
                          </View>
                          {on ? <Icon name="checkmark-circle" size={20} color={meta.color} /> : <View style={{ width: 20 }} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {burnEst > 0 ? (
                    <Text style={[s.burnEst, { fontFamily: ff(paperFont.bodySemibold), color: meta.color, marginTop: 18 }]}>≈ {burnEst.toLocaleString()} kcal burned</Text>
                  ) : null}
                </ScrollView>
                <TouchableOpacity onPress={() => { void hapticSelection(); setShowWorkoutDetails(false); }} style={[s.otherAdd, { backgroundColor: meta.color, marginTop: 16 }]}>
                  <Text style={[s.otherAddText, { fontFamily: ff(paperFont.bodySemibold), color: '#fff' }]}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function StepperCard({ label, value, ready, onDec, onInc }: { label: string; value: number; ready: boolean; onDec: () => void; onInc: () => void }) {
  return (
    <View style={s.stepperCard}>
      <Text style={[s.stepperLabel, { fontFamily: ready ? paperFont.bodySemibold : undefined }]}>{label}</Text>
      <Text style={[s.stepperValue, { fontFamily: ready ? paperFont.serifBold : undefined }]}>{value}</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        <RoundBtn icon="remove" onPress={onDec} />
        <RoundBtn icon="add" onPress={onInc} />
      </View>
    </View>
  );
}

function RoundBtn({ icon, onPress, big }: { icon: string; onPress: () => void; big?: boolean }) {
  const d = big ? 54 : 40;
  return (
    <TouchableOpacity onPress={() => { void hapticSelection(); onPress(); }} style={[s.roundBtn, { width: d, height: d, borderRadius: d / 2 }]}>
      <Icon name={icon as 'add'} size={big ? 22 : 18} color={paper.text3} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(36,30,24,0.4)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: paper.surface,
    borderTopLeftRadius: paperRadius.sheet, borderTopRightRadius: paperRadius.sheet,
    shadowColor: '#2E2821', shadowOffset: { width: 0, height: -12 }, shadowOpacity: 0.22, shadowRadius: 30, elevation: 20,
  },
  grabber: { width: 38, height: 5, borderRadius: 3, backgroundColor: paper.dashed, alignSelf: 'center', marginTop: 10 },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconChip: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, color: paper.text },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },

  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  dayArrow: { width: 36, height: 36, borderRadius: 11, backgroundColor: paper.trackBg, alignItems: 'center', justifyContent: 'center' },
  dateChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: paper.trackBg, borderRadius: 12, paddingVertical: 9 },
  dateChipText: { fontSize: 13, color: paper.text3 },

  bigReadout: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 12 },
  bigValue: { fontSize: 56, color: paper.text, lineHeight: 60, marginTop: 12 },
  bigUnit: { fontSize: 20, color: paper.muted, marginBottom: 10 },
  sub: { fontSize: 13, color: paper.muted, marginTop: 10 },
  hint: { fontSize: 11, color: paper.muted4, marginTop: 14, letterSpacing: 0.3 },

  uLabel: { fontSize: 11, letterSpacing: 1.2, color: paper.muted },
  ratingWord: { fontSize: 13 },
  ratingRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
  ratingChip: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.chipBg },
  ratingChipText: { fontSize: 12.5 },
  endCap: { fontSize: 10.5, color: paper.muted4, marginTop: 7 },

  bigStepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginTop: 18, paddingHorizontal: 20 },
  bigStepLabel: { fontSize: 13, letterSpacing: 1, color: paper.muted },

  stepperCard: { flex: 1, borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 20, padding: 16, alignItems: 'center' },
  stepperLabel: { fontSize: 11, letterSpacing: 1, color: paper.muted },
  stepperValue: { fontSize: 40, color: paper.text, marginTop: 4 },

  roundBtn: { borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.input, alignItems: 'center', justifyContent: 'center' },

  burnEst: { textAlign: 'center', fontSize: 13, marginTop: 10 },
  summaryCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: paper.trackBg, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 },
  summaryTitle: { fontSize: 15, color: paper.text2 },
  summaryMeta: { fontSize: 12.5, color: paper.muted, marginTop: 2 },
  summaryBurn: { fontSize: 14 },
  paceHint: { textAlign: 'center', fontSize: 12, color: paper.muted, marginTop: 2 },
  intensityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: paper.border, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  intensityLabel: { fontSize: 14.5 },
  intensityNote: { fontSize: 12, color: paper.muted, marginTop: 1 },
  restCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: paper.trackBg, borderRadius: 18, padding: 16, marginBottom: 8 },
  restTitle: { fontSize: 15, color: paper.text2 },
  restBody: { fontSize: 12.5, color: paper.muted, marginTop: 2, lineHeight: 18 },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: paper.border, backgroundColor: paper.chipBg, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11 },
  chipText: { fontSize: 14 },

  saveBar: { paddingHorizontal: 24, paddingTop: 14, borderTopWidth: 1, borderTopColor: paper.divider },
  saveBtn: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.28, shadowRadius: 20, elevation: 5 },
  deleteBtn: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: paper.destructive + '55', backgroundColor: paper.destructive + '12', alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16 },

  otherOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(36,30,24,0.45)', justifyContent: 'flex-end' },
  otherSheet: { backgroundColor: paper.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 12 },
  otherTitle: { fontSize: 22, color: paper.text, marginBottom: 6 },
  otherDesc: { fontSize: 13, color: paper.muted, marginBottom: 18 },
  otherCancel: { flex: 1, height: 52, borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  otherCancelText: { fontSize: 15, color: paper.text3 },
  otherAdd: { flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  otherAddText: { fontSize: 15 },
});
