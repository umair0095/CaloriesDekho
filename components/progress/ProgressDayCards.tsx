import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { elevation } from '../../styles/tokens';
import { PROGRESS_CARD_RADIUS } from './CashStyleProgressCards';
import Icon from '../Icon';
import { NutritionService } from '../../services/nutritionService';
import { DailyLog } from '../../types';
import { parseLocalCalendarDate } from '../../utils/calendarDate';
import { PROGRESS_TITLE_CASE } from './progressTextStyles';

const DAY_CARD_WIDTH = 92;

function weekdayShort(date: string, isToday: boolean): string {
  if (isToday) return 'Today';
  return parseLocalCalendarDate(date).toLocaleDateString('en-US', { weekday: 'short' });
}

function dayOfMonth(date: string): string {
  return String(parseLocalCalendarDate(date).getDate());
}

function formatSleepHours(hours: number): string {
  return `${Math.round(hours * 10) / 10}h`;
}

export function formatSleepHoursLabel(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(hours) || hours <= 0) return 'Not logged today';
  return formatSleepHours(hours);
}

function formatStepCount(steps: number): string {
  return steps.toLocaleString();
}

export function formatStepsLabel(steps: number | null | undefined): string {
  if (steps == null || !Number.isFinite(steps) || steps <= 0) return 'Not logged today';
  return formatStepCount(steps);
}

interface DayCardShellProps {
  date: string;
  isToday: boolean;
  accentColor: string;
  logged: boolean;
  statusIcon?: 'checkmark' | 'close' | 'add';
  statusTint?: string;
  value: string;
  detail?: string;
  onPress?: () => void;
  onClear?: () => void;
}

function DayCardShell({
  date,
  isToday,
  accentColor,
  logged,
  statusIcon,
  statusTint,
  value,
  detail,
  onPress,
  onClear,
}: DayCardShellProps) {
  const { colors } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          width: DAY_CARD_WIDTH,
          minHeight: 108,
          borderRadius: PROGRESS_CARD_RADIUS,
          paddingVertical: 10,
          paddingHorizontal: 8,
          alignItems: 'center',
          borderWidth: 1.5,
          backgroundColor: colors.surfaceElevated,
          ...elevation.soft,
          shadowColor: colors.shadow,
          shadowOpacity: 0.06,
        },
        weekday: {
          fontSize: 9,
          fontWeight: '700',
          color: colors.textMuted,
          letterSpacing: 0.3,
          textTransform: 'capitalize',
        },
        dayNum: {
          fontSize: 10,
          fontWeight: '600',
          color: colors.textLight,
          marginTop: 1,
        },
        statusDot: {
          width: 22,
          height: 22,
          borderRadius: 11,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 8,
          marginBottom: 6,
        },
        emptyRing: {
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 2,
          marginTop: 8,
          marginBottom: 6,
        },
        value: {
          fontSize: 12,
          fontWeight: '800',
          color: colors.text,
          textAlign: 'center',
          lineHeight: 15,
          ...PROGRESS_TITLE_CASE,
        },
        detail: {
          fontSize: 8,
          color: colors.textMuted,
          textAlign: 'center',
          marginTop: 3,
          lineHeight: 11,
          ...PROGRESS_TITLE_CASE,
        },
        clearBtn: {
          position: 'absolute',
          top: 4,
          right: 4,
          width: 20,
          height: 20,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.errorMuted,
        },
      }),
    [colors]
  );

  const borderColor = isToday
    ? accentColor
    : logged
      ? `${accentColor}44`
      : colors.divider;
  const bg = logged ? `${accentColor}0D` : colors.surfaceElevated;

  const body = (
    <>
      <Text style={[styles.weekday, isToday && { color: accentColor }]}>{weekdayShort(date, isToday)}</Text>
      <Text style={styles.dayNum}>{dayOfMonth(date)}</Text>
      {logged ? (
        <View style={[styles.statusDot, { backgroundColor: statusTint ?? accentColor }]}>
          {statusIcon === 'close' ? (
            <Icon name="close" size={12} color="#fff" />
          ) : (
            <Icon name="checkmark" size={11} color="#fff" />
          )}
        </View>
      ) : (
        <View
          style={[
            styles.emptyRing,
            { borderColor: `${accentColor}55`, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          {onPress ? <Icon name="add" size={12} color={accentColor} /> : null}
        </View>
      )}
      <Text style={[styles.value, !logged && { color: colors.textMuted, fontSize: 11, fontWeight: '600' }]} numberOfLines={2}>
        {value}
      </Text>
      {detail ? (
        <Text style={styles.detail} numberOfLines={2}>
          {detail}
        </Text>
      ) : null}
    </>
  );

  return (
    <View
      style={[
        styles.card,
        {
          borderColor,
          backgroundColor: bg,
          borderStyle: logged || isToday ? 'solid' : 'dashed',
        },
      ]}
    >
      {logged && onClear ? (
        <TouchableOpacity
          onPress={onClear}
          style={styles.clearBtn}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityLabel={`Clear ${weekdayShort(date, isToday)}`}
        >
          <Icon name="close" size={11} color={colors.error} />
        </TouchableOpacity>
      ) : null}
      {onPress ? (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.85}
          style={{ alignItems: 'center', width: '100%' }}
          accessibilityLabel={`${weekdayShort(date, isToday)}, ${value}`}
        >
          {body}
        </TouchableOpacity>
      ) : (
        body
      )}
    </View>
  );
}

interface WeekCardStripProps {
  children: React.ReactNode;
}

export function WeekCardStrip({ children }: WeekCardStripProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingRight: 4 }}
    >
      {children}
    </ScrollView>
  );
}

