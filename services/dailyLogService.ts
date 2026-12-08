import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VALIDATION } from '../constants/validation';
import { Food, FoodEntry, DailyLog, ManualNutrition } from '../types';
import logger from '../utils/logger';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { OfflineActionQueueService } from './offlineActionQueueService';
import { DailyLogRemoteSync } from './dailyLogRemoteSync';
import { WeightLogRemoteSync, type RemoteWeightDay } from './weightLogRemoteSync';
import { SleepLogRemoteSync, type RemoteSleepDay } from './sleepLogRemoteSync';
import { StepLogRemoteSync, type RemoteStepDay } from './stepLogRemoteSync';
import { DAILY_LOG_RETENTION_DAYS, getOldestRetainedDailyLogDate } from './dailyLogRetention';
import { sortFoodEntriesForDay } from '../utils/foodEntrySort';
export {
  DAILY_LOG_RETENTION_DAYS,
  DAILY_LOG_RETENTION_BACK_DAYS,
  getOldestRetainedDailyLogDate,
} from './dailyLogRetention';

/** Legacy single-key storage (pre–per-user); migrated once when a signed-in user loads. */
const LEGACY_STORAGE_KEY = 'dailyLogs';

let activeUserId: string | null = null;

/**
 * In-memory mirror of the persisted logs JSON, scoped to a storage key, so
 * repeat reads skip the AsyncStorage/localStorage round-trip. Every write goes
 * through saveLogsToStorage (which refreshes this), and a change of active user
 * flips the storage key so a stale cache can never be served across accounts.
 * We cache the raw string (not parsed objects) so each getLogsFromStorage still
 * hands out freshly-parsed objects — preserving the in-place mutation the
 * writers do on their own copy.
 */
let logsJsonCache: { key: string; json: string } | null = null;

/**
 * Device-local daily logs are merged with Supabase on sign-in and periodically; food rows in
 * `daily_logs` sync both ways. Weight values on each day are authoritative locally and are pushed
 * to `weight_logs` / `sleep_logs` / `step_logs` (same retention window); they are not overwritten from remote.
 * Scope storage by auth user id so accounts on the same device do not share logs.
 */
export function setDailyLogUserContext(userId: string | null): void {
  if (userId !== activeUserId) logsJsonCache = null;
  activeUserId = userId;
}

export function getDailyLogActiveUserId(): string | null {
  return activeUserId;
}

export function getDailyLogsStorageKey(userId: string | null = activeUserId): string {
  if (userId) return `${LEGACY_STORAGE_KEY}_${userId}`;
  return `${LEGACY_STORAGE_KEY}_guest`;
}

function resolveStorageKey(): string {
  return getDailyLogsStorageKey(activeUserId);
}

