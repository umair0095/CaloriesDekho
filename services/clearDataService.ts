/**
 * Clears the user's *logged entries* — food logs, weight, sleep, steps, and
 * exercise — either for specific weeks or for all time. Profile and account
 * details (name, email, age, health profile) are never touched.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { getDailyLogsStorageKey } from './dailyLogService';
import { DailyLogRemoteSync } from './dailyLogRemoteSync';
import { WeightLogRemoteSync } from './weightLogRemoteSync';
import { SleepLogRemoteSync } from './sleepLogRemoteSync';
import { StepLogRemoteSync } from './stepLogRemoteSync';
import { isOnline } from './connectivityService';
import logger from '../utils/logger';
import type { DailyLog } from '../types';

const LOG_TABLES = ['daily_logs', 'weight_logs', 'sleep_logs', 'step_logs'] as const;

/** Inclusive YYYY-MM-DD range, or the sentinel 'all' for everything. */
export type ClearRange = { startDate: string; endDate: string } | 'all';

async function readLocalLogs(userId: string): Promise<DailyLog[]> {
  const key = getDailyLogsStorageKey(userId);
  const raw =
    Platform.OS === 'web' && typeof localStorage !== 'undefined'
      ? localStorage.getItem(key)
      : await AsyncStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DailyLog[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalLogs(userId: string, logs: DailyLog[]): Promise<void> {
  const key = getDailyLogsStorageKey(userId);
  const json = JSON.stringify(logs);
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(key, json);
  } else {
    await AsyncStorage.setItem(key, json);
  }
}

export class ClearDataService {
  /**
   * Permanently clears logged entries for the given ranges (server + on device).
   * Requires a connection so the server copy is actually removed (otherwise it
   * would just sync back down). `ranges` containing 'all' clears everything.
   */
  static async clearEntries(userId: string, ranges: ClearRange[]): Promise<void> {
    if (!userId) throw new Error('You are not signed in.');
    if (ranges.length === 0) throw new Error('Nothing selected to clear.');
    if (!isOnline()) throw new Error('You need to be online to clear data.');

    const all = ranges.includes('all');
    const dateRanges = ranges.filter((r): r is { startDate: string; endDate: string } => r !== 'all');

    // ── Server ──
    for (const table of LOG_TABLES) {
      if (all) {
        const { error } = await supabase.from(table).delete().eq('user_id', userId);
        if (error) throw error;
      } else {
        for (const r of dateRanges) {
          const { error } = await supabase
            .from(table)
            .delete()
            .eq('user_id', userId)
            .gte('date', r.startDate)
            .lte('date', r.endDate);
          if (error) throw error;
        }
      }
    }

    // ── On device ──
    const logs = await readLocalLogs(userId);
    const inRange = (date: string) => dateRanges.some((r) => date >= r.startDate && date <= r.endDate);
    const nextLogs = all ? [] : logs.filter((l) => !inRange(l.date));
    await writeLocalLogs(userId, nextLogs);

    // ── Pending offline-sync queues (so cleared rows don't get re-pushed) ──
    try {
      await Promise.all([
        DailyLogRemoteSync.clearQueueForUser(userId),
        WeightLogRemoteSync.clearQueueForUser(userId),
        SleepLogRemoteSync.clearQueueForUser(userId),
        StepLogRemoteSync.clearQueueForUser(userId),
      ]);
    } catch (e) {
      logger.warn('clearEntries queue clear:', e);
    }
  }
}
