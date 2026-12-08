import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Polyline, Circle, Line } from 'react-native-svg';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { NutritionService } from '../../services/nutritionService';
import { stepBurn, workoutBurn } from '../../services/energyService';
import { parseLocalCalendarDate, listCalendarDaysInRange } from '../../utils/calendarDate';
import { tagLabel } from '../paper/logTags';
import type { DailyLog, User } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

export type WeighIn = { date: string; weight: number };

interface Props {
  visible: boolean;
  user: User;
  /** Which week is being recapped: "this week" | "last week" | "N weeks ago". */
  weekLabel: string;
  weekLogs: DailyLog[];
  weightHistory: WeighIn[];
  startW: number | null;
  curW: number | null;
  targetW: number | null;
  weightProgress: number | null;
  daysToGoal: number | null;
  /** Actual weight change during the recap week (kg; negative = lost). */
  weekWeightDelta: number | null;
  rangeStart: string;
  rangeEnd: string;
  onClose: () => void;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : 0);
const fmtDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const fmtHM = (min: number) => {
  const m = Math.max(0, Math.round(min));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};

const CLOSED = 100; // % offscreen right

export default function InsightsScreen({
  visible, user, weekLabel, weekLogs, weightHistory, startW, curW, targetW, weightProgress, daysToGoal, weekWeightDelta, rangeStart, rangeEnd, onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);

  const slide = React.useRef(new Animated.Value(CLOSED)).current;
  const [mounted, setMounted] = React.useState(visible);
  React.useEffect(() => {
    if (visible) {
      setMounted(true);
      slide.setValue(CLOSED);
      Animated.timing(slide, { toValue: 0, duration: 380, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(slide, { toValue: CLOSED, duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true })
        .start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const model = useMemo(() => buildInsights({ user, weekLabel, weekLogs, weightHistory, startW, curW, targetW, weightProgress, daysToGoal, weekWeightDelta, rangeStart, rangeEnd }), [user, weekLabel, weekLogs, weightHistory, startW, curW, targetW, weightProgress, daysToGoal, weekWeightDelta, rangeStart, rangeEnd]);
  const { width } = useWindowDimensions();
  const translateX = slide.interpolate({ inputRange: [0, CLOSED], outputRange: [0, width] });

  if (!mounted) return null;

  const rangeLabel = `${fmtDate(parseLocalCalendarDate(rangeStart))} – ${fmtDate(parseLocalCalendarDate(rangeEnd))}`;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[s.screen, { paddingTop: insets.top + 6, transform: [{ translateX }] }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={onClose} style={s.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={16} color={paper.text3} />
          </TouchableOpacity>
          <View>
            <Text style={[s.title, { fontFamily: ff(paperFont.serif) }]}>Insights</Text>
            <Text style={[s.sub, { fontFamily: ff(paperFont.body) }]}>{rangeLabel} · {model.daysLogged} {model.daysLogged === 1 ? 'day' : 'days'} logged</Text>
          </View>
        </View>

        <SmoothScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 28 + insets.bottom }} showsVerticalScrollIndicator={false}>
          {/* This week hero */}
          <View style={s.hero}>
            <Text style={[s.heroLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{weekLabel.toUpperCase()}</Text>
            <Text style={[s.heroText, { fontFamily: ff(paperFont.serif) }]}>{model.summary}</Text>
          </View>

          {/* Weight trend */}
          {model.hasWeight ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>WEIGHT TREND</Text>
              <View style={s.weightCard}>
                <View style={s.weightTop}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                    <Text style={[s.weightBig, { fontFamily: ff(paperFont.serifBold) }]}>{model.curW?.toFixed(1)}</Text>
                    <Text style={[s.weightUnit, { fontFamily: ff(paperFont.body) }]}>kg</Text>
                  </View>
                  {model.weekChange != null ? (
                    <View style={[s.ratePill, { backgroundColor: model.losing ? paper.weightTint : paper.workoutTint }]}>
                      <Text style={[s.ratePillText, { fontFamily: ff(paperFont.bodyBold), color: model.losing ? paper.accent : paper.workout }]}>
≈ {model.weekChange < 0 ? '−' : '+'}{Math.abs(model.weekChange).toFixed(1)} kg est.
                      </Text>
                    </View>
                  ) : null}
                </View>
                <TrendChart points={model.chartPoints} color={paper.accent} track={paper.dashed} />
                <View style={s.weightFoot}>
                  <Text style={[s.weightFootText, { fontFamily: ff(paperFont.body) }]}>Started {startW?.toFixed(1)}</Text>
                  <Text style={[s.weightFootText, { fontFamily: ff(paperFont.body) }]}>Goal {targetW != null ? targetW.toFixed(1) : '—'}</Text>
                </View>
                {model.projection ? (
                  <View style={s.projRow}>
                    <View style={s.projIcon}><Icon name="calendar-outline" size={17} color={paper.accent} /></View>
                    <Text style={[s.projText, { fontFamily: ff(paperFont.body) }]}>{model.projection}</Text>
                  </View>
                ) : null}
              </View>
            </>
          ) : null}

          {/* Targets */}
          <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>STICKING TO YOUR TARGETS</Text>
          <View style={s.targetsCard}>
            {model.bars.map((b) => (
              <View key={b.label}>
                <View style={s.barHead}>
                  <Text style={[s.barLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{b.label}</Text>
                  <Text style={[s.barMeta, { fontFamily: ff(paperFont.body) }]}>
                    {b.meta}{b.tail ? <Text style={{ color: b.tailColor, fontFamily: ff(paperFont.bodySemibold) }}> · {b.tail}</Text> : null}
                  </Text>
                </View>
                <View style={s.barTrack}>
                  <View style={[s.barFill, { width: `${Math.round(b.pct * 100)}%`, backgroundColor: b.color }]} />
                </View>
              </View>
            ))}
          </View>

          {/* Activity TDEE + step/workout goal verdicts */}
          {model.activityTdee != null || model.goals.length > 0 ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>ACTIVITY & TDEE</Text>
              <View style={s.tdeeCard}>
                {model.activityTdee != null ? (
                  <View style={s.tdeeTop}>
                    <View style={s.tdeeIcon}><Icon name="flame-outline" size={18} color={paper.accent} /></View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                        <Text style={[s.tdeeBig, { fontFamily: ff(paperFont.serifBold) }]}>{model.activityTdee.toLocaleString()}</Text>
                        <Text style={[s.tdeeUnit, { fontFamily: ff(paperFont.body) }]}>kcal / day est.</Text>
                      </View>
                      <Text style={[s.tdeeSub, { fontFamily: ff(paperFont.body) }]}>From your BMR plus {weekLabel}’s logged steps & workouts.</Text>
                    </View>
                  </View>
                ) : null}
                {model.goals.map((g, i) => (
                  <View key={i} style={[s.goalRow, (i > 0 || model.activityTdee != null) && s.goalDivider]}>
                    <View style={[s.goalIcon, { backgroundColor: g.color + '20' }]}>
                      <Icon name={g.icon as 'checkmark-circle-outline'} size={16} color={g.color} />
                    </View>
                    <Text style={[s.goalBody, { fontFamily: ff(paperFont.body) }]}>{g.body}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {/* Training, day by day */}
          {model.trainingWeek.some((t) => t.trained) ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>WHAT YOU TRAINED, DAY BY DAY</Text>
              <View style={s.panel}>
                {model.trainingWeek.map((t, i) => (
                  <View key={i} style={s.trainRow}>
                    <Text style={[s.trainDay, { fontFamily: ff(paperFont.bodySemibold) }]}>{t.day}</Text>
                    <View style={[s.splitTag, { backgroundColor: t.color + '26' }]}>
                      <Text style={[s.splitTagText, { fontFamily: ff(paperFont.bodySemibold), color: t.color }]}>{t.split}</Text>
                    </View>
                    <Text style={[s.trainDetail, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{t.detail}</Text>
                    <Text style={[s.trainMin, { fontFamily: ff(paperFont.body) }]}>{t.minutes}</Text>
                  </View>
                ))}
                <View style={s.panelNoteRow}>
                  <View style={s.panelNoteIcon}><Icon name="barbell-outline" size={16} color={paper.muted} /></View>
                  <Text style={[s.panelNote, { fontFamily: ff(paperFont.body) }]}>{model.trainingNote}</Text>
                </View>
              </View>
            </>
          ) : null}

          {/* Steps, day by day */}
          {model.stepsByDay.some((x) => x.steps > 0) ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>STEPS, DAY BY DAY</Text>
              <View style={s.panel}>
                <View style={s.stepsHead}>
                  <Text style={[s.stepsHeadText, { fontFamily: ff(paperFont.body) }]}>{model.avgSteps.toLocaleString()} avg / {model.stepGoal.toLocaleString()} goal</Text>
                  <View style={[s.pill, { backgroundColor: paper.carbs + '26' }]}>
                    <Text style={[s.pillText, { fontFamily: ff(paperFont.bodySemibold), color: paper.carbs }]}>{model.stepsDaysHit} of 7 days</Text>
                  </View>
                </View>
                <View style={s.stepsRow}>
                  {model.stepsByDay.map((d, i) => (
                    <View key={i} style={s.stepCol}>
                      <Text style={[s.stepVal, { fontFamily: ff(paperFont.body) }]}>{d.label}</Text>
                      <View style={s.stepBarTrack}>
                        <View style={[s.stepBarFill, { height: `${Math.max(3, Math.round((d.steps / model.maxSteps) * 100))}%`, backgroundColor: d.steps > 0 ? d.color : paper.macroTrack }]} />
                      </View>
                      <Text style={[s.stepDow, { fontFamily: ff(paperFont.body) }]}>{d.day.slice(0, 2)}</Text>
                    </View>
                  ))}
                </View>
                <Text style={[s.panelBody, { fontFamily: ff(paperFont.body) }]}>{model.stepsNote}</Text>
              </View>
            </>
          ) : null}

          {/* Sleep — avg + per-night table */}
          {model.sleep ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>HOW YOU SLEPT</Text>
              <View style={s.sleepPanel}>
                <View style={s.sleepHead}>
                  <View style={s.sleepIcon}><Icon name="moon-outline" size={20} color={paper.sleep} /></View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                      <Text style={[s.sleepBig, { fontFamily: ff(paperFont.serifBold) }]}>{model.sleep.avg}</Text>
                      <Text style={[s.sleepUnit, { fontFamily: ff(paperFont.body) }]}>avg sleep</Text>
                    </View>
                    <Text style={[s.sleepSub, { fontFamily: ff(paperFont.body) }]}>{model.sleep.line}</Text>
                  </View>
                </View>
                <View style={s.sleepTable}>
                  {model.sleepNights.map((n, i) => (
                    <View key={i} style={[s.sleepTableRow, i % 2 === 0 && s.sleepTableAlt, n.short && s.sleepTableShort]}>
                      <Text style={[s.sleepCell, { width: 40, fontFamily: ff(paperFont.bodySemibold), color: n.short ? paper.flame : paper.text3 }]}>{n.day}</Text>
                      <Text style={[s.sleepCell, { width: 68, fontFamily: ff(paperFont.body), color: n.short ? paper.flame : paper.textValue }]}>{n.sleep}</Text>
                      <Text style={[s.sleepCell, { flex: 1, fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{n.note}</Text>
                    </View>
                  ))}
                </View>
                {model.sleepNote ? <Text style={[s.panelBody, { fontFamily: ff(paperFont.body) }]}>{model.sleepNote}</Text> : null}
              </View>
            </>
          ) : null}

          {/* What's working */}
          {model.wins.length > 0 ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>WHAT'S WORKING</Text>
              <View style={{ gap: 12, marginBottom: model.focus.length > 0 ? 22 : 0 }}>
                {model.wins.map((t, i) => (
                  <View key={`w${i}`} style={s.tipCard}>
                    <View style={[s.tipIcon, { backgroundColor: t.tint }]}>
                      <Icon name={t.icon as 'flame-outline'} size={18} color={t.color} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.tipTitle, { fontFamily: ff(paperFont.serif) }]}>{t.title}</Text>
                      <Text style={[s.tipBody, { fontFamily: ff(paperFont.body) }]}>{t.body}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {/* What to work on */}
          {model.focus.length > 0 ? (
            <>
              <Text style={[s.groupLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>WHAT TO WORK ON NEXT</Text>
              <View style={{ gap: 12 }}>
                {model.focus.map((t, i) => (
                  <View key={`f${i}`} style={s.tipCard}>
                    <View style={[s.tipIcon, { backgroundColor: t.tint }]}>
                      <Icon name={t.icon as 'flame-outline'} size={18} color={t.color} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.tipTitle, { fontFamily: ff(paperFont.serif) }]}>{t.title}</Text>
                      <Text style={[s.tipBody, { fontFamily: ff(paperFont.body) }]}>{t.body}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </SmoothScrollView>
      </Animated.View>
    </Modal>
  );
}

function TrendChart({ points, color, track }: { points: number[]; color: string; track: string }) {
  const W = 300, H = 80;
  if (points.length < 2) {
    return <View style={{ height: H, alignItems: 'center', justifyContent: 'center' }} />;
  }
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const xs = points.map((_, i) => (i / (points.length - 1)) * (W - 24) + 12);
  const ys = points.map((p) => 12 + (1 - (p - min) / span) * (H - 24));
  const poly = xs.map((x, i) => `${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
  const lastX = xs[xs.length - 1], lastY = ys[ys.length - 1];
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <Line x1={0} y1={H - 15} x2={W} y2={H - 15} stroke={track} strokeWidth={1} strokeDasharray="3 4" />
      <Polyline points={poly} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={lastX} cy={lastY} r={8} fill={color} opacity={0.18} />
      <Circle cx={lastX} cy={lastY} r={4.5} fill={color} />
    </Svg>
  );
}

// ── Real-data derivation ──
type Bar = { label: string; meta: string; tail?: string; tailColor?: string; pct: number; color: string };
type Tip = { icon: string; color: string; tint: string; title: string; body: string };

function buildInsights(p: {
  user: User; weekLabel: string; weekLogs: DailyLog[]; weightHistory: WeighIn[];
  startW: number | null; curW: number | null; targetW: number | null;
  weightProgress: number | null; daysToGoal: number | null; weekWeightDelta: number | null;
  rangeStart: string; rangeEnd: string;
}) {
  const { user, weekLabel, weekLogs, weightHistory, startW, curW, targetW, daysToGoal, weekWeightDelta, rangeStart, rangeEnd } = p;
  const firstName = (user.name || '').trim().split(' ')[0];

  const dayN = weekLogs
    .filter((l) => NutritionService.isDayWithFoodOrManualMacros(l))
    .map((l) => NutritionService.getDayTotalNutrition(l));
  const daysLogged = dayN.length;
  const avgCal = Math.round(mean(dayN.map((n) => n.calories)));
  const avgProtein = Math.round(mean(dayN.map((n) => n.protein)));

  const goalCal = user.dailyCalories || 0;
  const proteinTarget = user.macros?.protein ?? user.proteinTarget ?? 0;
  const stepsTarget = user.stepsPerWeek > 0 ? Math.round(user.stepsPerWeek / 7) : 0;
  const workoutTargetMin = (user.gymHoursPerWeek || 0) * 60;

  const calWithin = goalCal > 0 ? dayN.filter((n) => n.calories > 0 && n.calories <= goalCal).length : 0;
  const proteinHit = proteinTarget > 0 ? dayN.filter((n) => n.protein >= proteinTarget).length : 0;

  const stepDays = weekLogs.filter((l) => (l.steps ?? 0) > 0).map((l) => l.steps!);
  const avgSteps = Math.round(mean(stepDays));
  const workoutMin = weekLogs.reduce((a, l) => a + (l.exerciseMinutes ?? 0), 0);
  const sessions = weekLogs.filter((l) => (l.exerciseMinutes ?? 0) > 0).length;

  // ── Per-day breakdowns (training / steps / protein / sleep) ──
  const wd = (d: string) => parseLocalCalendarDate(d).toLocaleDateString('en-US', { weekday: 'short' });
  const byDate = new Map(weekLogs.map((l) => [l.date, l]));
  const weekDayList = listCalendarDaysInRange(rangeStart, rangeEnd);
  const fmtK = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

  // Training, day by day — classify the muscles into a Push/Pull/Legs split.
  const MUSCLE_CAT: Record<string, 'push' | 'pull' | 'legs' | 'core'> = {
    chest: 'push', shoulders: 'push', triceps: 'push',
    back: 'pull', biceps: 'pull', forearms: 'pull',
    quads: 'legs', glutes: 'legs', hamstrings: 'legs', calves: 'legs', abs: 'core',
  };
  const splitColor = (split: string) =>
    split === 'Legs' ? paper.fat : split === 'Full body' ? paper.carbs : split === 'Rest' || split === '—' ? paper.muted : paper.accent;
  const classifySplit = (muscles: string[], title: string): string => {
    if (muscles.map((m) => m.toLowerCase()).includes('full body')) return 'Full body';
    const cats = new Set(muscles.map((m) => MUSCLE_CAT[m.toLowerCase()]).filter(Boolean));
    if (cats.size === 1) { const c = [...cats][0]; return c === 'push' ? 'Push' : c === 'pull' ? 'Pull' : c === 'legs' ? 'Legs' : 'Core'; }
    if (cats.size > 1) return 'Full body';
    return title || 'Workout';
  };
  const trainingWeek = weekDayList.map((d) => {
    const log = byDate.get(d);
    const min = Math.round(log?.exerciseMinutes ?? 0);
    const title = (log?.exerciseTitle ?? '').replace(/^Gym:\s*/i, '').trim();
    if (min > 0) {
      const muscles = log?.exerciseMuscles ?? [];
      const split = classifySplit(muscles, title);
      return { day: wd(d), split, color: splitColor(split), detail: muscles.length ? muscles.join(' · ') : title || 'Workout', minutes: `${min}m`, trained: true };
    }
    if (title === 'Rest day') return { day: wd(d), split: 'Rest', color: paper.muted, detail: 'Recovery day', minutes: '—', trained: false };
    return { day: wd(d), split: '—', color: paper.muted, detail: 'No workout logged', minutes: '—', trained: false };
  });
  const trainedCount = trainingWeek.filter((t) => t.trained).length;
  const trainingNote = trainedCount > 0
    ? `${trainedCount} session${trainedCount === 1 ? '' : 's'} across the week — ${fmtHM(workoutMin)} of training, ${7 - trainedCount} rest day${7 - trainedCount === 1 ? '' : 's'}.`
    : 'No workouts logged this week.';

  // Steps, day by day — goal-aware colouring + value labels.
  const stepGoal = stepsTarget > 0 ? stepsTarget : 10000;
  const stepsByDay = weekDayList.map((d) => {
    const steps = byDate.get(d)?.steps ?? 0;
    const color = steps >= stepGoal ? paper.accent : steps >= stepGoal * 0.6 ? paper.carbs : paper.fat;
    return { day: wd(d), steps, label: steps > 0 ? fmtK(steps) : '', color, hit: steps >= stepGoal };
  });
  const maxSteps = Math.max(1, stepGoal, ...stepsByDay.map((x) => x.steps));
  const stepsDaysHit = stepsByDay.filter((x) => x.hit).length;
  const loggedStepDays = stepsByDay.filter((x) => x.steps > 0);
  const lowStepDay = loggedStepDays.length ? loggedStepDays.reduce((a, b) => (b.steps < a.steps ? b : a)) : null;
  const stepsNote = lowStepDay && loggedStepDays.length >= 2
    ? `${lowStepDay.day} was your quietest day at ${fmtK(lowStepDay.steps)} — an easy one to nudge up next week.`
    : loggedStepDays.length === 0 ? 'No steps logged this week.' : `Averaging ${avgSteps.toLocaleString()} a day.`;

  // Sleep, per night + a factual pattern summary.
  const sleepNights = weekDayList.map((d) => {
    const log = byDate.get(d);
    const h = log?.sleepHours ?? 0;
    const rating = log?.sleepRating ?? 0;
    const factors = log?.sleepFactors ?? [];
    return {
      day: wd(d),
      sleep: h > 0 ? fmtHM(Math.round(h * 60)) : '—',
      note: h <= 0 ? '—' : rating > 0 ? `Rated ${rating}/10` : factors.length ? `“${tagLabel(factors[0])}”` : 'Logged',
      short: h > 0 && h < 6,
    };
  });
  const sleptHrs = weekLogs.filter((l) => (l.sleepHours ?? 0) > 0).map((l) => l.sleepHours!);
  const sleepNote = sleptHrs.length >= 2
    ? `You ranged from ${fmtHM(Math.round(Math.min(...sleptHrs) * 60))} to ${fmtHM(Math.round(Math.max(...sleptHrs) * 60))} across ${sleptHrs.length} logged nights.`
    : sleptHrs.length === 1 ? 'One night logged this week.' : null;

  // ── Activity-based TDEE + goal verdicts ──
  // TDEE ≈ BMR + the average daily burn from the week's logged steps & workouts.
  const bodyW = (curW && curW > 0 ? curW : user.weight) || 0;
  const totalStepBurn = weekLogs.reduce((a, l) => a + stepBurn(l.steps ?? 0, bodyW, user.height), 0);
  const totalWorkoutBurn = weekLogs.reduce((a, l) => a + workoutBurn(l, bodyW), 0);
  const avgActiveBurn = (totalStepBurn + totalWorkoutBurn) / 7;
  const activityTdee = user.bmr > 0 && bodyW > 0 ? Math.round(user.bmr + avgActiveBurn) : null;

  // Did the user hit their step / workout targets last week, or should they
  // readjust? Verdicts are factual comparisons of their logged activity vs goal.
  type Goal = { icon: string; color: string; body: string };
  const goals: Goal[] = [];
  const MET_C = paper.accent, RAISE_C = paper.steps, UNDER_C = paper.flame;
  if (stepsTarget > 0) {
    const ratio = avgSteps / stepsTarget;
    if (ratio >= 1.15) goals.push({ icon: 'trending-up-outline', color: RAISE_C, body: `Averaged ${avgSteps.toLocaleString()} steps — comfortably past your ${stepsTarget.toLocaleString()} goal. Consider raising it.` });
    else if (avgSteps >= stepsTarget) goals.push({ icon: 'checkmark-circle-outline', color: MET_C, body: `Hit your ${stepsTarget.toLocaleString()} daily step goal (avg ${avgSteps.toLocaleString()}). Nicely dialed in.` });
    else if (ratio >= 0.85) goals.push({ icon: 'footsteps-outline', color: MET_C, body: `Averaged ${avgSteps.toLocaleString()} — just short of ${stepsTarget.toLocaleString()}. A short walk closes the gap.` });
    else goals.push({ icon: 'footsteps-outline', color: UNDER_C, body: `Averaged ${avgSteps.toLocaleString()} vs a ${stepsTarget.toLocaleString()} goal. Push a bit harder, or set a target you can hit daily.` });
  }
  if (workoutTargetMin > 0) {
    const ratio = workoutMin / workoutTargetMin;
    const goalH = user.gymHoursPerWeek;
    if (ratio >= 1.2) goals.push({ icon: 'trending-up-outline', color: RAISE_C, body: `Logged ${fmtHM(workoutMin)} across ${sessions} session${sessions === 1 ? '' : 's'} — past your ${goalH} h/week. Room to raise the goal.` });
    else if (workoutMin >= workoutTargetMin) goals.push({ icon: 'checkmark-circle-outline', color: MET_C, body: `Hit your ${goalH} h/week training goal (${fmtHM(workoutMin)}). Strong week.` });
    else if (ratio >= 0.7) goals.push({ icon: 'barbell-outline', color: MET_C, body: `${fmtHM(workoutMin)} of your ${goalH} h/week — one more session gets you there.` });
    else goals.push({ icon: 'barbell-outline', color: UNDER_C, body: `Only ${fmtHM(workoutMin)} vs a ${goalH} h/week goal. Add sessions, or scale the goal to something sustainable.` });
  }

  // Sleep
  const sleepDays = weekLogs.filter((l) => (l.sleepHours ?? 0) > 0);
  const avgSleepH = mean(sleepDays.map((l) => l.sleepHours!));
  const avgSleepRating = Math.round(mean(sleepDays.map((l) => l.sleepRating ?? 0).filter((r) => r > 0)));
  const tagCounts = new Map<string, number>();
  sleepDays.forEach((l) => (l.sleepFactors ?? []).forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)));
  const topTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const sleep = sleepDays.length > 0 ? {
    avg: fmtHM(Math.round(avgSleepH * 60)),
    line: [
      avgSleepRating > 0 ? `Rated ${avgSleepRating}/10` : null,
      topTag ? `“${tagLabel(topTag)}” most nights` : null,
    ].filter(Boolean).join(' · ') || `Logged ${weekLabel}`,
  } : null;

  // Weight rate from history span
  const wh = [...weightHistory].filter((w) => w.weight > 0).sort((a, b) => a.date.localeCompare(b.date));
  let ratePerWeek: number | null = null;
  if (wh.length >= 2) {
    const first = wh[0], last = wh[wh.length - 1];
    const days = Math.max(1, (parseLocalCalendarDate(last.date).getTime() - parseLocalCalendarDate(first.date).getTime()) / 86400000);
    ratePerWeek = ((last.weight - first.weight) / days) * 7;
  }
  // Weekly change is the authoritative figure shown on the entry button and the
  // weight pill — the actual movement during the recap week. Fall back to the
  // history-derived rate only when we couldn't compute a week-over-week delta.
  const weekChange = weekWeightDelta ?? ratePerWeek;
  const losing = (weekChange ?? 0) < 0;
  const chartPoints = wh.slice(-8).map((w) => w.weight);

  // Projection
  let projection: string | null = null;
  if (targetW != null && daysToGoal != null && daysToGoal > 0) {
    const d = new Date(); d.setDate(d.getDate() + daysToGoal);
    projection = `On pace to hit ${targetW.toFixed(1)} kg around ${fmtDate(d)} — about ${daysToGoal} days out.`;
  } else if (targetW != null && daysToGoal === 0) {
    projection = `You're at your ${targetW.toFixed(1)} kg goal — nice work.`;
  }

  // ── Result-dependent copy ──
  // Everything below reacts to the actual numbers so the feedback differs by
  // outcome (great week vs. off-track vs. sparse logging) instead of being one
  // static line. A deterministic seed rotates between equivalent phrasings so
  // wording varies with the data but stays stable across re-renders.
  const proteinLow = proteinTarget > 0 && avgProtein < proteinTarget - 10;
  const proteinGood = proteinTarget > 0 && avgProtein >= proteinTarget - 5;
  const who = firstName ? `${firstName}` : '';
  const hi = who ? `${who}, ` : '';
  const cutting = startW != null && targetW != null && targetW < startW - 0.05;
  const bulking = startW != null && targetW != null && targetW > startW + 0.05;
  const adherence = daysLogged > 0 && goalCal > 0 ? calWithin / daysLogged : 0;
  const change = weekChange; // signed est. kg (negative = down)
  const gainedKg = change != null && change > 0.1;
  const lostKg = change != null && change < -0.1;
  const flat = change != null && Math.abs(change) <= 0.1;
  const seed = daysLogged * 13 + Math.round(avgCal / 50) + avgProtein + Math.round((change ?? 0) * 10);
  // `salt` lets each observation rotate on its own so cards don't all land on
  // the same variant index in a given render.
  const pick = (arr: string[], salt = 0) => arr[(((seed + salt) % arr.length) + arr.length) % arr.length];
  const kg = (v: number) => Math.abs(v).toFixed(1);

  let summary: string;
  if (daysLogged === 0) {
    summary = pick([
      `No entries logged ${weekLabel}${who ? `, ${who}` : ''} — log your days and your trends appear here.`,
      `Nothing logged ${weekLabel}. Track a few days and I'll break down how it's going.`,
      `${weekLabel[0].toUpperCase()}${weekLabel.slice(1)} is empty — start logging and this fills with real insights.`,
    ]);
  } else if (cutting && lostKg && adherence >= 0.6) {
    summary = pick([
      `Textbook week, ${hi}down ~${kg(change!)} kg est. and inside your calories ${calWithin} of ${daysLogged} days.`,
      `This is what progress looks like — trending down and steady on intake. Keep doing exactly this.`,
      `Strong cut, ${hi}about ${kg(change!)} kg down with calories in check. Momentum's on your side.`,
    ]);
  } else if (cutting && lostKg) {
    summary = pick([
      `Heading the right way — roughly ${kg(change!)} kg down${proteinLow ? `, though protein slipped ${weekLabel}.` : '.'}`,
      `Scale trend is down, ${hi}${proteinLow ? 'tighten protein and it gets even better.' : 'consistency is paying off.'}`,
    ]);
  } else if (cutting && gainedKg) {
    summary = pick([
      `Weight ticked up ~${kg(change!)} kg est. ${weekLabel} — worth a look at portions or a couple of high days.`,
      `A small bump ${weekLabel} (${kg(change!)} kg est.). One tighter week usually resets it, ${hi}don't sweat it.`,
      `Intake edged above burn ${weekLabel}. Nothing a steady few days won't pull back.`,
    ]);
  } else if (cutting && flat && daysLogged >= 4) {
    summary = pick([
      `The trend flattened ${weekLabel}. A plateau after a good run is normal — a small calorie trim restarts it.`,
      `Holding steady rather than dropping. Recheck your target, ${hi}it may be time to nudge calories down.`,
    ]);
  } else if (bulking && gainedKg) {
    summary = pick([
      `Building nicely — up ~${kg(change!)} kg est.${proteinGood ? ' and protein is on point.' : ', though more protein makes for cleaner gains.'}`,
      `Gain week going to plan, ${hi}${proteinGood ? 'protein hit — good for lean mass.' : 'push protein a touch for quality.'}`,
    ]);
  } else if (daysLogged >= 6) {
    summary = pick([
      `${daysLogged} days logged — that consistency is the real win ${weekLabel}.`,
      `Logged almost every day, ${hi}${proteinGood ? 'and protein was dialed in too.' : 'protein is the one to nudge next.'}`,
    ]);
  } else if (daysLogged <= 2) {
    summary = pick([
      `Only ${daysLogged} day${daysLogged === 1 ? '' : 's'} logged — a few more and these insights get much sharper.`,
      `Light logging week (${daysLogged} day${daysLogged === 1 ? '' : 's'}). Aim for 4+ to see real patterns.`,
    ]);
  } else {
    summary = pick([
      `${daysLogged} days in — calories landed within goal ${calWithin} of ${daysLogged}${proteinLow ? ', and protein ran low.' : '.'}`,
      `A steady middle-of-the-road week: ${calWithin} of ${daysLogged} days on calories${proteinGood ? ', protein on target.' : '.'}`,
    ]);
  }

  const bars: Bar[] = [];
  if (goalCal > 0) bars.push({
    label: 'Calories', meta: `${avgCal.toLocaleString()} / ${goalCal.toLocaleString()} avg`,
    tail: daysLogged > 0 ? `${calWithin} of ${daysLogged} days` : undefined, tailColor: paper.accent,
    pct: Math.min(1, avgCal / goalCal), color: paper.accent,
  });
  if (proteinTarget > 0) bars.push({
    label: 'Protein', meta: `${avgProtein} / ${proteinTarget} g avg`,
    tail: daysLogged > 0 ? `${proteinHit} of ${daysLogged} days` : undefined, tailColor: proteinLow ? paper.flame : paper.accent,
    pct: Math.min(1, avgProtein / proteinTarget), color: paper.carbs,
  });
  if (stepsTarget > 0) bars.push({
    label: 'Steps', meta: `${avgSteps.toLocaleString()} / ${stepsTarget.toLocaleString()} avg`,
    pct: Math.min(1, avgSteps / stepsTarget), color: paper.steps,
  });
  if (workoutTargetMin > 0) bars.push({
    label: 'Workouts', meta: `${fmtHM(workoutMin)} / ${fmtHM(workoutTargetMin)}`,
    tail: `${sessions} session${sessions === 1 ? '' : 's'}`, tailColor: paper.fat,
    pct: Math.min(1, workoutMin / workoutTargetMin), color: paper.fat,
  });

  // ── Observations, split by outcome ──
  // wins = things going well (celebrated), focus = gaps worth a nudge. Both are
  // factual read-outs of the user's own numbers — no medical or fabricated claims.
  const wins: Tip[] = [];
  const focus: Tip[] = [];

  // Wins
  if (proteinGood && daysLogged >= 3) wins.push({
    icon: 'flash-outline', color: paper.accent, tint: paper.weightTint,
    title: pick(['Protein dialed in', 'Protein on point', 'Nailing your protein'], 1),
    body: pick([
      `Averaging ${avgProtein} g against a ${proteinTarget} g target — right where you want it.`,
      `Protein held near ${proteinTarget} g most days. That's doing the heavy lifting for you.`,
      `${avgProtein} g a day on average — muscle's got what it needs to recover.`,
    ], 1),
  });
  if (goalCal > 0 && daysLogged >= 3 && adherence >= 0.7) wins.push({
    icon: 'checkmark-circle-outline', color: paper.accent, tint: paper.weightTint,
    title: pick(['Calories on lock', 'Intake in check', 'Steady on calories'], 2),
    body: pick([
      `Inside your ${goalCal.toLocaleString()} kcal goal ${calWithin} of ${daysLogged} days — consistency like that is what moves the scale.`,
      `${calWithin} of ${daysLogged} days landed within ${goalCal.toLocaleString()} kcal. That discipline adds up fast.`,
      `You stayed on target ${calWithin} of ${daysLogged} days — the boring part done well.`,
    ], 2),
  });
  if (daysLogged >= 6) wins.push({
    icon: 'ribbon-outline', color: paper.accent, tint: paper.weightTint,
    title: pick(['Barely missed a day', 'Logging streak', 'Showing up daily'], 3),
    body: pick([
      `${daysLogged} of 7 days logged ${weekLabel}. The tracking habit is clearly sticking.`,
      `Tracked ${daysLogged} of 7 days — that habit is the foundation everything else sits on.`,
      `${daysLogged} days in a row-ish. Consistency this good is rarer than you'd think.`,
    ], 3),
  });
  if (workoutTargetMin > 0 && workoutMin >= workoutTargetMin) wins.push({
    icon: 'barbell-outline', color: paper.fat, tint: paper.workoutTint,
    title: pick(['Training goal met', 'Hit the gym target', 'Workouts done'], 4),
    body: pick([
      `${fmtHM(workoutMin)} across ${sessions} session${sessions === 1 ? '' : 's'} — you hit your ${user.gymHoursPerWeek} h/week. Nice work.`,
      `${sessions} session${sessions === 1 ? '' : 's'}, ${fmtHM(workoutMin)} total — right on your ${user.gymHoursPerWeek} h goal.`,
      `Full ${fmtHM(workoutMin)} of training in. That's your weekly target cleared.`,
    ], 4),
  });
  if (stepsTarget > 0 && avgSteps >= stepsTarget) wins.push({
    icon: 'footsteps-outline', color: paper.steps, tint: paper.stepsTint,
    title: pick(['Crushing your steps', 'Steps on top', 'Moving plenty'], 5),
    body: pick([
      `Averaging ${avgSteps.toLocaleString()} a day, past your ${stepsTarget.toLocaleString()} target. Easy extra burn.`,
      `${avgSteps.toLocaleString()} steps a day — comfortably over ${stepsTarget.toLocaleString()}. Free calories out.`,
      `You're clearing ${stepsTarget.toLocaleString()} daily with room to spare at ${avgSteps.toLocaleString()}.`,
    ], 5),
  });
  if (sleepDays.length >= 3 && avgSleepH >= 7.5) wins.push({
    icon: 'moon-outline', color: paper.sleep, tint: paper.sleepTint,
    title: pick(['Sleep is solid', 'Resting well', 'Sleep on track'], 6),
    body: pick([
      `${fmtHM(Math.round(avgSleepH * 60))} a night on average — good recovery to build on.`,
      `Averaging ${fmtHM(Math.round(avgSleepH * 60))} of sleep. Your recovery is keeping up with the effort.`,
      `${fmtHM(Math.round(avgSleepH * 60))} most nights — that's the kind of rest that makes the rest easier.`,
    ], 6),
  });

  // Focus
  if (proteinLow) focus.push({
    icon: 'flash-outline', color: paper.fat, tint: paper.workoutTint,
    title: pick(['Close your protein gap', 'Nudge protein up', 'Protein is short'], 11),
    body: pick([
      `About ${Math.round(proteinTarget - avgProtein)} g under most days. Front-loading protein at breakfast is an easy way to reach ${proteinTarget} g.`,
      `Running ~${Math.round(proteinTarget - avgProtein)} g short of ${proteinTarget} g. A shake or an extra egg or two usually closes it.`,
      `You're ~${Math.round(proteinTarget - avgProtein)} g below target. Adding protein to one meal a day gets you there.`,
    ], 11),
  });
  if (goalCal > 0 && daysLogged >= 3 && adherence < 0.4) focus.push({
    icon: 'trending-up-outline', color: paper.flame, tint: paper.workoutTint,
    title: pick(['Calories running high', 'Intake crept up', 'Over on most days'], 12),
    body: pick([
      `Over your ${goalCal.toLocaleString()} kcal goal on ${daysLogged - calWithin} of ${daysLogged} days. Trimming the biggest day or two makes the difference.`,
      `${daysLogged - calWithin} of ${daysLogged} days landed above ${goalCal.toLocaleString()} kcal. Reining in the highest days is the quickest fix.`,
      `Calories ran past goal ${daysLogged - calWithin} of ${daysLogged} days — a tighter plan for the big meals evens it out.`,
    ], 12),
  });
  if (cutting && gainedKg && daysLogged >= 3) focus.push({
    icon: 'analytics-outline', color: paper.flame, tint: paper.workoutTint,
    title: pick(['Scale nudged up', 'Small bump this week', 'Trend edged up'], 13),
    body: pick([
      `Estimated ${kg(change!)} kg up while cutting — often just water or a couple of heavier days. Watch the trend over the next week.`,
      `Up ~${kg(change!)} kg est. despite cutting. Day-to-day noise is normal; the weekly trend is what matters.`,
      `A ~${kg(change!)} kg est. rise ${weekLabel}. Don't over-read one week — stay the course and recheck next.`,
    ], 13),
  });
  if (workoutTargetMin > 0 && workoutMin < workoutTargetMin) focus.push({
    icon: 'pulse-outline', color: paper.fat, tint: paper.workoutTint,
    title: pick(['A bit more training', 'Short of your gym goal', 'One more session'], 14),
    body: pick([
      `Logged ${fmtHM(workoutMin)} of your ${user.gymHoursPerWeek} h/week across ${sessions} session${sessions === 1 ? '' : 's'}. Another ${fmtHM(workoutTargetMin - workoutMin)} reaches the goal.`,
      `${fmtHM(workoutMin)} in so far — about ${fmtHM(workoutTargetMin - workoutMin)} shy of your ${user.gymHoursPerWeek} h target.`,
      `You're ${fmtHM(workoutTargetMin - workoutMin)} from your weekly training goal. One more session usually covers it.`,
    ], 14),
  });
  if (stepsTarget > 0 && avgSteps > 0 && avgSteps < stepsTarget) focus.push({
    icon: 'footsteps-outline', color: paper.steps, tint: paper.stepsTint,
    title: pick(['Almost at your step goal', 'Steps a touch low', 'Nearly there on steps'], 15),
    body: pick([
      `Averaging ${avgSteps.toLocaleString()} — about ${(stepsTarget - avgSteps).toLocaleString()} short. A short walk usually closes it out.`,
      `${avgSteps.toLocaleString()} a day, roughly ${(stepsTarget - avgSteps).toLocaleString()} under ${stepsTarget.toLocaleString()}. A 10-minute walk bridges most of it.`,
      `You're ${(stepsTarget - avgSteps).toLocaleString()} steps shy of ${stepsTarget.toLocaleString()} on average — an after-dinner loop does it.`,
    ], 15),
  });
  if (sleepDays.length >= 3 && avgSleepH > 0 && avgSleepH < 6.5) focus.push({
    icon: 'moon-outline', color: paper.sleep, tint: paper.sleepTint,
    title: pick(['Short on sleep', 'Running low on rest', 'Sleep dipped'], 16),
    body: pick([
      `Averaged ${fmtHM(Math.round(avgSleepH * 60))} across ${sleepDays.length} nights. An earlier wind-down a few nights could bump that up.`,
      `Only ${fmtHM(Math.round(avgSleepH * 60))} a night ${weekLabel}. Shifting bedtime earlier a couple of nights adds up quickly.`,
      `${fmtHM(Math.round(avgSleepH * 60))} on average — a little more sleep tends to make the diet and training feel easier.`,
    ], 16),
  });
  if (daysLogged > 0 && daysLogged <= 2) focus.push({
    icon: 'create-outline', color: paper.accent, tint: paper.weightTint,
    title: pick(['Log a few more days', 'Track a bit more', 'More data, better insights'], 17),
    body: pick([
      `Only ${daysLogged} day${daysLogged === 1 ? '' : 's'} tracked ${weekLabel}. Four or more unlocks trends worth acting on.`,
      `Just ${daysLogged} day${daysLogged === 1 ? '' : 's'} logged so far — a few more turns these guesses into real patterns.`,
      `With ${daysLogged} day${daysLogged === 1 ? '' : 's'} in, there's not much to read yet. Aim for 4+ and this gets sharp.`,
    ], 17),
  });

  return {
    daysLogged, summary,
    hasWeight: chartPoints.length >= 2, curW, weekChange, losing, chartPoints, projection,
    bars, sleep,
    activityTdee, goals,
    trainingWeek, trainingNote,
    stepsByDay, maxSteps, avgSteps, stepGoal, stepsDaysHit, stepsNote,
    sleepNights, sleepNote,
    wins: wins.slice(0, 2),
    focus: focus.slice(0, 3),
  };
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 20 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, letterSpacing: -0.3, color: paper.text },
  sub: { fontSize: 12.5, color: paper.muted, marginTop: 2 },

  hero: { backgroundColor: '#2B241D', borderRadius: 26, padding: 22, marginBottom: 22, shadowColor: '#1B1712', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 24, elevation: 8 },
  heroLabel: { fontSize: 11, letterSpacing: 1.6, color: '#8FBF9C' },
  heroText: { fontSize: 22, lineHeight: 30, color: '#FAF8F3', marginTop: 10 },

  groupLabel: { fontSize: 11, letterSpacing: 1.1, color: paper.muted2, marginBottom: 10, marginLeft: 2 },

  weightCard: { backgroundColor: paper.heroCard, borderRadius: 24, padding: 20, marginBottom: 22 },
  weightTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 },
  weightBig: { fontSize: 32, color: paper.text },
  weightUnit: { fontSize: 13, color: paper.muted },
  ratePill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  ratePillText: { fontSize: 12 },
  weightFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  weightFootText: { fontSize: 11, color: paper.muted3 },
  projRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: paper.border },
  projIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: paper.weightTint, alignItems: 'center', justifyContent: 'center' },
  projText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: paper.textValue },

  targetsCard: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 22, padding: 20, gap: 18, marginBottom: 22 },

  tdeeCard: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 22, padding: 20, marginBottom: 22 },
  tdeeTop: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingBottom: 14 },
  tdeeIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: paper.weightTint, alignItems: 'center', justifyContent: 'center' },
  tdeeBig: { fontSize: 28, color: paper.text, lineHeight: 30 },
  tdeeUnit: { fontSize: 12.5, color: paper.muted },
  tdeeSub: { fontSize: 12, color: paper.muted, marginTop: 2, lineHeight: 17 },
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingTop: 14 },
  goalDivider: { borderTopWidth: 1, borderTopColor: paper.border },
  goalIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  goalBody: { flex: 1, fontSize: 13, lineHeight: 19, color: paper.textValue },
  barHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 7 },
  barLabel: { fontSize: 14, color: paper.text3 },
  barMeta: { fontSize: 12.5, color: paper.muted },
  barTrack: { height: 8, borderRadius: 5, backgroundColor: paper.macroTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },

  // Generic section panel + coach note
  panel: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 22, padding: 18, marginBottom: 22 },
  panelBody: { fontSize: 12.5, lineHeight: 19, color: paper.muted, marginTop: 16 },
  panelNoteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginTop: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: paper.divider },
  panelNoteIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  panelNote: { flex: 1, fontSize: 13, lineHeight: 19, color: paper.textValue },

  // Training day-by-day
  trainRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  trainDay: { width: 30, fontSize: 12.5, color: paper.text3 },
  splitTag: { borderRadius: 7, paddingHorizontal: 9, paddingVertical: 4 },
  splitTagText: { fontSize: 11 },
  trainDetail: { flex: 1, minWidth: 0, fontSize: 12, color: paper.muted },
  trainMin: { fontSize: 12, color: paper.muted3 },

  // Steps day-by-day chart
  stepsHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16 },
  stepsHeadText: { fontSize: 13, color: paper.muted },
  pill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12 },
  stepsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 108 },
  stepCol: { flex: 1, alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' },
  stepVal: { fontSize: 10, color: paper.muted },
  stepBarTrack: { width: '100%', flex: 1, borderRadius: 6, backgroundColor: paper.macroTrack + '66', justifyContent: 'flex-end', overflow: 'hidden' },
  stepBarFill: { width: '100%', borderRadius: 6 },
  stepDow: { fontSize: 11, color: paper.muted },

  // Protein by meal (stacked per day)
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 11.5, color: paper.muted },
  proteinRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  proteinDay: { width: 30, fontSize: 12, color: paper.text3 },
  proteinBar: { flex: 1, flexDirection: 'row', height: 16, borderRadius: 5, overflow: 'hidden', backgroundColor: paper.macroTrack },
  proteinTotal: { width: 44, fontSize: 12, color: paper.muted, textAlign: 'right' },

  // Sleep panel + per-night table
  sleepPanel: { backgroundColor: paper.sleepTint, borderWidth: 1, borderColor: paper.sleep + '33', borderRadius: 22, padding: 18, marginBottom: 22 },
  sleepHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  sleepIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  sleepBig: { fontSize: 22, color: paper.text },
  sleepUnit: { fontSize: 12, color: paper.muted },
  sleepSub: { fontSize: 12.5, color: paper.textValue, marginTop: 1 },
  sleepTable: { borderRadius: 14, overflow: 'hidden', backgroundColor: paper.surface },
  sleepTableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12 },
  sleepTableAlt: { backgroundColor: paper.chipBg + '80' },
  sleepTableShort: { backgroundColor: paper.flame + '18' },
  sleepCell: { fontSize: 12, color: paper.textValue },

  tipCard: { flexDirection: 'row', gap: 14, backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 18, padding: 16 },
  tipIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tipTitle: { fontSize: 18, color: paper.text2, marginBottom: 3 },
  tipBody: { fontSize: 13, lineHeight: 20, color: paper.textValue },
});
