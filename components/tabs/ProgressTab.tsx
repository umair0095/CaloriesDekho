import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DailyLogService } from '../../services/dailyLogService';
import { NutritionService } from '../../services/nutritionService';
import { stepBurn, workoutBurn } from '../../services/energyService';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import {
  toLocalCalendarDate,
  subtractCalendarDays,
  parseLocalCalendarDate,
  getCalendarWeekDateRange,
  listCalendarDaysInRange,
} from '../../utils/calendarDate';
import type { User, DailyLog } from '../../types';
import { paper, paperFont, paperRadius, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';
import LogEntrySheet, { type LogMetric } from '../paper/LogEntrySheet';
import WeightGoalDoor from '../progress/WeightGoalDoor';
import InsightsScreen from '../progress/InsightsScreen';
import { ratingWord } from '../paper/logTags';
import logger from '../../utils/logger';

interface ProgressTabProps {
  user: User;
  refreshTrigger?: number;
  /** Bumped when the Progress tab is re-tapped while active → back to this week. */
  resetSignal?: number;
}

const WEEK_LABELS = ['This week', 'Last week', '2 weeks ago', '3 weeks ago'];
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

const KCAL_PER_KG = 7700;

/**
 * Estimated weight change (kg) across the given week from logged activity + intake.
 * For each day with logged food, net = intake − (BMR + step burn + workout burn);
 * summed and converted at ~7700 kcal/kg. Negative = weight lost. Returns null when
 * there's nothing to base an estimate on. This is an estimate, not a scale reading.
 */
function estimateWeekWeightDelta(logs: DailyLog[], bmr: number, weightKg: number, heightCm: number): number | null {
  if (bmr <= 0 || weightKg <= 0) return null;
  let netKcal = 0;
  let dayCount = 0;
  for (const log of logs) {
    if (!NutritionService.isDayWithFoodOrManualMacros(log)) continue;
    const intake = NutritionService.getDayTotalNutrition(log).calories;
    const out = bmr + stepBurn(log.steps ?? 0, weightKg, heightCm) + workoutBurn(log, weightKg);
    netKcal += intake - out;
    dayCount += 1;
  }
  if (dayCount === 0) return null;
  return netKcal / KCAL_PER_KG;
}

function weekdayShort(date: string) {
  return parseLocalCalendarDate(date).toLocaleDateString('en-US', { weekday: 'short' });
}

export default function ProgressTab({ user, refreshTrigger, resetSignal }: ProgressTabProps) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);
  const today = toLocalCalendarDate();

  const [weekOffset, setWeekOffset] = useState(0);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [latestWeight, setLatestWeight] = useState<number | null>(null);
  /** Full weigh-in history (ascending), powers the Weight goal detail screen. */
  const [weightHistory, setWeightHistory] = useState<{ date: string; weight: number }[]>([]);
  const [showWeightDoor, setShowWeightDoor] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [localRefresh, setLocalRefresh] = useState(0);
  const [sheet, setSheet] = useState<{ metric: LogMetric; date: string } | null>(null);

  const range = useMemo(
    () => getCalendarWeekDateRange(subtractCalendarDays(today, 7 * weekOffset)),
    [today, weekOffset],
  );
  const days = useMemo(() => listCalendarDaysInRange(range.startDate, range.endDate), [range]);

  const load = useCallback(async () => {
    try {
      const [dayLogs, weights] = await Promise.all([
        DailyLogService.getDailyLogsInRange(range.startDate, range.endDate),
        DailyLogService.getWeightHistory(),
      ]);
      setLogs(dayLogs);
      const withW = weights.filter((w) => w.weight > 0).sort((a, b) => a.date.localeCompare(b.date));
      setLatestWeight(withW.length ? withW[withW.length - 1].weight : null);
      setWeightHistory(withW);
    } catch (e) {
      logger.error('ProgressTab load:', e);
    }
  }, [range.startDate, range.endDate]);

  useEffect(() => { void load(); }, [load, refreshTrigger, localRefresh]);

  // Re-tapping the Progress tab while active resets to this week.
  const firstResetRef = useRef(true);
  useEffect(() => {
    if (firstResetRef.current) { firstResetRef.current = false; return; }
    setWeekOffset(0);
    setSheet(null);
    setShowWeightDoor(false);
    setShowInsights(false);
  }, [resetSignal]);

  const byDate = useMemo(() => new Map(logs.map((l) => [l.date, l])), [logs]);

  // Per-day calories (0 when nothing logged) + protein for days with food.
  const perDay = useMemo(() => {
    return days.map((date) => {
      const log = byDate.get(date);
      const hasFood = log ? NutritionService.isDayWithFoodOrManualMacros(log) : false;
      const n = log ? NutritionService.getDayTotalNutrition(log) : { calories: 0, protein: 0 };
      return { date, calories: hasFood ? n.calories : 0, protein: hasFood ? n.protein : 0, hasFood };
    });
  }, [days, byDate]);

  const goal = user.dailyCalories || 0;
  const loggedDays = perDay.filter((d) => d.hasFood);
  const avgCalories = Math.round(mean(loggedDays.map((d) => d.calories)));
  const avgProtein = Math.round(mean(loggedDays.map((d) => d.protein)));
  const highest = loggedDays.reduce<typeof loggedDays[number] | null>((a, d) => (!a || d.calories > a.calories ? d : a), null);
  const lowest = loggedDays.reduce<typeof loggedDays[number] | null>((a, d) => (!a || d.calories < a.calories ? d : a), null);

  const maxCal = Math.max(0, ...perDay.map((d) => d.calories));
  const scale = Math.max(2600, goal * 1.3, maxCal * 1.1);

  // Weight goal
  const startW = user.startWeightKg && user.startWeightKg > 0 ? user.startWeightKg : user.weight;
  const curW = latestWeight ?? user.weight;
  const targetW = user.targetWeight ?? null;
  const weightProgress =
    targetW != null && startW && startW !== targetW
      ? Math.max(0, Math.min(1, (startW - curW) / (startW - targetW)))
      : null;
  const toGo = targetW != null && curW != null ? Math.abs(curW - targetW) : null;
  // Days to goal at the current pace: (kg to go × 7700 kcal/kg) ÷ |daily kcal delta|.
  const daysToGoal = useMemo(() => {
    const dailyDelta = (user.dailyCalories || 0) - (user.tdee || 0);
    if (toGo == null || dailyDelta === 0) return null;
    if (toGo < 0.1) return 0;
    return Math.round((toGo * 7700) / Math.abs(dailyDelta));
  }, [toGo, user.dailyCalories, user.tdee]);

  // Insights follows the week selected above: "this week" (offset 0), "last
  // week" (offset 1), or "N weeks ago".
  const weekWord = weekOffset === 0 ? 'this week' : weekOffset === 1 ? 'last week' : WEEK_LABELS[weekOffset].toLowerCase();

  // Estimated weight change across the *selected* week from the user's own logged
  // activity (steps + workouts → TDEE) minus logged intake. Not a scale reading.
  const weekDelta = useMemo(
    () => estimateWeekWeightDelta(logs, user.bmr, curW ?? user.weight, user.height),
    [logs, user.bmr, curW, user.weight, user.height],
  );

  // One-line teaser under the Insights entry card — selected week's estimated change.
  const insightsTeaser = useMemo(() => {
    const d = weekDelta;
    if (d == null) return `See ${weekWord}’s trends and targets`;
    if (Math.abs(d) < 0.1) return `Roughly steady ${weekWord}`;
    return `About ${Math.abs(d).toFixed(1)} kg ${d < 0 ? 'down' : 'up'} ${weekWord}`;
  }, [weekDelta, weekWord]);

  // Daily-log tile aggregates
  const sleepAvg = mean(logs.filter((l) => (l.sleepHours ?? 0) > 0).map((l) => l.sleepHours!));
  const weightAvg = mean(logs.filter((l) => (l.weight ?? 0) > 0).map((l) => l.weight!));
  const workoutTotal = logs.reduce((s, l) => s + (l.exerciseMinutes ?? 0), 0);
  const stepsTotal = logs.reduce((s, l) => s + (l.steps ?? 0), 0);
  const fmtSleep = (h: number) => {
    if (h <= 0) return '—';
    const total = Math.round(h * 60);
    return `${Math.floor(total / 60)}h ${total % 60}m`;
  };

  // Headline value on each tile = the most recently logged day *within the
  // selected week* for that metric (so a past week shows that week's numbers).
  // `logs` is ascending by date, so the last match is the latest.
  const isCurrentWeek = weekOffset === 0;
  const latestInWeek = (pred: (l: DailyLog) => boolean): DailyLog | null => {
    for (let i = logs.length - 1; i >= 0; i--) if (pred(logs[i])) return logs[i];
    return null;
  };
  const sleepLog = latestInWeek((l) => (l.sleepHours ?? 0) > 0);
  const workoutLog = latestInWeek((l) => (l.exerciseMinutes ?? 0) > 0);
  const stepsLog = latestInWeek((l) => (l.steps ?? 0) > 0);
  const weightLog = latestInWeek((l) => (l.weight ?? 0) > 0);

  // Headline source: on the CURRENT week each tile shows *today's* entry (so an
  // un-logged metric reads empty, like the workout tile does). On a PAST week
  // there is no "today", so fall back to that week's most recent logged day.
  const todayLog = isCurrentWeek ? (byDate.get(today) ?? null) : null;
  const src = (weekLatest: DailyLog | null) => (isCurrentWeek ? todayLog : weekLatest);
  const sSleep = src(sleepLog);
  const sWorkout = src(workoutLog);
  const sSteps = src(stepsLog);
  const sWeight = src(weightLog);

  const todaySleep = sSleep?.sleepHours ?? 0;
  const todayWorkout = sWorkout?.exerciseMinutes ?? 0;
  const todaySteps = sSteps?.steps ?? 0;
  // Weigh-in for the headline: today's entry on the current week (else that
  // week's latest). Shows "—" when nothing's logged for the day, like the other
  // tiles — no fall back to the profile/last weight.
  const weightHeadline = sWeight?.weight && sWeight.weight > 0 ? sWeight.weight : null;

  const sleepRating = sSleep?.sleepRating && sSleep.sleepRating > 0 ? sSleep.sleepRating : null;
  const workoutRating = sWorkout?.exerciseRating && sWorkout.exerciseRating > 0 ? sWorkout.exerciseRating : null;

  const tiles: { metric: LogMetric; icon: string; value: string; caption: string; color: string; tint: string; rating?: number | null; topTag?: string }[] = [
    {
      metric: 'sleep', icon: 'moon-outline',
      value: todaySleep > 0 ? fmtSleep(todaySleep) : '—',
      caption: `sleep · avg${sleepAvg > 0 ? ` · ${fmtSleep(sleepAvg)}` : ''}`,
      color: paper.sleep, tint: paper.sleepTint,
      rating: sleepRating, topTag: sleepRating != null ? ratingWord('sleep', sleepRating) : '',
    },
    {
      metric: 'workout', icon: 'pulse-outline',
      value: todayWorkout > 0 ? `${Math.round(todayWorkout)} min` : '—',
      caption: `workout · total${workoutTotal > 0 ? ` · ${Math.round(workoutTotal)} min` : ''}`,
      color: paper.workout, tint: paper.workoutTint,
      rating: workoutRating, topTag: workoutRating != null ? ratingWord('workout', workoutRating) : '',
    },
    {
      metric: 'weight', icon: 'speedometer-outline',
      value: weightHeadline != null ? `${weightHeadline} kg` : '—',
      caption: `weight · avg${weightAvg > 0 ? ` · ${weightAvg.toFixed(1)} kg` : ''}`,
      color: paper.weight, tint: paper.weightTint,
    },
    {
      metric: 'steps', icon: 'footsteps-outline',
      value: todaySteps > 0 ? Math.round(todaySteps).toLocaleString() : '—',
      caption: `steps · total${stepsTotal > 0 ? ` · ${Math.round(stepsTotal).toLocaleString()}` : ''}`,
      color: paper.steps, tint: paper.stepsTint,
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: paper.pageBg }}>
      <SmoothScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 12, paddingBottom: 110 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header + week selector */}
        <View style={s.headerRow}>
          <Text style={[s.pageTitle, { fontFamily: ff(paperFont.serif) }]}>Progress</Text>
          <View style={s.weekPill}>
            <TouchableOpacity
              style={s.weekChev}
              disabled={weekOffset >= WEEK_LABELS.length - 1}
              onPress={() => setWeekOffset((w) => Math.min(WEEK_LABELS.length - 1, w + 1))}
            >
              <Icon name="chevron-back" size={16} color={weekOffset >= WEEK_LABELS.length - 1 ? paper.border : paper.text3} />
            </TouchableOpacity>
            <Text style={[s.weekLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{WEEK_LABELS[weekOffset]}</Text>
            <TouchableOpacity style={s.weekChev} disabled={weekOffset <= 0} onPress={() => setWeekOffset((w) => Math.max(0, w - 1))}>
              <Icon name="chevron-forward" size={16} color={weekOffset <= 0 ? paper.border : paper.text3} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Insights entry */}
        <TouchableOpacity style={s.insightsEntry} activeOpacity={0.9} onPress={() => setShowInsights(true)} accessibilityLabel="Open insights">
          <View style={s.insightsIcon}>
            <Icon name="trending-up" size={22} color="#8FBF9C" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[s.insightsTitle, { fontFamily: ff(paperFont.serif) }]}>Your weekly insights</Text>
            <Text style={[s.insightsSub, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{insightsTeaser}</Text>
          </View>
          <Icon name="chevron-forward" size={16} color="#B4ADA2" />
        </TouchableOpacity>

        {/* Calorie chart */}
        <View style={s.chartCard}>
          <View style={s.chartHeader}>
            <Text style={[s.overline, { fontFamily: ff(paperFont.bodySemibold) }]}>DAILY CALORIES</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={[s.avgSmall, { fontFamily: ff(paperFont.body) }]}>avg</Text>
                <Text style={[s.avgBig, { fontFamily: ff(paperFont.serifBold) }]}>{avgCalories.toLocaleString()}</Text>
              </View>
              {goal > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                  <Text style={[s.avgSmall, { fontFamily: ff(paperFont.body) }]}>goal</Text>
                  <Text style={[s.avgBig, { fontFamily: ff(paperFont.serifBold) }]}>{goal.toLocaleString()}</Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={s.plot}>
            {goal > 0 ? (
              <View style={[s.goalLine, { bottom: `${(goal / scale) * 100}%` }]} />
            ) : null}
            <View style={s.bars}>
              {perDay.map((d) => {
                const h = Math.max(0, (d.calories / scale) * 100);
                const over = goal > 0 && d.calories > goal;
                return (
                  <View key={d.date} style={s.barCol}>
                    <View style={[s.bar, { height: `${h}%`, backgroundColor: over ? paper.accent : paper.accent + '66' }]} />
                  </View>
                );
              })}
            </View>
          </View>
          <View style={s.dowRow}>
            {days.map((d, i) => (
              <Text key={d} style={[s.dowLabel, { fontFamily: ff(paperFont.body) }]}>{DOW[i]}</Text>
            ))}
          </View>
        </View>

        {/* Weight goal */}
        {weightProgress != null && targetW != null ? (
          <TouchableOpacity
            style={s.weightCard}
            activeOpacity={0.85}
            onPress={() => setShowWeightDoor(true)}
            accessibilityLabel="View weight goal detail"
          >
            <View style={s.weightHeader}>
              <Text style={[s.overline, { fontFamily: ff(paperFont.bodySemibold) }]}>WEIGHT GOAL</Text>
              <Text style={[s.weightRange, { fontFamily: ff(paperFont.bodySemibold) }]}>
                {startW} → {targetW} kg
              </Text>
            </View>
            <View style={s.wTrack}>
              <View style={[s.wFill, { width: `${weightProgress * 100}%` }]} />
            </View>
            <View style={s.weightFooter}>
              <Text style={[s.weightFootText, { fontFamily: ff(paperFont.body) }]}>{Math.round(weightProgress * 100)}% there</Text>
              <Text style={[s.weightFootText, { fontFamily: ff(paperFont.body) }]}>{toGo?.toFixed(1)} kg to go</Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Averages */}
        <View style={s.avgCard}>
          <View style={s.avgTop}>
            <View style={{ flex: 1 }}>
              <Text style={[s.overline, { fontFamily: ff(paperFont.bodySemibold) }]}>AVG CALORIES</Text>
              <Text style={[s.avgValue, { fontFamily: ff(paperFont.serifBold) }]}>{avgCalories.toLocaleString()}</Text>
              <Text style={[s.avgUnit, { fontFamily: ff(paperFont.body) }]}>kcal</Text>
            </View>
            <View style={s.avgDivider} />
            <View style={{ flex: 1 }}>
              <Text style={[s.overline, { fontFamily: ff(paperFont.bodySemibold) }]}>AVG PROTEIN</Text>
              <Text style={[s.avgValue, { fontFamily: ff(paperFont.serifBold) }]}>{avgProtein}</Text>
              <Text style={[s.avgUnit, { fontFamily: ff(paperFont.body) }]}>g</Text>
            </View>
          </View>
          <View style={s.avgHDivider} />
          <View style={s.avgFooter}>
            <View style={s.avgFootCol}>
              <View style={[s.footDot, { backgroundColor: paper.highestDot }]} />
              <Text style={[s.footLabel, { fontFamily: ff(paperFont.body) }]}>Highest</Text>
              <Text style={[s.footVal, { fontFamily: ff(paperFont.bodySemibold) }]}>
                {highest ? Math.round(highest.calories).toLocaleString() : '—'}
              </Text>
              <Text style={[s.footDay, { fontFamily: ff(paperFont.body) }]}>{highest ? weekdayShort(highest.date) : ''}</Text>
            </View>
            <View style={s.avgFootCol}>
              <View style={[s.footDot, { backgroundColor: paper.lowestDot }]} />
              <Text style={[s.footLabel, { fontFamily: ff(paperFont.body) }]}>Lowest</Text>
              <Text style={[s.footVal, { fontFamily: ff(paperFont.bodySemibold) }]}>
                {lowest ? Math.round(lowest.calories).toLocaleString() : '—'}
              </Text>
              <Text style={[s.footDay, { fontFamily: ff(paperFont.body) }]}>{lowest ? weekdayShort(lowest.date) : ''}</Text>
            </View>
          </View>
        </View>

        {/* Daily logs */}
        <Text style={[s.sectionTitle, { fontFamily: ff(paperFont.serif) }]}>Daily logs</Text>
        <View style={s.tileGrid}>
          {tiles.map((t) => (
            <TouchableOpacity
              key={t.metric}
              activeOpacity={0.85}
              style={s.tile}
              onPress={() => setSheet({ metric: t.metric, date: today })}
            >
              <View style={[s.tileIcon, { backgroundColor: t.tint }]}>
                <Icon name={t.icon as 'moon-outline'} size={20} color={t.color} />
              </View>
              <View>
                <Text style={[s.tileValue, { fontFamily: ff(paperFont.serifBold) }]}>{t.value}</Text>
                <Text style={[s.tileCaption, { fontFamily: ff(paperFont.body), marginTop: 3 }]}>{t.caption}</Text>
                {t.rating != null ? (
                  <View style={s.tileRatingRow}>
                    <View style={[s.tilePill, { backgroundColor: t.tint }]}>
                      <Text style={[s.tilePillText, { fontFamily: ff(paperFont.bodySemibold), color: t.color }]}>{t.rating}/10</Text>
                    </View>
                    {t.topTag ? <Text style={[s.tileTag, { fontFamily: ff(paperFont.body) }]} numberOfLines={1}>{t.topTag}</Text> : null}
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </SmoothScrollView>

      <LogEntrySheet
        visible={sheet != null}
        metric={sheet?.metric ?? null}
        date={sheet?.date ?? today}
        bodyWeightKg={curW ?? user.weight}
        onClose={() => setSheet(null)}
        onSaved={() => setLocalRefresh((n) => n + 1)}
      />

      <WeightGoalDoor
        visible={showWeightDoor}
        startW={startW ?? null}
        curW={curW ?? null}
        targetW={targetW}
        progress={weightProgress}
        daysToGoal={daysToGoal}
        history={weightHistory}
        onClose={() => setShowWeightDoor(false)}
      />

      <InsightsScreen
        visible={showInsights}
        user={user}
        weekLabel={weekWord}
        weekLogs={logs}
        weightHistory={weightHistory}
        startW={startW ?? null}
        curW={curW ?? null}
        targetW={targetW}
        weightProgress={weightProgress}
        daysToGoal={daysToGoal}
        weekWeightDelta={weekDelta}
        rangeStart={range.startDate}
        rangeEnd={range.endDate}
        onClose={() => setShowInsights(false)}
      />
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  pageTitle: { fontSize: 34, letterSpacing: -0.3, color: paper.text },

  insightsEntry: {
    flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: '#2B241D', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 16, marginBottom: 16,
    shadowColor: '#1B1712', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 8,
  },
  insightsIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  insightsTitle: { fontSize: 20, color: '#FAF8F3', lineHeight: 24 },
  insightsSub: { fontSize: 12.5, color: '#B4ADA2', marginTop: 2 },
  weekPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: paper.chipBg, borderRadius: 22, padding: 5, gap: 2 },
  weekChev: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  weekLabel: { fontSize: 12.5, color: paper.text3, minWidth: 82, textAlign: 'center' },

  chartCard: { backgroundColor: paper.heroCard, borderRadius: paperRadius.hero, padding: 22, paddingBottom: 18, marginBottom: 14 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  overline: { fontSize: 11, letterSpacing: 1.4, color: paper.muted },
  avgSmall: { fontSize: 12, color: paper.muted },
  avgBig: { fontSize: 24, color: paper.text },
  plot: { height: 136, position: 'relative', justifyContent: 'flex-end' },
  goalLine: { position: 'absolute', left: 0, right: 0, height: 1.5, borderRadius: 1, backgroundColor: paper.accent + '8C' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, height: '100%' },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, minHeight: 2 },
  dowRow: { flexDirection: 'row', gap: 9, marginTop: 9 },
  dowLabel: { flex: 1, textAlign: 'center', fontSize: 11, color: paper.muted3 },

  weightCard: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: paperRadius.cardSm, padding: 18, marginBottom: 28 },
  weightHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  weightRange: { fontSize: 13, color: paper.text3 },
  wTrack: { height: 9, borderRadius: 5, backgroundColor: paper.ringTrack, overflow: 'hidden' },
  wFill: { height: 9, borderRadius: 5, backgroundColor: paper.accent },
  weightFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  weightFootText: { fontSize: 12, color: paper.muted },

  avgCard: { backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: paperRadius.card, padding: 20, marginBottom: 30 },
  avgTop: { flexDirection: 'row' },
  avgDivider: { width: 1, backgroundColor: paper.border, marginHorizontal: 20, marginVertical: 2 },
  avgValue: { fontSize: 32, color: paper.text, marginTop: 6 },
  avgUnit: { fontSize: 13, color: paper.muted, marginTop: 1 },
  avgHDivider: { height: 1, backgroundColor: paper.border, marginTop: 18, marginBottom: 16 },
  avgFooter: { flexDirection: 'row' },
  avgFootCol: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  footDot: { width: 8, height: 8, borderRadius: 4 },
  footLabel: { fontSize: 13, color: paper.textSecondary2 },
  footVal: { fontSize: 14, color: paper.text2 },
  footDay: { fontSize: 12, color: paper.muted4 },

  sectionTitle: { fontSize: 22, color: paper.text2, marginBottom: 14 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    width: '47.5%', flexGrow: 1, backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border,
    borderRadius: paperRadius.tile, padding: 16, gap: 14,
  },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontSize: 26, color: paper.text },
  tileCaption: { fontSize: 12.5, color: paper.muted },
  tileRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  tilePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  tilePillText: { fontSize: 11 },
  tileTag: { fontSize: 11.5, color: paper.muted3, flexShrink: 1 },
});
