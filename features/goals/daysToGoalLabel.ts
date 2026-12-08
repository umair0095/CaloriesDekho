import type { GoalEtaResult } from '../../services/goalEtaService';
import type { GoalProgressResult } from './goalProgress';

const MAX_DAYS_DISPLAY = 999;

/** Log-based ETA must be within this band of the planned (TDEE) estimate to be shown. */
const LOG_ETA_PLANNED_RATIO_MIN = 0.33;
const LOG_ETA_PLANNED_RATIO_MAX = 3;

export function formatDaysToGoalCount(days: number | null | undefined): string {
  if (days == null || !Number.isFinite(days)) return '—';
  if (days <= 0) return '0 days';
  if (days > MAX_DAYS_DISPLAY) return `${MAX_DAYS_DISPLAY}+ days`;
  return `${Math.round(days)} days`;
}

/**
 * Stable "Days to Goal" label for Account tab.
 * Prefers planned deficit (profile targets); uses recent logs only when consistent.
 */
export function resolveDaysToGoalLabel(input: {
  goal: 'lose' | 'gain' | 'maintain' | string | undefined;
  goalProgress: GoalProgressResult | null;
  goalEtaFromLogs: GoalEtaResult | null;
  fallbackDaysFromCalorieGoal: number | null;
}): string {
  const { goal, goalProgress, goalEtaFromLogs, fallbackDaysFromCalorieGoal } = input;

  if (goal === 'maintain') return 'Maintenance';

  if (goalProgress?.status === 'goal_reached') return '0 days';

  let days: number | null = goalProgress?.daysRemaining ?? null;

  const eta = goalEtaFromLogs;
  if (
    eta?.status === 'on_track' &&
    eta.days != null &&
    eta.confidence !== 'low' &&
    days != null &&
    days > 0
  ) {
    const ratio = eta.days / days;
    if (ratio >= LOG_ETA_PLANNED_RATIO_MIN && ratio <= LOG_ETA_PLANNED_RATIO_MAX) {
      days = eta.days;
    }
  } else if (days == null && eta?.status === 'on_track' && eta.days != null && eta.confidence !== 'low') {
    days = eta.days;
  }

  if (days == null && fallbackDaysFromCalorieGoal != null) {
    days = Math.min(Math.max(0, fallbackDaysFromCalorieGoal), MAX_DAYS_DISPLAY);
  }

  if (days != null) return formatDaysToGoalCount(days);

  if (goalProgress?.daysRemaining != null) {
    return formatDaysToGoalCount(goalProgress.daysRemaining);
  }

  return '—';
}
