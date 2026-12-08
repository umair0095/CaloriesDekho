import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger';

const KEY = 'offline_action_queue_v1';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days — stale actions must not be replayed

type QueuedAction = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

export class OfflineActionQueueService {
  static async enqueue(type: string, payload: Record<string, unknown>) {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const queue: QueuedAction[] = raw ? JSON.parse(raw) : [];
      const cutoff = Date.now() - MAX_AGE_MS;
      const fresh = queue.filter((a) => new Date(a.createdAt).getTime() > cutoff);
      fresh.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        type,
        payload,
        createdAt: new Date().toISOString(),
      });
      await AsyncStorage.setItem(KEY, JSON.stringify(fresh.slice(-200)));
    } catch (e) {
      logger.error('Offline queue enqueue failed:', e);
    }
  }

  static async flush(handler: (action: QueuedAction) => Promise<void>) {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const all: QueuedAction[] = raw ? JSON.parse(raw) : [];
      const cutoff = Date.now() - MAX_AGE_MS;
      const queue = all.filter((a) => new Date(a.createdAt).getTime() > cutoff);
      if (!queue.length) return;
      const remaining: QueuedAction[] = [];
      for (const action of queue) {
        try {
          await handler(action);
        } catch {
          remaining.push(action);
        }
      }
      await AsyncStorage.setItem(KEY, JSON.stringify(remaining));
    } catch (e) {
      logger.error('Offline queue flush failed:', e);
    }
  }
}
