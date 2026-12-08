import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SmoothScrollView from './ui/SmoothScrollView';
import Icon from './Icon';
import WhoopStyleRingGauge from './progress/WhoopStyleRingGauge';
import { monthlyStatsWhoopChrome as chrome } from './progress/monthlyStatsWhoopChrome';
import type { User } from '../types';
import { hapticSelection } from '../utils/haptics';
import { parseLocalCalendarDate } from '../utils/calendarDate';
import {
  loadMonthlyProgressData,
  MONTHLY_STATS_DAYS,
  type MonthlyStats,
} from '../services/progressStatsService';
import logger from '../utils/logger';
import { spacing, radius } from '../styles/tokens';

interface MonthlyStatsScreenProps {
  visible: boolean;
  onClose: () => void;
  user: User;
}

type MonthlyTab = 'overview' | 'nutrition' | 'goals' | 'weeks';

const TABS: { key: MonthlyTab; label: string }[] = [
  { key: 'overview', label: 'OVERVIEW' },
  { key: 'nutrition', label: 'NUTRITION' },
  { key: 'goals', label: 'GOALS' },
  { key: 'weeks', label: 'WEEKS' },
];

function formatDayLabel(ymd: string): string {
  return parseLocalCalendarDate(ymd).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function pct(n: number, d: number): number {
  if (d <= 0) return 0;
  return Math.round((100 * n) / d);
}

function WhoopSideMetric({
  value,
  valueColor,
  label,
  sublabel,
  align,
}: {
  value: string;
  valueColor: string;
  label: string;
  sublabel?: string;
  align: 'left' | 'right';
}) {
  return (
    <View style={[sideMetricStyles.col, align === 'right' && sideMetricStyles.colRight]}>
      <Text style={[sideMetricStyles.value, { color: valueColor }]}>{value}</Text>
      <Text style={sideMetricStyles.label}>{label}</Text>
      {sublabel ? <Text style={sideMetricStyles.sub}>{sublabel}</Text> : null}
    </View>
  );
}

const sideMetricStyles = StyleSheet.create({
  col: { flex: 1, minWidth: 0 },
  colRight: { alignItems: 'flex-end' },
  value: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: chrome.textMuted,
    letterSpacing: 1,
    marginTop: 2,
  },
  sub: { fontSize: 12, fontWeight: '600', color: chrome.textSecondary, marginTop: 4 },
});

function WhoopCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

function WhoopActivityRow({
  badge,
  badgeColor,
  title,
  subtitle,
  trailing,
}: {
  badge: string;
  badgeColor: string;
  title: string;
  subtitle: string;
  trailing?: string;
}) {
  return (
    <View style={styles.activityRow}>
      <View style={[styles.activityBadge, { backgroundColor: badgeColor }]}>
        <Text style={styles.activityBadgeText}>{badge}</Text>
      </View>
      <View style={styles.activityBody}>
        <Text style={styles.activityTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.activitySub} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      {trailing ? <Text style={styles.activityTrailing}>{trailing}</Text> : null}
    </View>
  );
}

function WhoopHeaderAvatar({ name }: { name?: string | null }) {
  const initials = name
    ? name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';
  return (
    <View style={styles.headerAvatar}>
      {initials ? (
        <Text style={styles.headerAvatarText}>{initials}</Text>
      ) : (
        <Icon name="person-outline" size={18} color={chrome.textSecondary} />
      )}
    </View>
  );
}

function WhoopStatTile({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={styles.statTile}>
      <Text style={[styles.statTileValue, { color: accent }]}>{value}</Text>
      <Text style={styles.statTileLabel}>{label}</Text>
    </View>
  );
}

