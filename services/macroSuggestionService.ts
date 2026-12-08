/**
 * Schedules optional local notifications suggesting users review calorie/macro targets
 * after meaningful weight movement or ~2 weeks without updating health_profile.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { isOnline } from './connectivityService';
import { supabase } from '../lib/supabase';
import logger from '../utils/logger';
import { DailyLogService } from './dailyLogService';
import { NotificationService } from './notificationService';

const EVAL_COOLDOWN_MS = 12 * 60 * 60 * 1000;
const NUDGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
/** Minimum span between first & last weight log to treat trend as meaningful (days). */
const WEIGHT_SPAN_DAYS_MIN = 7;
/** Absolute change (kg) across the span — suggests redoing targets. */
const WEIGHT_DELTA_KG_MIN = 2.5;
/** Vs profile-stored weight (kg). */
const WEIGHT_VS_PROFILE_KG_MIN = 2;
const DELAY_SECONDS = 5400; // 90 min — feels helpful, not instant

const STORAGE_EVAL_MS = 'macroSuggestionLastEvalMs';

export type MacroSuggestionReason = 'weight_change';

function daysBetween(a: string, b: string): number {
  const ms = Math.abs(new Date(b).getTime() - new Date(a).getTime());
  return ms / (24 * 60 * 60 * 1000);
}

async function cancelPendingMacroSuggestions(): Promise<void> {
  try {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    for (const p of pending) {
      const t = (p.content.data as { type?: string } | undefined)?.type;
      if (t === 'macro_suggestion') {
        await Notifications.cancelScheduledNotificationAsync(p.identifier);
      }
    }
  } catch (e) {
    logger.warn('macroSuggestion cancelPending:', e);
  }
}

/** Cancel delayed macro nudges (e.g. user turned off “Macro refresh tips”). */
export async function cancelMacroSuggestionNotifications(): Promise<void> {
  await cancelPendingMacroSuggestions();
}

export class MacroSuggestionService {
  /**
   * Call after logs/weights sync. Schedules at most one delayed local notification
   * when rules match and preferences allow; respects cooldowns.
   */
  static async maybeSchedule(userId: string): Promise<void> {
    if (Platform.OS === 'web') return;
    if (!isOnline()) return; // reads/writes the profile — skip while offline

    const perm = await NotificationService.getPermissionStatus();
    if (perm !== 'granted') return;

    const lastEval = await AsyncStorage.getItem(STORAGE_EVAL_MS);
    const now = Date.now();
    if (lastEval && now - Number(lastEval) < EVAL_COOLDOWN_MS) return;

    try {
      const prefs = await NotificationService.getPreferences(userId);
      if (!prefs || prefs.macro_update_nudges === false) return;

      const { data: profileRow, error: pe } = await supabase
        .from('personal_profile')
        .select('preferences')
        .eq('id', userId)
        .maybeSingle();
      if (pe) return;

      const rawPrefs = (profileRow?.preferences as Record<string, unknown>) ?? {};
      const lastSent = rawPrefs.lastMacroSuggestionAt as string | undefined;
      if (lastSent) {
        const t = new Date(lastSent).getTime();
        if (Number.isFinite(t) && now - t < NUDGE_COOLDOWN_MS) return;
      }

      const { data: hp, error: he } = await supabase
        .from('health_profile')
        .select('weight_kg')
        .eq('id', userId)
        .maybeSingle();
      if (he || !hp) return;

      const profileWeight =
        hp.weight_kg != null && Number.isFinite(Number(hp.weight_kg)) ? Number(hp.weight_kg) : null;

      const weights = await DailyLogService.getWeightHistory();
      let reason: MacroSuggestionReason | null = null;

      if (weights.length >= 2) {
        const first = weights[0];
        const last = weights[weights.length - 1];
        const span = daysBetween(first.date, last.date);
        const delta = Math.abs(last.weight - first.weight);
        if (span >= WEIGHT_SPAN_DAYS_MIN && delta >= WEIGHT_DELTA_KG_MIN) {
          reason = 'weight_change';
        }
      }

      if (reason == null && weights.length >= 1 && profileWeight != null) {
        const latest = weights[weights.length - 1].weight;
        if (Math.abs(latest - profileWeight) >= WEIGHT_VS_PROFILE_KG_MIN) {
          reason = 'weight_change';
        }
      }

      if (reason == null) return;

      await cancelPendingMacroSuggestions();

      const title = 'Your weight shifted';
      const body = 'Your weight has changed—refresh your calorie target so it stays accurate.';

      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: { type: 'macro_suggestion', reason },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: DELAY_SECONDS,
          repeats: false,
        },
      });

      const mergedPrefs = {
        ...rawPrefs,
        lastMacroSuggestionAt: new Date().toISOString(),
      };
      await supabase.from('personal_profile').update({ preferences: mergedPrefs }).eq('id', userId);
    } catch (e) {
      logger.error('MacroSuggestionService.maybeSchedule:', e);
    } finally {
      await AsyncStorage.setItem(STORAGE_EVAL_MS, String(now));
    }
  }
}