export interface DailyNutritionDay {
  date: string;
  entries: number;
  nutrition: ReturnType<typeof NutritionService.getDayTotalNutrition>;
  log?: DailyLog;
}

interface DailyDayCardProps {
  day: DailyNutritionDay;
  todayCalendar: string;
  calorieTarget: number;
  accentColor: string;
}

export function DailyDayCard({ day, todayCalendar, calorieTarget, accentColor }: DailyDayCardProps) {
  const { colors } = useTheme();
  const hasFood = NutritionService.isDayWithFoodOrManualMacros(day.log);
  const isToday = day.date === todayCalendar;
  const atOrUnderGoal = calorieTarget > 0 && hasFood && day.nutrition.calories <= calorieTarget;
  const overTarget = calorieTarget > 0 && hasFood && day.nutrition.calories > calorieTarget;

  const value = hasFood ? `${Math.round(day.nutrition.calories)}` : '—';
  const detail = hasFood
    ? `kcal · P${Math.round(day.nutrition.protein)}${overTarget ? ' · over' : atOrUnderGoal ? ' · ✓' : ''}`
    : 'No log';

  return (
    <DayCardShell
      date={day.date}
      isToday={isToday}
      accentColor={accentColor}
      logged={hasFood}
      statusIcon={overTarget ? 'close' : 'checkmark'}
      statusTint={overTarget ? colors.warning : accentColor}
      value={value}
      detail={detail}
    />
  );
}

interface WeightDayCardProps {
  date: string;
  weight: number | null;
  isToday: boolean;
  accentColor: string;
  onPress: () => void;
  onClear: () => void;
}

export function WeightDayCard({ date, weight, isToday, accentColor, onPress, onClear }: WeightDayCardProps) {
  const logged = weight !== null;
  return (
    <DayCardShell
      date={date}
      isToday={isToday}
      accentColor={accentColor}
      logged={logged}
      value={logged ? `${weight}` : 'Log'}
      detail={logged ? 'kg' : isToday ? 'tap' : '—'}
      onPress={onPress}
      onClear={logged ? onClear : undefined}
    />
  );
}

interface SleepDayCardProps {
  date: string;
  sleepHours: number | null;
  isToday: boolean;
  accentColor: string;
  onPress: () => void;
  onClear: () => void;
}

export function SleepDayCard({ date, sleepHours, isToday, accentColor, onPress, onClear }: SleepDayCardProps) {
  const logged = sleepHours !== null && sleepHours > 0;
  return (
    <DayCardShell
      date={date}
      isToday={isToday}
      accentColor={accentColor}
      logged={logged}
      value={logged ? formatSleepHours(sleepHours) : 'Log'}
      detail={logged ? 'slept' : isToday ? 'tap' : '—'}
      onPress={onPress}
      onClear={logged ? onClear : undefined}
    />
  );
}

interface StepsDayCardProps {
  date: string;
  steps: number | null;
  isToday: boolean;
  accentColor: string;
  onPress: () => void;
  onClear: () => void;
}

export function StepsDayCard({ date, steps, isToday, accentColor, onPress, onClear }: StepsDayCardProps) {
  const logged = steps !== null && steps > 0;
  return (
    <DayCardShell
      date={date}
      isToday={isToday}
      accentColor={accentColor}
      logged={logged}
      value={logged ? formatStepCount(steps) : 'Log'}
      detail={logged ? 'steps' : isToday ? 'tap' : '—'}
      onPress={onPress}
      onClear={logged ? onClear : undefined}
    />
  );
}