export default function MonthlyStatsScreen({ visible, onClose, user }: MonthlyStatsScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const horizontalPadding = Math.max(spacing.md, Math.min(20, width * 0.05));

  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<MonthlyStats | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MonthlyTab>('overview');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await loadMonthlyProgressData(user.id, user);
      setStats(result.stats);
    } catch (e) {
      logger.error('MonthlyStatsScreen: load failed', e);
      setLoadError('Could not load your monthly stats. Try again.');
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (visible) {
      setActiveTab('overview');
      void load();
    }
  }, [visible, load]);

  const ringSegments = useMemo(() => {
    if (!stats?.hasData) {
      return [
        { percent: 0, color: chrome.yellow },
        { percent: 0, color: chrome.blue },
        { percent: 0, color: chrome.purple },
      ];
    }
    const caloriePct =
      user.dailyCalories > 0 ? pct(stats.daysAtOrBelowCalories, stats.loggedDays) : stats.loggingRatePercent;
    const proteinPct =
      user.proteinTarget > 0 ? pct(stats.daysAtOrAboveProtein, stats.loggedDays) : stats.loggingRatePercent;
    return [
      { percent: stats.loggingRatePercent, color: chrome.yellow },
      { percent: caloriePct, color: chrome.blue },
      { percent: proteinPct, color: chrome.purple },
    ];
  }, [stats, user.dailyCalories, user.proteinTarget]);

  const headerTitle = stats?.hasData ? stats.periodLabel.toUpperCase() : `LAST ${MONTHLY_STATS_DAYS} DAYS`;

  const renderTabs = () => (
    <View style={styles.tabRow}>
      {TABS.map((tab) => {
        const active = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabBtn}
            onPress={() => {
              void hapticSelection();
              setActiveTab(tab.key);
            }}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            {active ? <View style={styles.tabIndicator} /> : <View style={styles.tabIndicatorSpacer} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderOverview = (s: MonthlyStats) => {
    const caloriePct =
      user.dailyCalories > 0 ? pct(s.daysAtOrBelowCalories, s.loggedDays) : s.loggingRatePercent;
    const proteinPct =
      user.proteinTarget > 0 ? pct(s.daysAtOrAboveProtein, s.loggedDays) : 0;

    return (
      <>
        <View style={styles.ringSection}>
          <WhoopSideMetric
            align="left"
            value={`${s.loggingRatePercent}%`}
            valueColor={chrome.yellow}
            label="CONSISTENCY"
            sublabel={
              s.longestLoggingStreak > 1 ? `${s.longestLoggingStreak}d best streak` : `${s.loggedDays}d logged`
            }
          />
          <WhoopStyleRingGauge segments={ringSegments} size={Math.min(200, width * 0.48)} trackColor={chrome.track}>
            <View style={styles.ringCenter}>
              <Icon name="flame" size={28} color={chrome.primary} />
            </View>
          </WhoopStyleRingGauge>
          <WhoopSideMetric
            align="right"
            value={`${s.avgCalories}`}
            valueColor={chrome.blue}
            label="AVG KCAL"
            sublabel={`${s.avgProtein}g protein`}
          />
        </View>

        <WhoopCard>
          <Text style={styles.cardKicker}>PERIOD SUMMARY</Text>
          <Text style={styles.cardTitle}>{s.periodLabel}</Text>
          <Text style={styles.cardBody}>
            You logged {s.loggedDays} of {s.daysInPeriod} days ({s.loggingRatePercent}% consistency).
            {user.dailyCalories > 0
              ? ` Calorie goal met on ${s.daysAtOrBelowCalories} logged days (${caloriePct}%).`
              : ''}
            {user.proteinTarget > 0
              ? ` Protein target hit on ${s.daysAtOrAboveProtein} days (${proteinPct}%).`
              : ''}
          </Text>
        </WhoopCard>

        <TouchableOpacity style={styles.actionBar} activeOpacity={0.9}>
          <Icon name="chatbubble-ellipses-outline" size={18} color={chrome.textSecondary} />
          <Text style={styles.actionBarText}>
            {s.totalFoodEntries} food entries · {s.avgCarbs}g carbs · {s.avgFat}g fat avg
          </Text>
        </TouchableOpacity>

        <View style={styles.splitCard}>
          <View style={styles.splitHalf}>
            <Text style={styles.splitKicker}>HIGHEST DAY</Text>
            <Text style={[styles.splitValue, { color: chrome.yellow }]}>
              {s.highestDay ? `${s.highestDay.calories}` : '—'}
            </Text>
            <Text style={styles.splitMeta}>
              {s.highestDay ? formatDayLabel(s.highestDay.date) : 'No data'}
            </Text>
          </View>
          <View style={styles.splitDivider} />
          <View style={[styles.splitHalf, styles.splitHalfRight]}>
            <Text style={styles.splitKicker}>LOWEST DAY</Text>
            <Text style={[styles.splitValue, { color: chrome.green }]}>
              {s.lowestDay ? `${s.lowestDay.calories}` : '—'}
            </Text>
            <Text style={styles.splitMeta}>
              {s.lowestDay ? formatDayLabel(s.lowestDay.date) : 'No data'}
            </Text>
          </View>
        </View>

        {s.topFoods.length > 0 && (
          <>
            <Text style={styles.sectionHeader}>TOP FOODS</Text>
            {s.topFoods.slice(0, 3).map((f) => (
              <WhoopActivityRow
                key={f.name}
                badge={`${f.count}×`}
                badgeColor={chrome.cardBgElevated}
                title={f.name}
                subtitle="Logged this period"
              />
            ))}
          </>
        )}
      </>
    );
  };

  const renderNutrition = (s: MonthlyStats) => (
    <>
      <View style={styles.statGrid}>
        <WhoopStatTile label="AVG CALORIES" value={`${s.avgCalories}`} accent={chrome.blue} />
        <WhoopStatTile label="AVG PROTEIN" value={`${s.avgProtein}g`} accent={chrome.purple} />
        <WhoopStatTile label="AVG CARBS" value={`${s.avgCarbs}g`} accent={chrome.yellow} />
        <WhoopStatTile label="AVG FAT" value={`${s.avgFat}g`} accent={chrome.green} />
      </View>

      <Text style={styles.sectionHeader}>DAY RANGE</Text>
      <WhoopActivityRow
        badge="↑"
        badgeColor="#422006"
        title="Highest calorie day"
        subtitle={s.highestDay ? formatDayLabel(s.highestDay.date) : '—'}
        trailing={s.highestDay ? `${s.highestDay.calories} kcal` : undefined}
      />
      <WhoopActivityRow
        badge="↓"
        badgeColor="#14532D"
        title="Lowest calorie day"
        subtitle={s.lowestDay ? formatDayLabel(s.lowestDay.date) : '—'}
        trailing={s.lowestDay ? `${s.lowestDay.calories} kcal` : undefined}
      />

      <WhoopCard style={{ marginTop: spacing.md }}>
        <Text style={styles.cardKicker}>ENTRIES</Text>
        <Text style={styles.cardTitle}>{s.totalFoodEntries}</Text>
        <Text style={styles.cardBody}>Total food items logged across the period.</Text>
      </WhoopCard>
    </>
  );

  const renderGoals = (s: MonthlyStats) => {
    const weightSubtitle =
      s.weightChange != null
        ? `${s.weightChange > 0 ? '+' : ''}${s.weightChange} kg over period`
        : s.weightStart != null
          ? 'Single weigh-in'
          : 'No weight logged';

    return (
      <>
        <View style={styles.ringSection}>
          <WhoopSideMetric
            align="left"
            value={
              user.dailyCalories > 0
                ? `${pct(s.daysAtOrBelowCalories, s.loggedDays)}%`
                : '—'
            }
            valueColor={chrome.blue}
            label="CAL GOAL"
            sublabel={
              user.dailyCalories > 0
                ? `${s.daysAtOrBelowCalories}/${s.loggedDays} days`
                : 'Set a calorie target'
            }
          />
          <WhoopStyleRingGauge
            segments={ringSegments}
            size={Math.min(180, width * 0.42)}
            trackColor={chrome.track}
          >
            <View style={styles.ringCenter}>
              <Icon name="flag-outline" size={26} color={chrome.yellow} />
            </View>
          </WhoopStyleRingGauge>
          <WhoopSideMetric
            align="right"
            value={
              user.proteinTarget > 0
                ? `${pct(s.daysAtOrAboveProtein, s.loggedDays)}%`
                : '—'
            }
            valueColor={chrome.purple}
            label="PROTEIN"
            sublabel={
              user.proteinTarget > 0
                ? `${s.daysAtOrAboveProtein}/${s.loggedDays} days`
                : 'Set a protein target'
            }
          />
        </View>

        <View style={styles.statGrid}>
          {user.dailyCalories > 0 && (
            <WhoopStatTile
              label="CALORIE TARGET"
              value={`${user.dailyCalories}`}
              accent={chrome.blue}
            />
          )}
          {user.proteinTarget > 0 && (
            <WhoopStatTile
              label="PROTEIN TARGET"
              value={`${user.proteinTarget}g`}
              accent={chrome.purple}
            />
          )}
          <WhoopStatTile
            label="LOGGED DAYS"
            value={`${s.loggedDays}`}
            accent={chrome.yellow}
          />
          <WhoopStatTile
            label="BEST STREAK"
            value={`${s.longestLoggingStreak}d`}
            accent={chrome.green}
          />
        </View>

        <Text style={styles.sectionHeader}>WEIGHT</Text>
        <WhoopActivityRow
          badge="kg"
          badgeColor={chrome.cardBgElevated}
          title={s.weightEnd != null ? `${s.weightEnd} kg current` : 'No weight logged'}
          subtitle={weightSubtitle}
        />
      </>
    );
  };

  const renderWeeks = (s: MonthlyStats) => {
    const weeks = s.weeklyAverages.filter((w) => w.loggedDays > 0);
    if (weeks.length === 0) {
      return (
        <WhoopCard>
          <Text style={styles.cardBody}>No weekly averages yet. Log meals across multiple weeks to see trends.</Text>
        </WhoopCard>
      );
    }
    return (
      <>
        <Text style={styles.sectionHeader}>WEEKLY AVERAGES</Text>
        {weeks.map((w) => (
          <WhoopActivityRow
            key={w.label}
            badge={String(w.avgCalories)}
            badgeColor={chrome.blue}
            title={w.label}
            subtitle={`${w.loggedDays} logged day${w.loggedDays === 1 ? '' : 's'}`}
            trailing="kcal avg"
          />
        ))}
      </>
    );
  };

  const renderContent = () => {
    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={chrome.primary} />
          <Text style={styles.hint}>Loading last {MONTHLY_STATS_DAYS} days…</Text>
        </View>
      );
    }

    if (loadError) {
      return (
        <WhoopCard>
          <Text style={styles.errorText}>{loadError}</Text>
          <TouchableOpacity onPress={() => void load()} style={styles.retryBtn} activeOpacity={0.85}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </WhoopCard>
      );
    }

    if (!stats?.hasData) {
      return (
        <WhoopCard>
          <Icon name="calendar-outline" size={32} color={chrome.textMuted} />
          <Text style={[styles.cardBody, { marginTop: 12, textAlign: 'center' }]}>
            No meals logged in the past {MONTHLY_STATS_DAYS} days. Log food on the Daily tab to see monthly trends
            here.
          </Text>
        </WhoopCard>
      );
    }

    switch (activeTab) {
      case 'nutrition':
        return renderNutrition(stats);
      case 'goals':
        return renderGoals(stats);
      case 'weeks':
        return renderWeeks(stats);
      default:
        return renderOverview(stats);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <StatusBar barStyle="light-content" />
      <View
        style={[
          styles.page,
          { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 0) },
        ]}
      >
        <View style={{ paddingHorizontal: horizontalPadding }}>
          <View style={styles.topBar}>
            <View style={styles.topBarSide}>
              <WhoopHeaderAvatar name={user.name} />
            </View>
            <Text style={styles.topBarTitle} numberOfLines={1}>
              {headerTitle}
            </Text>
            <TouchableOpacity
              onPress={() => {
                void hapticSelection();
                onClose();
              }}
              style={styles.topBarSide}
              activeOpacity={0.85}
              accessibilityLabel="Close monthly stats"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Icon name="close" size={22} color={chrome.textSecondary} />
            </TouchableOpacity>
          </View>
          {stats?.hasData ? renderTabs() : null}
        </View>

        <SmoothScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: horizontalPadding,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xxl + insets.bottom,
          }}
        >
          {renderContent()}
        </SmoothScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: chrome.pageBg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    marginBottom: 4,
  },
  topBarSide: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: chrome.text,
    letterSpacing: 1,
    textAlign: 'center',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: chrome.cardBgElevated,
    borderWidth: 1.5,
    borderColor: chrome.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: chrome.textSecondary,
  },
  tabRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: chrome.border,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
    color: chrome.textMuted,
    letterSpacing: 0.8,
  },
  tabTextActive: {
    color: chrome.text,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '12%',
    right: '12%',
    height: 2,
    backgroundColor: chrome.text,
    borderRadius: 1,
  },
  tabIndicatorSpacer: {
    height: 2,
  },
  ringSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
    gap: 4,
  },
  ringCenter: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: chrome.cardBg,
    borderWidth: 1,
    borderColor: chrome.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: chrome.cardBg,
    borderRadius: radius.lgh,
    padding: spacing.lgh,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: chrome.border,
  },
  cardKicker: {
    fontSize: 10,
    fontWeight: '700',
    color: chrome.textMuted,
    letterSpacing: 1,
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: chrome.text,
    marginBottom: 8,
  },
  cardBody: {
    fontSize: 14,
    color: chrome.textSecondary,
    lineHeight: 21,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: chrome.cardBg,
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: spacing.lgh,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: chrome.border,
  },
  actionBarText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: chrome.textSecondary,
  },
  splitCard: {
    flexDirection: 'row',
    backgroundColor: chrome.cardBg,
    borderRadius: radius.lgh,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: chrome.border,
    overflow: 'hidden',
  },
  splitHalf: {
    flex: 1,
    padding: spacing.lgh,
  },
  splitHalfRight: {
    alignItems: 'flex-end',
  },
  splitDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: chrome.border,
  },
  splitKicker: {
    fontSize: 10,
    fontWeight: '700',
    color: chrome.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  splitValue: {
    fontSize: 26,
    fontWeight: '800',
  },
  splitMeta: {
    fontSize: 12,
    color: chrome.textSecondary,
    marginTop: 4,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: chrome.textMuted,
    letterSpacing: 1.2,
    marginBottom: spacing.sm2,
    marginTop: spacing.sm,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: chrome.cardBg,
    borderRadius: radius.lgh,
    padding: spacing.md,
    marginBottom: spacing.sm2,
    borderWidth: 1,
    borderColor: chrome.border,
    gap: 12,
  },
  activityBadge: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: chrome.text,
  },
  activityBody: {
    flex: 1,
    minWidth: 0,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: chrome.text,
  },
  activitySub: {
    fontSize: 12,
    color: chrome.textSecondary,
    marginTop: 2,
  },
  activityTrailing: {
    fontSize: 12,
    fontWeight: '700',
    color: chrome.textMuted,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.md,
  },
  statTile: {
    width: '48%',
    backgroundColor: chrome.cardBg,
    borderRadius: radius.lgh,
    padding: spacing.lgh,
    borderWidth: 1,
    borderColor: chrome.border,
  },
  statTileValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statTileLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: chrome.textMuted,
    letterSpacing: 0.8,
    marginTop: 6,
  },
  centered: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  hint: {
    fontSize: 13,
    color: chrome.textMuted,
    marginTop: 16,
  },
  errorText: {
    fontSize: 14,
    color: '#F87171',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryBtn: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: chrome.cardBgElevated,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
    color: chrome.primary,
  },
});
