import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import type { DailyLog, Food, FoodEntry } from '../types';
import logger from '../utils/logger';
import { isFoodEntryRemoteId } from '../utils/foodEntryId';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { getOldestRetainedDailyLogDate } from './dailyLogRetention';
import { NutritionService } from './nutritionService';
import { sortFoodEntriesForDay } from '../utils/foodEntrySort';
import { refreshPendingSyncCount } from './syncPending';
import { isOnline } from './connectivityService';

const QUEUE_KEY = 'daily_log_remote_sync_queue_v1';
const MAX_QUEUE = 300;

type RemoteOp =
  | { kind: 'upsert'; userId: string; entry: FoodEntry; createdAt: string }
  | { kind: 'delete'; userId: string; entryId: string; createdAt: string };

function isManualEntry(entry: FoodEntry): boolean {
  return (
    entry.food.category === 'Manual' ||
    (Array.isArray(entry.food.tags) && entry.food.tags.includes('manual'))
  );
}

function mealForRemote(meal: FoodEntry['meal']): 'breakfast' | 'lunch' | 'snack' | 'dinner' {
  if (meal === 'favorite') return 'snack';
  return meal;
}

async function readQueue(): Promise<RemoteOp[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RemoteOp[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(ops: RemoteOp[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(ops.slice(-MAX_QUEUE)));
}

async function enqueue(op: RemoteOp): Promise<void> {
  const q = await readQueue();
  q.push(op);
  await writeQueue(q);
  void refreshPendingSyncCount();
}

async function sessionUserIdMatches(userId: string): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  return !!session?.user?.id && session.user.id === userId;
}

type DailyLogDbRow = {
  id: string;
  user_id: string;
  date: string;
  meal: string;
  food_id: string | null;
  food_name: string;
  food_data: unknown;
  amount_grams: number | string;
  calories: number | string;
  protein: number | string;
  carbs: number | string;
  fat: number | string;
  is_manual: boolean;
  log_order?: number | string;
};

function num(v: number | string): number {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function mealFromRemote(meal: string): FoodEntry['meal'] {
  if (meal === 'breakfast' || meal === 'lunch' || meal === 'dinner' || meal === 'snack') {
    return meal;
  }
  return 'snack';
}

function foodFromRow(row: DailyLogDbRow): Food {
  const raw = row.food_data;
  if (raw && typeof raw === 'object' && raw !== null && 'name' in raw && 'nutrition' in raw) {
    return raw as Food;
  }
  return {
    id: row.food_id || row.id,
    name: row.food_name,
    description: '',
    category: row.is_manual ? 'Manual' : '',
    tags: row.is_manual ? ['manual'] : [],
    aliases: [],
    nutrition: {
      calories: num(row.calories),
      protein: num(row.protein),
      carbs: num(row.carbs),
      fat: num(row.fat),
    },
    servings: [{ name: 'Entry', grams: 100, description: '' }],
  };
}

function rowToFoodEntry(row: DailyLogDbRow): FoodEntry {
  const food = foodFromRow(row);
  const data = (row.food_data && typeof row.food_data === 'object' ? row.food_data : {}) as Record<string, unknown>;
  const servingCount = typeof data.__servingCount === 'number' ? data.__servingCount : undefined;
  const servingLabel = typeof data.__servingLabel === 'string' ? data.__servingLabel : undefined;
  return {
    id: row.id,
    foodId: row.food_id || row.id,
    food,
    amount: num(row.amount_grams),
    meal: mealFromRemote(row.meal),
    date: row.date,
    logOrder: num(row.log_order ?? 0),
    ...(servingCount && servingCount > 0 ? { servingCount, servingLabel } : {}),
  };
}

function groupRowsIntoDailyLogs(rows: DailyLogDbRow[]): DailyLog[] {
  const byDate = new Map<string, FoodEntry[]>();
  for (const row of rows) {
    const list = byDate.get(row.date) ?? [];
    list.push(rowToFoodEntry(row));
    byDate.set(row.date, list);
  }
  return Array.from(byDate.entries())
    .map(([date, entries]) => ({
      date,
      entries: sortFoodEntriesForDay(entries),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function rowFromEntry(userId: string, entry: FoodEntry) {
  const scaled = NutritionService.calculateNutritionForAmount(entry.food, entry.amount);
  return {
    id: entry.id,
    user_id: userId,
    date: entry.date,
    meal: mealForRemote(entry.meal),
    food_id: entry.foodId,
    food_name: entry.food.name,
    food_data: {
      ...(entry.food as unknown as Record<string, unknown>),
      ...(entry.servingCount && entry.servingCount > 0
        ? { __servingCount: entry.servingCount, __servingLabel: entry.servingLabel }
        : {}),
    },
    amount_grams: entry.amount,
    calories: scaled.calories,
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
    is_manual: isManualEntry(entry),
  };
}

function isTransientNetworkError(message: string): boolean {
  return /network request failed|failed to fetch|fetch failed|timeout/i.test(message);
}

async function pushUpsert(userId: string, entry: FoodEntry): Promise<boolean> {
  if (!isFoodEntryRemoteId(entry.id)) {
    logger.warn('dailyLogRemoteSync: skip upsert, entry id is not a UUID', entry.id);
    return true;
  }
  if (!isOnline()) {
    return false;
  }
  if (!(await sessionUserIdMatches(userId))) {
    return false;
  }
  const row = rowFromEntry(userId, entry);
  const { error } = await supabase.from('daily_logs').upsert(row, { onConflict: 'id' });
  if (error) {
    if (!isTransientNetworkError(error.message)) {
      logger.warn('dailyLogRemoteSync: upsert failed', error.message);
    }
    return false;
  }
  return true;
}

async function pushDelete(userId: string, entryId: string): Promise<boolean> {
  if (!isFoodEntryRemoteId(entryId)) {
    return true;
  }
  if (!isOnline()) {
    return false;
  }
  if (!(await sessionUserIdMatches(userId))) {
    return false;
  }
  const { error } = await supabase.from('daily_logs').delete().eq('id', entryId).eq('user_id', userId);
  if (error) {
    if (!isTransientNetworkError(error.message)) {
      logger.warn('dailyLogRemoteSync: delete failed', error.message);
    }
    return false;
  }
  return true;
}

/**
 * Device-local logs stay authoritative. After each successful local write we try Supabase;
 * on failure (offline / network) the op is queued and flushed when the app is active again.
 */
export class DailyLogRemoteSync {
  static sessionMatchesUser(userId: string): Promise<boolean> {
    return sessionUserIdMatches(userId);
  }

  /** Food rows in the retention window from Supabase (RLS: current user). */
  static async fetchRemoteDailyLogs(userId: string): Promise<DailyLog[]> {
    if (!(await sessionUserIdMatches(userId))) {
      return [];
    }
    const oldest = getOldestRetainedDailyLogDate();
    const today = toLocalCalendarDate(new Date());
    const { data, error } = await supabase
      .from('daily_logs')
      .select(
        'id,user_id,date,meal,food_id,food_name,food_data,amount_grams,calories,protein,carbs,fat,is_manual'
      )
      .eq('user_id', userId)
      .gte('date', oldest)
      .lte('date', today)
      .order('date', { ascending: true });

    if (error) {
      logger.warn('dailyLogRemoteSync: fetch failed', error.message);
      return [];
    }
    const rows = (data ?? []) as DailyLogDbRow[];
    return groupRowsIntoDailyLogs(rows);
  }

  /** Food rows for an arbitrary calendar range (e.g. monthly stats). */
  static async fetchDailyLogsInRange(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<DailyLog[]> {
    if (!(await sessionUserIdMatches(userId))) {
      return [];
    }
    const { data, error } = await supabase
      .from('daily_logs')
      .select(
        'id,user_id,date,meal,food_id,food_name,food_data,amount_grams,calories,protein,carbs,fat,is_manual'
      )
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true });

    if (error) {
      logger.warn('dailyLogRemoteSync: range fetch failed', error.message);
      return [];
    }
    const rows = (data ?? []) as DailyLogDbRow[];
    return groupRowsIntoDailyLogs(rows);
  }

  static async pushAllFoodEntriesBatch(userId: string, logs: DailyLog[]): Promise<void> {
    if (!(await sessionUserIdMatches(userId))) {
      return;
    }
    const rows: ReturnType<typeof rowFromEntry>[] = [];
    for (const log of logs) {
      for (const entry of log.entries) {
        if (!isFoodEntryRemoteId(entry.id)) continue;
        rows.push(rowFromEntry(userId, entry));
      }
    }
    const chunk = 80;
    for (let i = 0; i < rows.length; i += chunk) {
      const slice = rows.slice(i, i + chunk);
      const { error } = await supabase.from('daily_logs').upsert(slice, { onConflict: 'id' });
      if (error) {
        logger.warn('dailyLogRemoteSync: batch upsert failed', error.message);
      }
    }
  }

  static async scheduleUpsert(userId: string | null, entry: FoodEntry): Promise<void> {
    if (!userId) return;
    const ok = await pushUpsert(userId, entry);
    if (!ok) {
      await enqueue({
        kind: 'upsert',
        userId,
        entry,
        createdAt: new Date().toISOString(),
      });
    }
  }

  static async scheduleDelete(userId: string | null, entryId: string): Promise<void> {
    if (!userId) return;
    const ok = await pushDelete(userId, entryId);
    if (!ok) {
      await enqueue({
        kind: 'delete',
        userId,
        entryId,
        createdAt: new Date().toISOString(),
      });
    }
  }

  /** Process queued upserts/deletes (call on AppState active and after sign-in). */
  static async flushQueue(): Promise<void> {
    let q = await readQueue();
    if (!q.length) return;
    const remaining: RemoteOp[] = [];
    for (const op of q) {
      let ok = false;
      if (op.kind === 'upsert') {
        ok = await pushUpsert(op.userId, op.entry);
      } else {
        ok = await pushDelete(op.userId, op.entryId);
      }
      if (!ok) {
        remaining.push(op);
      }
    }
    await writeQueue(remaining);
  }

  static async clearQueueForUser(userId: string): Promise<void> {
    const q = await readQueue();
    const next = q.filter((op) => op.userId !== userId);
    await writeQueue(next);
  }

  static async getPendingCount(): Promise<number> {
    const q = await readQueue();
    return q.length;
  }
}
