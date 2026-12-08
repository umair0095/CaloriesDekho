import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { hapticSelection } from '../../utils/haptics';
import Icon from '../Icon';
import {
  toLocalCalendarDate,
  subtractCalendarDays,
  getCalendarWeekDateRange,
  listCalendarDaysInRange,
  formatCalendarDateRangeLabel,
} from '../../utils/calendarDate';
import { DAILY_LOG_RETENTION_DAYS } from '../../services/dailyLogRetention';
import type { DailyLog } from '../../types';
import { NutritionService } from '../../services/nutritionService';

export type WeekDayStripProps = {
  selectedDate: string;
  weekLogs: DailyLog[];
  onSelectDate: (date: string) => void;
  /** Daily calorie target; checkmarks show only on days at or under this goal with logged food/macros. */
  calorieTarget?: number;
};

type WeekDay = { date: string; letter: string; isFuture: boolean };
type Week = { startDate: string; endDate: string; days: WeekDay[]; isCurrent: boolean };

/** Calendar weeks (Mon–Sun) from the oldest retained week up to the current week. */
function buildWeeks(): Week[] {
  const today = toLocalCalendarDate();
  const oldestRetained = subtractCalendarDays(today, DAILY_LOG_RETENTION_DAYS - 1);
  const currentWeekStart = getCalendarWeekDateRange(today).startDate;
  const weeks: Week[] = [];
  let cursor = getCalendarWeekDateRange(oldestRetained).startDate;
  while (cursor <= currentWeekStart) {
    const { startDate, endDate } = getCalendarWeekDateRange(cursor);
    const days = listCalendarDaysInRange(startDate, endDate).map((date) => {
      const d = new Date(`${date}T00:00:00`);
      return { date, letter: d.toLocaleDateString('en-US', { weekday: 'narrow' }), isFuture: date > today };
    });
    weeks.push({ startDate, endDate, days, isCurrent: startDate === currentWeekStart });
    cursor = subtractCalendarDays(startDate, -7);
  }
  return weeks;
}

export default function WeekDayStrip({
  selectedDate,
  weekLogs,
  onSelectDate,
  calorieTarget = 0,
}: WeekDayStripProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const weeks = useMemo(() => buildWeeks(), []);

  const logByDate = useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const log of weekLogs) map.set(log.date, log);
    return map;
  }, [weekLogs]);

  const scrollRef = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  // The week page that contains the currently selected day (defaults to the current week).
  const selectedWeekIndex = useMemo(() => {
    const idx = weeks.findIndex((w) => selectedDate >= w.startDate && selectedDate <= w.endDate);
    return idx === -1 ? weeks.length - 1 : idx;
  }, [weeks, selectedDate]);
  const [pageIndex, setPageIndex] = useState(selectedWeekIndex);

  // Keep the visible page in sync when the selected day jumps to another week.
  useEffect(() => {
    if (width <= 0) return;
    scrollRef.current?.scrollTo({ x: selectedWeekIndex * width, animated: false });
    setPageIndex(selectedWeekIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWeekIndex, width]);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    setPageIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const activeWeek = weeks[pageIndex] ?? weeks[weeks.length - 1];
  const weekLabel = activeWeek && !activeWeek.isCurrent
    ? formatCalendarDateRangeLabel(activeWeek.startDate, activeWeek.endDate)
    : '';

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text style={styles.weekLabel} numberOfLines={1}>
        {weekLabel}
      </Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={weeks.length > 1}
        onMomentumScrollEnd={onMomentumEnd}
      >
        {weeks.map((week) => (
          <View key={week.startDate} style={[styles.strip, width > 0 ? { width } : undefined]}>
            {week.days.map((day) => {
              const isSelected = day.date === selectedDate;
              const log = logByDate.get(day.date);
              const goalMet = !day.isFuture && NutritionService.isDayAtOrUnderCalorieGoal(log, calorieTarget);
              const a11yStatus = day.isFuture
                ? 'Upcoming day'
                : !calorieTarget
                  ? 'No calorie goal set'
                  : goalMet
                    ? 'Calorie goal met'
                    : 'Calorie goal not met';
              return (
                <TouchableOpacity
                  key={day.date}
                  style={styles.dayCol}
                  disabled={day.isFuture}
                  onPress={() => {
                    void hapticSelection();
                    onSelectDate(day.date);
                  }}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: day.isFuture }}
                  accessibilityLabel={`${day.letter}, ${a11yStatus}`}
                >
                  {isSelected ? <View style={styles.selectedDot} /> : <View style={styles.dotSpacer} />}
                  <Text
                    style={[
                      styles.letter,
                      isSelected && styles.letterSelected,
                      day.isFuture && styles.letterFuture,
                    ]}
                  >
                    {day.letter}
                  </Text>
                  <View style={styles.circleWrap}>
                    {day.isFuture ? (
                      <View style={styles.circleFuture} />
                    ) : goalMet ? (
                      <View
                        style={[
                          styles.circleFilled,
                          isSelected && { backgroundColor: colors.text, borderColor: colors.text },
                        ]}
                      >
                        <Icon name="checkmark" size={12} color="#FFFFFF" />
                      </View>
                    ) : (
                      <View style={[styles.circleEmpty, isSelected && styles.circleEmptySelected]} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    weekLabel: {
      fontSize: 11.5,
      fontWeight: '700',
      letterSpacing: 0.3,
      color: colors.textMuted,
      textAlign: 'center',
      marginBottom: 6,
    },
    strip: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
      paddingTop: 4,
      paddingBottom: 8,
    },
    dayCol: {
      flex: 1,
      alignItems: 'center',
      minWidth: 0,
    },
    selectedDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.text,
      marginBottom: 4,
    },
    dotSpacer: {
      height: 9,
      marginBottom: 0,
    },
    letter: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMuted,
      marginBottom: 10,
    },
    letterSelected: {
      fontWeight: '800',
      color: colors.text,
    },
    letterFuture: {
      color: colors.textLight,
      opacity: 0.5,
    },
    circleWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    circleEmpty: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1.5,
      borderColor: colors.success,
      backgroundColor: 'transparent',
    },
    circleEmptySelected: {
      borderWidth: 2,
      borderColor: colors.success,
    },
    circleFuture: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1.5,
      borderColor: colors.divider,
      backgroundColor: 'transparent',
      opacity: 0.6,
    },
    circleFilled: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.primary,
      borderWidth: 1.5,
      borderColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
