import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { supabase } from '../lib/supabase';
import type { DailyLog } from '../types';
import logger from '../utils/logger';
import { getOldestRetainedDailyLogDate } from './dailyLogRetention';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { refreshPendingSyncCount } from './syncPending';

const QUEUE_KEY = 'weight_log_remote_sync_queue_v2';
const MAX_QUEUE = 200;
const TABLE = 'weight_logs' as const;

export type RemoteWeightDay = { weightKg: number; note?: string };

type WeightRemoteOp =
  | { kind: 'upsert'; userId: string; date: string; weightKg: number; note?: string; createdAt: string }
  | { kind: 'delete'; userId: string; date: string; createdAt: string };

async function readQueue(): Promise<WeightRemoteOp[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WeightRemoteOp[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(ops: WeightRemoteOp[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(ops.slice(-MAX_QUEUE)));
}

async function enqueue(op: WeightRemoteOp): Promise<void> {
  const q = await readQueue();
  q.push(op);
  await writeQueue(q);
  void refreshPendingSyncCount();
}

async function sessionUserIdMatches(userId: string): Promise<boolean> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return !!session?.user?.id && session.user.id === userId;
}

/**
 * Deterministic UUID-shaped id per (userId, date) so upserts are idempotent without a local mapping.
 */
export async function stableWeightLogId(userId: string, date: string): Promise<string> {
  const hex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `caloriesdekho:weight_log:${userId}:${date}`,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const h = hex.slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

type WeightLogRow = {
  id: string;
  user_id: string;
  date: string;
  weight_kg: number;
  note?: string | null;
};

function num(v: number | string): number {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function noteForRow(note?: string): string | null {
  const t = note?.trim();
  return t && t.length > 0 ? t : null;
}

async function pushUpsert(
  userId: string,
  date: string,
  weightKg: number,
  note?: string
): Promise<boolean> {
  if (!(await sessionUserIdMatches(userId))) {
    return false;
  }
  const id = await stableWeightLogId(userId, date);
  const row: WeightLogRow = {
    id,
    user_id: userId,
    date,
    weight_kg: weightKg,
    note: noteForRow(note),
  };
  const { error } = await supabase.from(TABLE).upsert(row, { onConflict: 'id' });
  if (error) {
    logger.warn('weightLogRemoteSync: upsert failed', error.message);
    return false;
  }
  return true;
}

async function pushDelete(userId: string, date: string): Promise<boolean> {
  if (!(await sessionUserIdMatches(userId))) {
    return false;
  }
  const { error } = await supabase.from(TABLE).delete().eq('user_id', userId).eq('date', date);
  if (error) {
    logger.warn('weightLogRemoteSync: delete failed', error.message);
    return false;
  }
  return true;
}

/**
 * Device-local daily logs remain authoritative for same-device edits. On sign-in/new device,
 * retained Supabase weight rows are fetched and merged into local daily logs.
 */
export class WeightLogRemoteSync {
  static sessionMatchesUser(userId: string): Promise<boolean> {
    return sessionUserIdMatches(userId);
  }

  /** Upload all days in the retention window that have a weight set (for backfill after sign-in). */
  static async pushAllWeightsBatch(userId: string, logs: DailyLog[]): Promise<void> {
    if (!(await sessionUserIdMatches(userId))) {
      return;
    }
    const withWeight = logs.filter(
      (l) => typeof l.weight === 'number' && Number.isFinite(l.weight) && l.weight > 0
    );
    if (withWeight.length === 0) return;

    const rows: WeightLogRow[] = await Promise.all(
      withWeight.map(async (log) => ({
        id: await stableWeightLogId(userId, log.date),
        user_id: userId,
        date: log.date,
        weight_kg: log.weight as number,
        note: noteForRow(log.weightNote),
      }))
    );

    const chunk = 60;
    for (let i = 0; i < rows.length; i += chunk) {
      const slice = rows.slice(i, i + chunk);
      const { error } = await supabase.from(TABLE).upsert(slice, { onConflict: 'id' });
      if (error) {
        logger.warn('weightLogRemoteSync: batch upsert failed', error.message);
      }
    }
  }

  /** Weight rows in the retention window from Supabase (RLS: current user). */
  static async fetchRemoteWeights(userId: string): Promise<Map<string, RemoteWeightDay>> {
    const out = new Map<string, RemoteWeightDay>();
    if (!(await sessionUserIdMatches(userId))) {
      return out;
    }
    const { oldest, today } = getWeightSyncDateRange();
    const { data, error } = await supabase
      .from(TABLE)
      .select('date, weight_kg, note')
      .eq('user_id', userId)
      .gte('date', oldest)
      .lte('date', today)
      .order('date', { ascending: true });

    if (error) {
      logger.warn('weightLogRemoteSync: fetch failed', error.message);
      return out;
    }

    for (const row of data ?? []) {
      const date = (row as { date?: string }).date;
      const weight = num((row as { weight_kg?: number | string }).weight_kg ?? 0);
      if (!date || weight <= 0) continue;
      const rawNote = (row as { note?: string | null }).note;
      const nt = rawNote != null ? String(rawNote).trim() : '';
      out.set(date, nt.length > 0 ? { weightKg: weight, note: nt } : { weightKg: weight });
    }
    return out;
  }

  /** Weight rows for an arbitrary calendar range (e.g. monthly stats). */
  static async fetchRemoteWeightsInRange(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<Map<string, RemoteWeightDay>> {
    const out = new Map<string, RemoteWeightDay>();
    if (!(await sessionUserIdMatches(userId))) {
      return out;
    }
    const { data, error } = await supabase
      .from(TABLE)
      .select('date, weight_kg, note')
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true });

    if (error) {
      logger.warn('weightLogRemoteSync: range fetch failed', error.message);
      return out;
    }

    for (const row of data ?? []) {
      const date = (row as { date?: string }).date;
      const weight = num((row as { weight_kg?: number | string }).weight_kg ?? 0);
      if (!date || weight <= 0) continue;
      const rawNote = (row as { note?: string | null }).note;
      const nt = rawNote != null ? String(rawNote).trim() : '';
      out.set(date, nt.length > 0 ? { weightKg: weight, note: nt } : { weightKg: weight });
    }
    return out;
  }

  static async scheduleUpsert(
    userId: string | null,
    date: string,
    weightKg: number,
    note?: string
  ): Promise<void> {
    if (!userId) return;
    const ok = await pushUpsert(userId, date, weightKg, note);
    if (!ok) {
      await enqueue({
        kind: 'upsert',
        userId,
        date,
        weightKg,
        note,
        createdAt: new Date().toISOString(),
      });
    }
  }

  static async scheduleDelete(userId: string | null, date: string): Promise<void> {
    if (!userId) return;
    const ok = await pushDelete(userId, date);
    if (!ok) {
      await enqueue({
        kind: 'delete',
        userId,
        date,
        createdAt: new Date().toISOString(),
      });
    }
  }

  static async flushQueue(): Promise<void> {
    let q = await readQueue();
    if (!q.length) return;
    const remaining: WeightRemoteOp[] = [];
    for (const op of q) {
      let ok = false;
      if (op.kind === 'upsert') {
        ok = await pushUpsert(op.userId, op.date, op.weightKg, op.note);
      } else {
        ok = await pushDelete(op.userId, op.date);
      }
      if (!ok) {
        remaining.push(op);
      }
    }
    await writeQueue(remaining);
  }

  /**
   * Remove queued ops for a user (e.g. account deletion cleanup).
   */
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

/** Oldest date we sync weight for — same window as daily logs. */
export function getWeightSyncDateRange(): { oldest: string; today: string } {
  return {
    oldest: getOldestRetainedDailyLogDate(),
    today: toLocalCalendarDate(new Date()),
  };
}
