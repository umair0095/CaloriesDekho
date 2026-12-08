import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SmoothScrollView from '../ui/SmoothScrollView';
import Icon from '../Icon';
import { useTheme } from '../../theme/useTheme';
import { NutritionService } from '../../services/nutritionService';
import type { DailyLog } from '../../types';
import { hapticSelection } from '../../utils/haptics';
import {
  listCalendarDaysInRange,
  parseLocalCalendarDate,
  subtractCalendarDays,
  toLocalCalendarDate,
} from '../../utils/calendarDate';
import { spacing, fonts } from '../../styles/tokens';
import logger from '../../utils/logger';

export const PROGRESS_HISTORY_WEEKS = 4;
export const PROGRESS_HISTORY_DAYS = PROGRESS_HISTORY_WEEKS * 7;

type DayNutritionRow = {
  date: string;
  hasLog: boolean;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type WeekGroup = {
  weekIndex: number;
  startDate: string;
  endDate: string;
  days: DayNutritionRow[];
  loggedDays: number;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
};

interface ProgressHistoryScreenProps {
  visible: boolean;
  onClose: () => void;
}

function formatHistoryDayLabel(date: string, today: string): string {
  if (date === today) return 'Today';
  return parseLocalCalendarDate(date).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatWeekDateRange(startDate: string, endDate: string): string {
  const start = parseLocalCalendarDate(startDate);
  const end = parseLocalCalendarDate(endDate);
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();

  const startFmt = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const endFmt = end.toLocaleDateString('en-US', {
    month: sameMonth ? undefined : 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
  return `${startFmt} – ${endFmt}`;
}

function sumWeekNutrition(days: DayNutritionRow[]) {
  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let loggedDays = 0;
  for (const d of days) {
    if (!d.hasLog) continue;
    loggedDays += 1;
    totalCalories += d.calories;
    totalProtein += d.protein;
    totalCarbs += d.carbs;
    totalFat += d.fat;
  }
  return { totalCalories, totalProtein, totalCarbs, totalFat, loggedDays };
}

export default function ProgressHistoryScreen({ visible, onClose }: ProgressHistoryScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = toLocalCalendarDate();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<DayNutritionRow[]>([]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          backgroundColor: colors.background,
        },
        header: {
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: spacing.lgh,
          paddingTop: spacing.sm,
          paddingBottom: spacing.md,
          gap: spacing.smh,
        },
        backBtn: {
          width: 38,
          height: 38,
          borderRadius: 19,
          alignItems: 'center',
          justifyContent: 'center',
          marginLeft: -6,
        },
        headerText: {
          flex: 1,
        },
        headerTitle: {
          fontSize: 30,
          fontWeight: '700',
          fontFamily: fonts.serif,
          color: colors.text,
          letterSpacing: -0.6,
        },
        headerSub: {
          fontSize: 12.5,
          color: colors.textLight,
          marginTop: 2,
          letterSpacing: 0.1,
        },
        scrollContent: {
          paddingHorizontal: spacing.lgh,
          paddingTop: spacing.md,
        },
        weekSection: {
          marginBottom: spacing.xl,
        },
        weekHeader: {
          marginBottom: spacing.sm2,
        },
        weekOverline: {
          fontSize: 11,
          fontWeight: '800',
          letterSpacing: 1.8,
          textTransform: 'uppercase',
          color: colors.primary,
          marginBottom: 3,
        },
        weekRange: {
          fontSize: 19,
          fontWeight: '700',
          fontFamily: fonts.serif,
          color: colors.text,
          letterSpacing: -0.3,
        },
        weekMetaRow: {
          flexDirection: 'row',
          alignItems: 'baseline',
          marginTop: spacing.smh,
          paddingTop: spacing.smh,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.divider,
        },
        weekAvg: {
          fontSize: 14,
          fontWeight: '700',
          color: colors.text,
          letterSpacing: -0.2,
        },
        weekAvgUnit: {
          fontSize: 12,
          fontWeight: '600',
          color: colors.textLight,
        },
        weekMetaSpacer: {
          flex: 1,
        },
        weekLoggedMeta: {
          fontSize: 12.5,
          fontWeight: '600',
          color: colors.textLight,
        },
        weekEmptyTotals: {
          fontSize: 12.5,
          fontWeight: '500',
          color: colors.textMuted,
          marginTop: spacing.smh,
          paddingTop: spacing.smh,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.divider,
        },
        dayRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: spacing.md,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
          gap: spacing.md,
        },
        dayRowLast: {
          borderBottomWidth: 0,
        },
        dayLeft: {
          flex: 1,
          minWidth: 0,
        },
        dayLabelRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7,
        },
        todayDot: {
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: colors.primary,
        },
        dayLabel: {
          fontSize: 15,
          fontWeight: '600',
          color: colors.text,
          letterSpacing: -0.2,
        },
        dayLabelToday: {
          color: colors.primary,
          fontWeight: '700',
        },
        dayMacros: {
          fontSize: 12.5,
          fontWeight: '500',
          color: colors.textLight,
          marginTop: 3,
        },
        dayMacrosEmpty: {
          fontSize: 12.5,
          fontWeight: '500',
          color: colors.textMuted,
          marginTop: 3,
        },
        dayCalories: {
          fontSize: 17,
          fontWeight: '700',
          color: colors.text,
          letterSpacing: -0.4,
          fontVariant: ['tabular-nums'],
        },
        dayCaloriesUnit: {
          fontSize: 11,
          fontWeight: '600',
          color: colors.textLight,
        },
        dayCaloriesEmpty: {
          fontSize: 17,
          fontWeight: '600',
          color: colors.textMuted,
        },
        loadingWrap: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        },
        emptyState: {
          alignItems: 'center',
          paddingVertical: 72,
          gap: 16,
          paddingHorizontal: 32,
        },
        emptyIconWrap: {
          width: 68,
          height: 68,
          borderRadius: 34,
          backgroundColor: colors.surfaceElevated,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.divider,
          alignItems: 'center',
          justifyContent: 'center',
        },
        emptyText: {
          fontSize: 14.5,
          color: colors.textLight,
          textAlign: 'center',
          lineHeight: 22,
        },
      }),
    [colors]
  );

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const startDate = subtractCalendarDays(today, PROGRESS_HISTORY_DAYS - 1);
      const allDates = listCalendarDaysInRange(startDate, today);
      const { DailyLogService } = await import('../../services/dailyLogService');
      const logs = await DailyLogService.getDailyLogsInRange(startDate, today);
      const logByDate = new Map<string, DailyLog>();
      for (const log of logs) logByDate.set(log.date, log);

      const built: DayNutritionRow[] = allDates.map((date) => {
        const log = logByDate.get(date);
        const hasLog = NutritionService.isDayWithFoodOrManualMacros(log);
        const nutrition = log
          ? NutritionService.getDayTotalNutrition(log)
          : { calories: 0, protein: 0, carbs: 0, fat: 0 };
        return {
          date,
          hasLog,
          calories: nutrition.calories,
          protein: nutrition.protein,
          carbs: nutrition.carbs,
          fat: nutrition.fat,
        };
      });

      setRows(built.reverse());
    } catch (e) {
      logger.error('ProgressHistoryScreen: load failed', e);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    if (visible) void loadHistory();
  }, [visible, loadHistory]);

  const weekGroups = useMemo((): WeekGroup[] => {
    const groups: WeekGroup[] = [];
    for (let w = 0; w < PROGRESS_HISTORY_WEEKS; w++) {
      const days = rows.slice(w * 7, w * 7 + 7);
      if (days.length === 0) continue;
      const totals = sumWeekNutrition(days);
      groups.push({
        weekIndex: w + 1,
        startDate: days[days.length - 1].date,
        endDate: days[0].date,
        days,
        ...totals,
      });
    }
    return groups;
  }, [rows]);

  const hasAnyLog = rows.some((r) => r.hasLog);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      {...(Platform.OS === 'ios' ? { presentationStyle: 'fullScreen' as const } : {})}
      onRequestClose={onClose}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              void hapticSelection();
              onClose();
            }}
            accessibilityLabel="Close history"
          >
            <Icon name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>History</Text>
            <Text style={styles.headerSub}>Past {PROGRESS_HISTORY_WEEKS} weeks · calories & macros</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <SmoothScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: spacing.xxl + insets.bottom },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {!hasAnyLog ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyIconWrap}>
                  <Icon name="time-outline" size={28} color={colors.primary} />
                </View>
                <Text style={styles.emptyText}>
                  No food logs in the last {PROGRESS_HISTORY_WEEKS} weeks. Log meals on the Daily tab to see totals
                  here.
                </Text>
              </View>
            ) : (
              weekGroups.map((group) => {
                const avgPerDay =
                  group.loggedDays > 0 ? Math.round(group.totalCalories / group.loggedDays) : 0;

                return (
                  <View key={group.startDate} style={styles.weekSection}>
                    <View style={styles.weekHeader}>
                      <Text style={styles.weekOverline}>Week {group.weekIndex}</Text>
                      <Text style={styles.weekRange}>
                        {formatWeekDateRange(group.startDate, group.endDate)}
                      </Text>

                      {group.loggedDays > 0 ? (
                        <View style={styles.weekMetaRow}>
                          <Text style={styles.weekAvg}>
                            {avgPerDay.toLocaleString()} <Text style={styles.weekAvgUnit}>kcal/day avg</Text>
                          </Text>
                          <View style={styles.weekMetaSpacer} />
                          <Text style={styles.weekLoggedMeta}>
                            {group.loggedDays} of {group.days.length} days
                          </Text>
                        </View>
                      ) : (
                        <Text style={styles.weekEmptyTotals}>No logs this week</Text>
                      )}
                    </View>

                    {group.days.map((day, dayIdx) => {
                      const isToday = day.date === today;
                      const isLastDay = dayIdx === group.days.length - 1;
                      return (
                        <View key={day.date} style={[styles.dayRow, isLastDay && styles.dayRowLast]}>
                          <View style={styles.dayLeft}>
                            <View style={styles.dayLabelRow}>
                              {isToday ? <View style={styles.todayDot} /> : null}
                              <Text
                                style={[styles.dayLabel, isToday && styles.dayLabelToday]}
                                numberOfLines={1}
                              >
                                {formatHistoryDayLabel(day.date, today)}
                              </Text>
                            </View>
                            {day.hasLog ? (
                              <Text style={styles.dayMacros}>
                                P {Math.round(day.protein)}g{'   ·   '}C {Math.round(day.carbs)}g
                                {'   ·   '}F {Math.round(day.fat)}g
                              </Text>
                            ) : (
                              <Text style={styles.dayMacrosEmpty}>Not logged</Text>
                            )}
                          </View>
                          {day.hasLog ? (
                            <Text style={styles.dayCalories}>
                              {Math.round(day.calories).toLocaleString()}{' '}
                              <Text style={styles.dayCaloriesUnit}>kcal</Text>
                            </Text>
                          ) : (
                            <Text style={styles.dayCaloriesEmpty}>—</Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                );
              })
            )}
          </SmoothScrollView>
        )}
      </View>
    </Modal>
  );
}
