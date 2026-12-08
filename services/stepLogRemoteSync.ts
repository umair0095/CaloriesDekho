import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { supabase } from '../lib/supabase';
import type { DailyLog } from '../types';
import logger from '../utils/logger';
import { getOldestRetainedDailyLogDate } from './dailyLogRetention';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { refreshPendingSyncCount } from './syncPending';

const QUEUE_KEY = 'step_log_remote_sync_queue_v1';
const MAX_QUEUE = 200;
const TABLE = 'step_logs' as const;

export type RemoteStepDay = { stepCount: number };

type StepRemoteOp =
  | { kind: 'upsert'; userId: string; date: string; stepCount: number; createdAt: string }
  | { kind: 'delete'; userId: string; date: string; createdAt: string };

async function readQueue(): Promise<StepRemoteOp[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StepRemoteOp[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(ops: StepRemoteOp[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(ops.slice(-MAX_QUEUE)));
}

async function enqueue(op: StepRemoteOp): Promise<void> {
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

export async function stableStepLogId(userId: string, date: string): Promise<string> {
  const hex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `caloriesdekho:step_log:${userId}:${date}`,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const h = hex.slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

type StepLogRow = {
  id: string;
  user_id: string;
  date: string;
  step_count: number;
};

function int(v: number | string): number {
  const n = typeof v === 'number' ? v : parseInt(String(v), 10);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

async function pushUpsert(userId: string, date: string, stepCount: number): Promise<boolean> {
  if (!(await sessionUserIdMatches(userId))) {
    return false;
  }
  const id = await stableStepLogId(userId, date);
  const row: StepLogRow = {
    id,
    user_id: userId,
    date,
    step_count: stepCount,
  };
  const { error } = await supabase.from(TABLE).upsert(row, { onConflict: 'id' });
  if (error) {
    logger.warn('stepLogRemoteSync: upsert failed', error.message);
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
    logger.warn('stepLogRemoteSync: delete failed', error.message);
    return false;
  }
  return true;
}

export class StepLogRemoteSync {
  static sessionMatchesUser(userId: string): Promise<boolean> {
    return sessionUserIdMatches(userId);
  }

  static async pushAllStepsBatch(userId: string, logs: DailyLog[]): Promise<void> {
    if (!(await sessionUserIdMatches(userId))) {
      return;
    }
    const withSteps = logs.filter(
      (l) => typeof l.steps === 'number' && Number.isFinite(l.steps) && l.steps > 0
    );
    if (withSteps.length === 0) return;

    const rows: StepLogRow[] = await Promise.all(
      withSteps.map(async (log) => ({
        id: await stableStepLogId(userId, log.date),
        user_id: userId,
        date: log.date,
        step_count: log.steps as number,
      }))
    );

    const chunk = 60;
    for (let i = 0; i < rows.length; i += chunk) {
      const slice = rows.slice(i, i + chunk);
      const { error } = await supabase.from(TABLE).upsert(slice, { onConflict: 'id' });
      if (error) {
        logger.warn('stepLogRemoteSync: batch upsert failed', error.message);
      }
    }
  }

  static async fetchRemoteSteps(userId: string): Promise<Map<string, RemoteStepDay>> {
    const out = new Map<string, RemoteStepDay>();
    if (!(await sessionUserIdMatches(userId))) {
      return out;
    }
    const oldest = getOldestRetainedDailyLogDate();
    const today = toLocalCalendarDate(new Date());
    const { data, error } = await supabase
      .from(TABLE)
      .select('date, step_count')
      .eq('user_id', userId)
      .gte('date', oldest)
      .lte('date', today)
      .order('date', { ascending: true });

    if (error) {
      logger.warn('stepLogRemoteSync: fetch failed', error.message);
      return out;
    }

    for (const row of data ?? []) {
      const date = (row as { date?: string }).date;
      const steps = int((row as { step_count?: number | string }).step_count ?? 0);
      if (!date || steps <= 0) continue;
      out.set(date, { stepCount: steps });
    }
    return out;
  }

  static async scheduleUpsert(userId: string | null, date: string, stepCount: number): Promise<void> {
    if (!userId) return;
    const ok = await pushUpsert(userId, date, stepCount);
    if (!ok) {
      await enqueue({
        kind: 'upsert',
        userId,
        date,
        stepCount,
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
    const remaining: StepRemoteOp[] = [];
    for (const op of q) {
      let ok = false;
      if (op.kind === 'upsert') {
        ok = await pushUpsert(op.userId, op.date, op.stepCount);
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