async function migrateLegacyLogsIfNeeded(targetKey: string): Promise<void> {
  if (!activeUserId) return;
  try {
    let targetJson: string | null = null;
    let legacyJson: string | null = null;
    if (Platform.OS === 'web') {
      targetJson = localStorage.getItem(targetKey);
      legacyJson = localStorage.getItem(LEGACY_STORAGE_KEY);
    } else {
      targetJson = await AsyncStorage.getItem(targetKey);
      legacyJson = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
    }
    if (targetJson) return;
    if (!legacyJson) return;
    if (Platform.OS === 'web') {
      localStorage.setItem(targetKey, legacyJson);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(targetKey, legacyJson);
      await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    // Storage was written outside saveLogsToStorage — drop any stale cache.
    logsJsonCache = null;
  } catch (e) {
    logger.error('Daily log legacy migration failed:', e);
  }
}

function isWithinRetentionWindow(date: string): boolean {
  const oldest = getOldestRetainedDailyLogDate();
  const today = toLocalCalendarDate(new Date());
  return date >= oldest && date <= today;
}

function cleanupOldLogs(logs: DailyLog[]): DailyLog[] {
  const oldest = getOldestRetainedDailyLogDate();
  return logs.filter((log) => log.date >= oldest);
}

/**
 * Get logs from storage
 */
async function getLogsFromStorage(): Promise<DailyLog[]> {
  try {
    const key = resolveStorageKey();
    await migrateLegacyLogsIfNeeded(key);

    let logsJson: string | null = null;

    if (logsJsonCache && logsJsonCache.key === key) {
      logsJson = logsJsonCache.json;
    } else {
      if (Platform.OS === 'web') {
        logsJson = localStorage.getItem(key);
      } else {
        logsJson = await AsyncStorage.getItem(key);
      }
      logsJsonCache = { key, json: logsJson ?? '' };
    }

    if (!logsJson) return [];
    
    const logs: DailyLog[] = JSON.parse(logsJson);
    const cleaned = cleanupOldLogs(logs);
    if (cleaned.length !== logs.length) {
      try {
        await saveLogsToStorage(cleaned);
      } catch (e) {
        logger.error('Daily log retention: failed to persist pruned logs', e);
      }
    }
    return cleaned;
  } catch (error) {
    logger.error('Error getting logs from storage:', error);
    return [];
  }
}

/**
 * Save logs to storage
 */
async function saveLogsToStorage(logs: DailyLog[]): Promise<void> {
  try {
    const key = resolveStorageKey();
    // Clean up old logs before saving
    const cleanedLogs = cleanupOldLogs(logs);
    const logsJson = JSON.stringify(cleanedLogs);

    if (Platform.OS === 'web') {
      localStorage.setItem(key, logsJson);
    } else {
      await AsyncStorage.setItem(key, logsJson);
    }
    // Keep the in-memory mirror in lock-step with what we just persisted.
    logsJsonCache = { key, json: logsJson };
  } catch (error) {
    logger.error('Error saving logs to storage:', error);
    throw error;
  }
}

function mergeWeightNoteField(
  lLog: DailyLog | undefined,
  remoteNote: string | undefined
): string | undefined {
  const local = lLog?.weightNote;
  if (local !== undefined) {
    const t = local.trim();
    return t.length > 0 ? t : undefined;
  }
  const rt = remoteNote?.trim();
  return rt && rt.length > 0 ? rt : undefined;
}

function mergeSleepNoteField(
  lLog: DailyLog | undefined,
  remoteNote: string | undefined
): string | undefined {
  const local = lLog?.sleepNote;
  if (local !== undefined) {
    const t = local.trim();
    return t.length > 0 ? t : undefined;
  }
  const rt = remoteNote?.trim();
  return rt && rt.length > 0 ? rt : undefined;
}

/**
 * Merge remote food rows with local logs. Remote rows load first; local overwrites same entry id
 * so offline edits win. Local-only rows are kept and uploaded in the batch upsert after merge.
 */
function mergeLocalAndRemoteDailyLogs(
  local: DailyLog[],
  remote: DailyLog[],
  remoteWeights = new Map<string, RemoteWeightDay>(),
  remoteSleep = new Map<string, RemoteSleepDay>(),
  remoteSteps = new Map<string, RemoteStepDay>()
): DailyLog[] {
  const remoteByDate = new Map<string, DailyLog>();
  for (const r of remote) {
    remoteByDate.set(r.date, r);
  }

  const dates = new Set<string>();
  for (const l of local) dates.add(l.date);
  for (const r of remote) dates.add(r.date);
  for (const date of remoteWeights.keys()) dates.add(date);
  for (const date of remoteSleep.keys()) dates.add(date);
  for (const date of remoteSteps.keys()) dates.add(date);

  const sortedDates = Array.from(dates).sort((a, b) => a.localeCompare(b));
  const result: DailyLog[] = [];

  for (const date of sortedDates) {
    if (!isWithinRetentionWindow(date)) continue;

    const rLog = remoteByDate.get(date);
    const lLog = local.find((l) => l.date === date);
    const remoteWeightDay = remoteWeights.get(date);
    const remoteWeight =
      typeof remoteWeightDay?.weightKg === 'number' ? remoteWeightDay.weightKg : undefined;
    const remoteSleepDay = remoteSleep.get(date);
    const remoteSleepHours =
      typeof remoteSleepDay?.hours === 'number' ? remoteSleepDay.hours : undefined;
    const remoteStepDay = remoteSteps.get(date);
    const remoteStepCount =
      typeof remoteStepDay?.stepCount === 'number' ? remoteStepDay.stepCount : undefined;
    const entriesMap = new Map<string, FoodEntry>();

    for (const e of rLog?.entries ?? []) {
      entriesMap.set(e.id, e);
    }

    for (const e of lLog?.entries ?? []) {
      entriesMap.set(e.id, e);
    }

    const entries = sortFoodEntriesForDay(Array.from(entriesMap.values()));

    const hasDayPayload =
      entries.length > 0 ||
      (lLog?.manualNutrition != null &&
        (lLog.manualNutrition.calories > 0 ||
          lLog.manualNutrition.protein > 0 ||
          lLog.manualNutrition.carbs > 0 ||
          lLog.manualNutrition.fat > 0)) ||
      typeof lLog?.weight === 'number' ||
      typeof remoteWeight === 'number' ||
      typeof lLog?.sleepHours === 'number' ||
      typeof remoteSleepHours === 'number' ||
      typeof lLog?.steps === 'number' ||
      typeof remoteStepCount === 'number' ||
      (lLog?.waterIntake != null && lLog.waterIntake > 0) ||
      (lLog?.notes != null && lLog.notes.length > 0) ||
      (lLog?.weightNote != null && lLog.weightNote.trim().length > 0) ||
      (remoteWeightDay?.note != null && remoteWeightDay.note.trim().length > 0) ||
      (lLog?.sleepNote != null && lLog.sleepNote.trim().length > 0) ||
      (remoteSleepDay?.note != null && remoteSleepDay.note.trim().length > 0) ||
      typeof lLog?.exerciseMinutes === 'number' ||
      (lLog?.exerciseTitle != null && lLog.exerciseTitle.trim().length > 0) ||
      (lLog?.exerciseNote != null && lLog.exerciseNote.trim().length > 0) ||
      (lLog?.exercise != null && lLog.exercise.length > 0);

    if (!hasDayPayload) continue;

    result.push({
      date,
      entries,
      manualNutrition: lLog?.manualNutrition,
      weight: typeof lLog?.weight === 'number' ? lLog.weight : remoteWeight,
      weightNote: mergeWeightNoteField(lLog, remoteWeightDay?.note),
      weightFactors: lLog?.weightFactors,
      sleepHours: typeof lLog?.sleepHours === 'number' ? lLog.sleepHours : remoteSleepHours,
      sleepNote: mergeSleepNoteField(lLog, remoteSleepDay?.note),
      sleepFactors: lLog?.sleepFactors,
      sleepRating: lLog?.sleepRating,
      steps: typeof lLog?.steps === 'number' ? lLog.steps : remoteStepCount,
      stepFactors: lLog?.stepFactors,
      exerciseMinutes: lLog?.exerciseMinutes,
      exerciseTitle: lLog?.exerciseTitle,
      exerciseNote: lLog?.exerciseNote,
      exerciseFactors: lLog?.exerciseFactors,
      exerciseRating: lLog?.exerciseRating,
      exerciseMuscles: lLog?.exerciseMuscles,
      waterIntake: lLog?.waterIntake,
      notes: lLog?.notes,
      exercise: lLog?.exercise,
    });
  }

  return cleanupOldLogs(result);
}

export class DailyLogService {
  private static async addFoodEntryInternal(foodEntry: FoodEntry, shouldFlush = true): Promise<void> {
    if (shouldFlush) {
      await this.flushQueuedActions();
    }
    const targetDate = foodEntry.date || toLocalCalendarDate();

    if (!isWithinRetentionWindow(targetDate)) {
      throw new Error(`Cannot add entries outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const existingLogIndex = logs.findIndex(log => log.date === targetDate);

    let toUpsert: FoodEntry;
    if (existingLogIndex >= 0) {
      const prev = logs[existingLogIndex].entries;
      const maxOrder = prev
        .filter((e) => e.meal === foodEntry.meal)
        .reduce((m, e) => Math.max(m, e.logOrder ?? -1), -1);
      toUpsert = {
        ...foodEntry,
        logOrder: foodEntry.logOrder ?? maxOrder + 1,
      };
      logs[existingLogIndex] = {
        ...logs[existingLogIndex],
        entries: [...prev, toUpsert],
      };
    } else {
      toUpsert = {
        ...foodEntry,
        logOrder: foodEntry.logOrder ?? 0,
      };
      logs.push({ date: targetDate, entries: [toUpsert] });
    }
    logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    await saveLogsToStorage(logs);
    void DailyLogRemoteSync.scheduleUpsert(activeUserId, toUpsert);
  }

  private static async updateFoodEntryInternal(entryId: string, updatedEntry: FoodEntry, date?: string, shouldFlush = true): Promise<void> {
    if (shouldFlush) {
      await this.flushQueuedActions();
    }
    const targetDate = date || toLocalCalendarDate();
    if (!isWithinRetentionWindow(targetDate)) {
      throw new Error(`Cannot edit logs outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex(log => log.date === targetDate);
    if (logIndex === -1) throw new Error('Log not found for date');
    logs[logIndex] = {
      ...logs[logIndex],
      entries: logs[logIndex].entries.map((entry: FoodEntry) => (entry.id === entryId ? updatedEntry : entry)),
    };
    await saveLogsToStorage(logs);
    void DailyLogRemoteSync.scheduleUpsert(activeUserId, updatedEntry);
  }

  private static async deleteFoodEntryInternal(entryId: string, date?: string, shouldFlush = true): Promise<void> {
    if (shouldFlush) {
      await this.flushQueuedActions();
    }
    const targetDate = date || toLocalCalendarDate();
    if (!isWithinRetentionWindow(targetDate)) {
      throw new Error(`Cannot delete entries from logs outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex(log => log.date === targetDate);
    if (logIndex === -1) throw new Error('Log not found for date');
    logs[logIndex] = {
      ...logs[logIndex],
      entries: logs[logIndex].entries.filter((entry: FoodEntry) => entry.id !== entryId),
    };
    await saveLogsToStorage(logs);
    void DailyLogRemoteSync.scheduleDelete(activeUserId, entryId);
  }

  private static reindexMealLogOrders(entries: FoodEntry[]): FoodEntry[] {
    const MEALS: ('breakfast' | 'lunch' | 'snack' | 'dinner')[] = ['breakfast', 'lunch', 'snack', 'dinner'];
    const main: FoodEntry[] = [];
    for (const m of MEALS) {
      entries
        .filter((e) => e.meal === m)
        .forEach((e, i) => main.push({ ...e, meal: m, logOrder: i }));
    }
    const favs = entries
      .filter((e) => e.meal === 'favorite')
      .map((e, i) => ({ ...e, logOrder: i }));
    return sortFoodEntriesForDay([...main, ...favs]);
  }

  private static async setFoodEntriesForDateInternal(
    date: string,
    nextEntries: FoodEntry[],
    shouldFlush = true
  ): Promise<void> {
    if (shouldFlush) {
      await this.flushQueuedActions();
    }
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot edit logs outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((log) => log.date === date);
    if (logIndex === -1) throw new Error('Log not found for date');
    const favorites = logs[logIndex].entries.filter((e) => e.meal === 'favorite');
    const merged = DailyLogService.reindexMealLogOrders([...nextEntries, ...favorites]);
    logs[logIndex] = { ...logs[logIndex], entries: merged };
    await saveLogsToStorage(logs);
    if (activeUserId) {
      void DailyLogRemoteSync.pushAllFoodEntriesBatch(activeUserId, [logs[logIndex]]);
    }
  }

  /**
   * Add a food entry to the log for its date.
   * If `foodEntry.date` is missing, falls back to today.
   */
  static async addFoodEntry(foodEntry: FoodEntry): Promise<void> {
    try {
      await this.addFoodEntryInternal(foodEntry, true);
    } catch (error) {
      logger.error('Error adding food entry:', error);
      await OfflineActionQueueService.enqueue('addFoodEntry', { foodEntry });
      throw error;
    }
  }

  /**
   * Get today's log
   */
  static async getTodayLog(): Promise<DailyLog | null> {
    try {
      const today = toLocalCalendarDate();
      return await this.getLogForDate(today);
    } catch (error) {
      logger.error('Error getting today log:', error);
      return null;
    }
  }

  /**
   * Get log for a specific date (only if within retention window)
   */
  static async getLogForDate(date: string): Promise<DailyLog | null> {
    try {
      if (!isWithinRetentionWindow(date)) {
        return null;
      }
      
      const logs = await getLogsFromStorage();
      const log = logs.find(l => l.date === date);
      
      return log || null;
    } catch (error) {
      logger.error('Error getting log for date:', error);
      return null;
    }
  }

  /**
   * Weight entries from retained daily logs, oldest → newest (for trend / reminder logic).
   */
  static async getWeightHistory(): Promise<{ date: string; weight: number }[]> {
    try {
      const logs = await getLogsFromStorage();
      return logs
        .filter((l) => isWithinRetentionWindow(l.date) && typeof l.weight === 'number' && Number.isFinite(l.weight))
        .map((l) => ({ date: l.date, weight: l.weight as number }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    } catch (error) {
      logger.error('Error getting weight history:', error);
      return [];
    }
  }

  /**
   * All daily logs kept on device (retention window), sorted by date.
   */
  static async getLast7DaysLogs(): Promise<DailyLog[]> {
    try {
      const logs = await getLogsFromStorage();
      return logs
        .filter((log) => isWithinRetentionWindow(log.date))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    } catch (error) {
      logger.error('Error getting retained daily logs:', error);
      return [];
    }
  }

  /** Local daily logs in a calendar range (no retention filter — for stats screens). */
  static async getDailyLogsInRange(startDate: string, endDate: string): Promise<DailyLog[]> {
    try {
      const logs = await getLogsFromStorage();
      return logs
        .filter((log) => log.date >= startDate && log.date <= endDate)
        .sort((a, b) => a.date.localeCompare(b.date));
    } catch (error) {
      logger.error('Error getting daily logs in range:', error);
      return [];
    }
  }

  /**
   * Update a food entry (only if date is within retention window)
   */
  static async updateFoodEntry(entryId: string, updatedEntry: FoodEntry, date?: string): Promise<void> {
    try {
      await this.updateFoodEntryInternal(entryId, updatedEntry, date, true);
    } catch (error) {
      logger.error('Error updating food entry:', error);
      await OfflineActionQueueService.enqueue('updateFoodEntry', { entryId, updatedEntry, date });
      throw error;
    }
  }

  /**
   * Delete a food entry (only if date is within retention window)
   */
  static async deleteFoodEntry(entryId: string, date?: string): Promise<void> {
    try {
      await this.deleteFoodEntryInternal(entryId, date, true);
    } catch (error) {
      logger.error('Error deleting food entry:', error);
      await OfflineActionQueueService.enqueue('deleteFoodEntry', { entryId, date });
      throw error;
    }
  }

  /**
   * Replace the day's main meal entries (breakfast–dinner) after drag-and-drop.
   * Preserves any `favorite` meal rows and reassigns `logOrder` per meal.
   */
  static async setFoodEntriesForDate(date: string, entries: FoodEntry[]): Promise<void> {
    try {
      await this.setFoodEntriesForDateInternal(date, entries, true);
    } catch (error) {
      logger.error('Error setting food entries for date:', error);
      throw error;
    }
  }

  /**
   * Set manual nutrition (macros eaten without a food entry) for a date.
   * Replaces the manual values for that day.
   */
  static async setManualNutrition(
    date: string,
    manualNutrition: ManualNutrition
  ): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot set manual nutrition for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex(l => l.date === date);
    if (logIndex >= 0) {
      logs[logIndex] = { ...logs[logIndex], manualNutrition };
    } else {
      logs.push({ date, entries: [], manualNutrition });
      logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }
    await saveLogsToStorage(logs);
  }

  static async flushQueuedActions(): Promise<void> {
    await OfflineActionQueueService.flush(async (action) => {
      if (action.type === 'addFoodEntry') {
        const foodEntry = action.payload.foodEntry as FoodEntry;
        if (!foodEntry) return;
        await this.addFoodEntryInternal(foodEntry, false);
        return;
      }
      if (action.type === 'updateFoodEntry') {
        await this.updateFoodEntryInternal(
          String(action.payload.entryId),
          action.payload.updatedEntry as FoodEntry,
          action.payload.date ? String(action.payload.date) : undefined,
          false
        );
        return;
      }
      if (action.type === 'deleteFoodEntry') {
        await this.deleteFoodEntryInternal(
          String(action.payload.entryId),
          action.payload.date ? String(action.payload.date) : undefined,
          false
        );
      }
    });
    await DailyLogRemoteSync.flushQueue();
    await WeightLogRemoteSync.flushQueue();
    await SleepLogRemoteSync.flushQueue();
    await StepLogRemoteSync.flushQueue();
  }

  /**
   * Add manual nutrition (macros eaten without a food entry) for a date.
   * Merges the given values into existing manualNutrition for that day.
   */
  static async addManualNutrition(
    date: string,
    delta: Partial<ManualNutrition>
  ): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot add manual nutrition for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex(l => l.date === date);
    const existing = logIndex >= 0 ? logs[logIndex].manualNutrition : undefined;
    const base: ManualNutrition = {
      calories: existing?.calories ?? 0,
      protein: existing?.protein ?? 0,
      carbs: existing?.carbs ?? 0,
      fat: existing?.fat ?? 0,
    };
    const merged: ManualNutrition = {
      calories: base.calories + (delta.calories ?? 0),
      protein: base.protein + (delta.protein ?? 0),
      carbs: base.carbs + (delta.carbs ?? 0),
      fat: base.fat + (delta.fat ?? 0),
    };
    if (logIndex >= 0) {
      logs[logIndex] = { ...logs[logIndex], manualNutrition: merged };
    } else {
      logs.push({ date, entries: [], manualNutrition: merged });
      logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }
    await saveLogsToStorage(logs);
  }

  static async setWeight(
    date: string,
    weight: number,
    weightNote?: string,
    weightFactors?: string[],
  ): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot set weight for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const maxLen = VALIDATION.weightNote.maxLength;
    const cleanFactors =
      weightFactors !== undefined
        ? Array.from(new Set(weightFactors.map((f) => f.trim()).filter(Boolean))).slice(0, 20)
        : undefined;
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);
    const existing = logIndex >= 0 ? logs[logIndex] : undefined;

    if (logIndex >= 0) {
      const next: DailyLog = { ...logs[logIndex], weight };
      if (weightNote !== undefined) {
        const clipped = weightNote.trim().slice(0, maxLen);
        next.weightNote = clipped.length > 0 ? clipped : '';
      }
      if (cleanFactors !== undefined) next.weightFactors = cleanFactors;
      logs[logIndex] = next;
    } else {
      const row: DailyLog = { date, entries: [], weight };
      if (weightNote !== undefined) {
        const clipped = weightNote.trim().slice(0, maxLen);
        row.weightNote = clipped.length > 0 ? clipped : '';
      }
      if (cleanFactors !== undefined) row.weightFactors = cleanFactors;
      logs.push(row);
      logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    await saveLogsToStorage(logs);

    let syncNote: string | undefined;
    if (weightNote !== undefined) {
      const clipped = weightNote.trim().slice(0, maxLen);
      syncNote = clipped.length > 0 ? clipped : undefined;
    } else {
      const ex = existing?.weightNote?.trim();
      syncNote = ex && ex.length > 0 ? ex : undefined;
    }
    void WeightLogRemoteSync.scheduleUpsert(activeUserId, date, weight, syncNote);
  }

  static async clearWeight(date: string): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot clear weight for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);
    if (logIndex === -1) return;
    const { weight: _weight, weightNote: _weightNote, weightFactors: _weightFactors, ...rest } = logs[logIndex];
    logs[logIndex] = rest;
    await saveLogsToStorage(logs);
    void WeightLogRemoteSync.scheduleDelete(activeUserId, date);
  }

  static async setSleep(
    date: string,
    sleepHours: number,
    sleepNote?: string,
    sleepFactors?: string[],
    sleepRating?: number,
  ): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot set sleep for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const maxLen = VALIDATION.sleepNote.maxLength;
    const cleanFactors =
      sleepFactors !== undefined
        ? Array.from(new Set(sleepFactors.map((f) => f.trim()).filter(Boolean))).slice(0, 20)
        : undefined;
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);
    const existing = logIndex >= 0 ? logs[logIndex] : undefined;

    if (logIndex >= 0) {
      const next: DailyLog = { ...logs[logIndex], sleepHours };
      if (sleepNote !== undefined) {
        const clipped = sleepNote.trim().slice(0, maxLen);
        next.sleepNote = clipped.length > 0 ? clipped : '';
      }
      if (cleanFactors !== undefined) next.sleepFactors = cleanFactors;
      if (sleepRating !== undefined) next.sleepRating = sleepRating;
      logs[logIndex] = next;
    } else {
      const row: DailyLog = { date, entries: [], sleepHours };
      if (sleepNote !== undefined) {
        const clipped = sleepNote.trim().slice(0, maxLen);
        row.sleepNote = clipped.length > 0 ? clipped : '';
      }
      if (cleanFactors !== undefined) row.sleepFactors = cleanFactors;
      if (sleepRating !== undefined) row.sleepRating = sleepRating;
      logs.push(row);
      logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    await saveLogsToStorage(logs);

    let syncNote: string | undefined;
    if (sleepNote !== undefined) {
      const clipped = sleepNote.trim().slice(0, maxLen);
      syncNote = clipped.length > 0 ? clipped : undefined;
    } else {
      const ex = existing?.sleepNote?.trim();
      syncNote = ex && ex.length > 0 ? ex : undefined;
    }
    void SleepLogRemoteSync.scheduleUpsert(activeUserId, date, sleepHours, syncNote);
  }

  static async clearSleep(date: string): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot clear sleep for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);
    if (logIndex === -1) return;
    const { sleepHours: _sleepHours, sleepNote: _sleepNote, ...rest } = logs[logIndex];
    logs[logIndex] = rest;
    await saveLogsToStorage(logs);
    void SleepLogRemoteSync.scheduleDelete(activeUserId, date);
  }

  static async setSteps(date: string, steps: number, stepFactors?: string[]): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot set steps for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const count = Math.round(steps);
    const cleanFactors =
      stepFactors !== undefined
        ? Array.from(new Set(stepFactors.map((f) => f.trim()).filter(Boolean))).slice(0, 20)
        : undefined;
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);

    if (logIndex >= 0) {
      const next: DailyLog = { ...logs[logIndex], steps: count };
      if (cleanFactors !== undefined) next.stepFactors = cleanFactors;
      logs[logIndex] = next;
    } else {
      const row: DailyLog = { date, entries: [], steps: count };
      if (cleanFactors !== undefined) row.stepFactors = cleanFactors;
      logs.push(row);
      logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    await saveLogsToStorage(logs);
    void StepLogRemoteSync.scheduleUpsert(activeUserId, date, count);
  }

  static async clearSteps(date: string): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot clear steps for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);
    if (logIndex === -1) return;
    const { steps: _steps, ...rest } = logs[logIndex];
    logs[logIndex] = rest;
    await saveLogsToStorage(logs);
    void StepLogRemoteSync.scheduleDelete(activeUserId, date);
  }

  /**
   * Record exercise (minutes + optional note) for a day. Stored locally only.
   */
  static async setExercise(
    date: string,
    minutes: number,
    exerciseTitle?: string,
    exerciseNote?: string,
    exerciseFactors?: string[],
    exerciseRating?: number,
    exerciseMuscles?: string[],
    details?: { subtype?: string; intensity?: string; distanceKm?: number },
  ): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot set exercise for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const titleMax = VALIDATION.exerciseTitle.maxLength;
    const noteMax = VALIDATION.exerciseNote.maxLength;
    const cleanFactors =
      exerciseFactors !== undefined
        ? Array.from(new Set(exerciseFactors.map((f) => f.trim()).filter(Boolean))).slice(0, 20)
        : undefined;
    const cleanMuscles =
      exerciseMuscles !== undefined
        ? Array.from(new Set(exerciseMuscles.map((m) => m.trim()).filter(Boolean))).slice(0, 20)
        : undefined;
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);

    const applyText = (target: DailyLog) => {
      if (exerciseTitle !== undefined) {
        const clipped = exerciseTitle.trim().slice(0, titleMax);
        target.exerciseTitle = clipped.length > 0 ? clipped : '';
      }
      if (exerciseNote !== undefined) {
        const clipped = exerciseNote.trim().slice(0, noteMax);
        target.exerciseNote = clipped.length > 0 ? clipped : '';
      }
      if (cleanFactors !== undefined) target.exerciseFactors = cleanFactors;
      if (exerciseRating !== undefined) target.exerciseRating = exerciseRating;
      if (cleanMuscles !== undefined) target.exerciseMuscles = cleanMuscles;
      if (details !== undefined) {
        const sub = details.subtype?.trim();
        target.exerciseSubtype = sub && sub.length > 0 ? sub.slice(0, 40) : undefined;
        target.exerciseIntensity = details.intensity && details.intensity.length > 0 ? details.intensity : undefined;
        target.exerciseDistanceKm =
          typeof details.distanceKm === 'number' && details.distanceKm > 0
            ? Math.round(details.distanceKm * 100) / 100
            : undefined;
      }
    };

    if (logIndex >= 0) {
      const next: DailyLog = { ...logs[logIndex], exerciseMinutes: minutes };
      applyText(next);
      logs[logIndex] = next;
    } else {
      const row: DailyLog = { date, entries: [], exerciseMinutes: minutes };
      applyText(row);
      logs.push(row);
      logs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    await saveLogsToStorage(logs);
  }

  static async clearExercise(date: string): Promise<void> {
    if (!isWithinRetentionWindow(date)) {
      throw new Error(`Cannot clear exercise for dates outside the last ${DAILY_LOG_RETENTION_DAYS} days`);
    }
    const logs = await getLogsFromStorage();
    const logIndex = logs.findIndex((l) => l.date === date);
    if (logIndex === -1) return;
    const {
      exerciseMinutes: _m, exerciseTitle: _t, exerciseNote: _n, exerciseFactors: _f,
      exerciseRating: _r, exerciseMuscles: _mu, exerciseSubtype: _st, exerciseIntensity: _in,
      exerciseDistanceKm: _d, ...rest
    } = logs[logIndex];
    logs[logIndex] = rest;
    await saveLogsToStorage(logs);
  }

  /**
   * Unique foods from daily log entries, most recently logged first (not “recently viewed”).
   */
  static async getRecentlyLoggedFoods(limit = 20): Promise<Food[]> {
    const logs = await getLogsFromStorage();
    const seen = new Set<string>();
    const result: Food[] = [];

    const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date));

    for (const log of sortedLogs) {
      const entries = [...log.entries].sort((a, b) => {
        const ao = a.logOrder ?? 0;
        const bo = b.logOrder ?? 0;
        if (ao !== bo) return bo - ao;
        return 0;
      });

      for (const entry of entries) {
        const food = entry.food;
        if (!food?.name) continue;
        const key = food.id || food.name;
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(food);
        if (result.length >= limit) return result;
      }
    }

    return result;
  }

  /**
   * Clean up old logs (automatically called, but can be called manually)
   */
  static async cleanupOldLogs(): Promise<void> {
    try {
      const logs = await getLogsFromStorage();
      await saveLogsToStorage(logs); // This will automatically clean up
    } catch (error) {
      logger.error('Error cleaning up old logs:', error);
    }
  }

  /**
   * Pull `daily_logs` from Supabase, merge with local (see mergeLocalAndRemoteDailyLogs), save,
   * then batch-upsert so existing device-only rows are uploaded too.
   */
  static async syncFromRemote(): Promise<void> {
    const userId = activeUserId;
    if (!userId) return;

    try {
      await this.flushQueuedActions();
      const sessionOk = await DailyLogRemoteSync.sessionMatchesUser(userId);
      if (!sessionOk) return;

      const [remoteLogs, remoteWeights, remoteSleep, remoteSteps] = await Promise.all([
        DailyLogRemoteSync.fetchRemoteDailyLogs(userId),
        WeightLogRemoteSync.fetchRemoteWeights(userId),
        SleepLogRemoteSync.fetchRemoteSleep(userId),
        StepLogRemoteSync.fetchRemoteSteps(userId),
      ]);
      const localLogs = await getLogsFromStorage();
      const merged = mergeLocalAndRemoteDailyLogs(
        localLogs,
        remoteLogs,
        remoteWeights,
        remoteSleep,
        remoteSteps
      );
      await saveLogsToStorage(merged);
      await DailyLogRemoteSync.pushAllFoodEntriesBatch(userId, merged);
      await WeightLogRemoteSync.pushAllWeightsBatch(userId, merged);
      await SleepLogRemoteSync.pushAllSleepBatch(userId, merged);
      await StepLogRemoteSync.pushAllStepsBatch(userId, merged);
      await DailyLogRemoteSync.flushQueue();
      await WeightLogRemoteSync.flushQueue();
      await SleepLogRemoteSync.flushQueue();
      await StepLogRemoteSync.flushQueue();
    } catch (error) {
      logger.error('DailyLogService.syncFromRemote failed:', error);
    }
  }
}
