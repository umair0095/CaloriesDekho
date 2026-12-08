import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { supabase } from '../lib/supabase';
import type { DailyLog } from '../types';
import logger from '../utils/logger';
import { getOldestRetainedDailyLogDate } from './dailyLogRetention';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { refreshPendingSyncCount } from './syncPending';

const QUEUE_KEY = 'sleep_log_remote_sync_queue_v1';
const MAX_QUEUE = 200;
const TABLE = 'sleep_logs' as const;

export type RemoteSleepDay = { hours: number; note?: string };

type SleepRemoteOp =
  | { kind: 'upsert'; userId: string; date: string; hours: number; note?: string; createdAt: string }
  | { kind: 'delete'; userId: string; date: string; createdAt: string };

async function readQueue(): Promise<SleepRemoteOp[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SleepRemoteOp[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(ops: SleepRemoteOp[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(ops.slice(-MAX_QUEUE)));
}

async function enqueue(op: SleepRemoteOp): Promise<void> {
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

export async function stableSleepLogId(userId: string, date: string): Promise<string> {
  const hex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `caloriesdekho:sleep_log:${userId}:${date}`,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const h = hex.slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

type SleepLogRow = {
  id: string;
  user_id: string;
  date: string;
  hours: number;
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
  hours: number,
  note?: string
): Promise<boolean> {
  if (!(await sessionUserIdMatches(userId))) {
    return false;
  }
  const id = await stableSleepLogId(userId, date);
  const row: SleepLogRow = {
    id,
    user_id: userId,
    date,
    hours,
    note: noteForRow(note),
  };
  const { error } = await supabase.from(TABLE).upsert(row, { onConflict: 'id' });
  if (error) {
    logger.warn('sleepLogRemoteSync: upsert failed', error.message);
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
    logger.warn('sleepLogRemoteSync: delete failed', error.message);
    return false;
  }
  return true;
}

export class SleepLogRemoteSync {
  static sessionMatchesUser(userId: string): Promise<boolean> {
    return sessionUserIdMatches(userId);
  }

  static async pushAllSleepBatch(userId: string, logs: DailyLog[]): Promise<void> {
    if (!(await sessionUserIdMatches(userId))) {
      return;
    }
    const withSleep = logs.filter(
      (l) => typeof l.sleepHours === 'number' && Number.isFinite(l.sleepHours) && l.sleepHours > 0
    );
    if (withSleep.length === 0) return;

    const rows: SleepLogRow[] = await Promise.all(
      withSleep.map(async (log) => ({
        id: await stableSleepLogId(userId, log.date),
        user_id: userId,
        date: log.date,
        hours: log.sleepHours as number,
        note: noteForRow(log.sleepNote),
      }))
    );

    const chunk = 60;
    for (let i = 0; i < rows.length; i += chunk) {
      const slice = rows.slice(i, i + chunk);
      const { error } = await supabase.from(TABLE).upsert(slice, { onConflict: 'id' });
      if (error) {
        logger.warn('sleepLogRemoteSync: batch upsert failed', error.message);
      }
    }
  }

  static async fetchRemoteSleep(userId: string): Promise<Map<string, RemoteSleepDay>> {
    const out = new Map<string, RemoteSleepDay>();
    if (!(await sessionUserIdMatches(userId))) {
      return out;
    }
    const { oldest, today } = getSleepSyncDateRange();
    const { data, error } = await supabase
      .from(TABLE)
      .select('date, hours, note')
      .eq('user_id', userId)
      .gte('date', oldest)
      .lte('date', today)
      .order('date', { ascending: true });

    if (error) {
      logger.warn('sleepLogRemoteSync: fetch failed', error.message);
      return out;
    }

    for (const row of data ?? []) {
      const date = (row as { date?: string }).date;
      const hours = num((row as { hours?: number | string }).hours ?? 0);
      if (!date || hours <= 0) continue;
      const rawNote = (row as { note?: string | null }).note;
      const nt = rawNote != null ? String(rawNote).trim() : '';
      out.set(date, nt.length > 0 ? { hours, note: nt } : { hours });
    }
    return out;
  }

  static async scheduleUpsert(
    userId: string | null,
    date: string,
    hours: number,
    note?: string
  ): Promise<void> {
    if (!userId) return;
    const ok = await pushUpsert(userId, date, hours, note);
    if (!ok) {
      await enqueue({
        kind: 'upsert',
        userId,
        date,
        hours,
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
    const remaining: SleepRemoteOp[] = [];
    for (const op of q) {
      let ok = false;
      if (op.kind === 'upsert') {
        ok = await pushUpsert(op.userId, op.date, op.hours, op.note);
      } else {
        ok = await pushDelete(op.userId, op.date);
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

export function getSleepSyncDateRange(): { oldest: string; today: string } {
  return {
    oldest: getOldestRetainedDailyLogDate(),
    today: toLocalCalendarDate(new Date()),
  };
}
