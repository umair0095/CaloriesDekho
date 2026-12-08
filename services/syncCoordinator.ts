import { DailyLogRemoteSync } from './dailyLogRemoteSync';
import { WeightLogRemoteSync } from './weightLogRemoteSync';
import { SleepLogRemoteSync } from './sleepLogRemoteSync';
import { StepLogRemoteSync } from './stepLogRemoteSync';
import { isOnline, subscribeConnectivity } from './connectivityService';
import { useSyncStore } from '../store/syncStore';
import { refreshPendingSyncCount } from './syncPending';
import logger from '../utils/logger';

let flushInFlight = false;

/** Flush offline queues and update global sync status (call on app active / reconnect). */
export async function runFullSync(): Promise<void> {
  if (flushInFlight) return;
  flushInFlight = true;
  const store = useSyncStore.getState();

  if (!isOnline()) {
    store.setPhase('offline');
    await refreshPendingSyncCount();
    flushInFlight = false;
    return;
  }

  store.setPhase('syncing');
  store.setLastError(null);

  try {
    await Promise.all([
      DailyLogRemoteSync.flushQueue(),
      typeof WeightLogRemoteSync.flushQueue === 'function'
        ? WeightLogRemoteSync.flushQueue()
        : Promise.resolve(),
      typeof SleepLogRemoteSync.flushQueue === 'function'
        ? SleepLogRemoteSync.flushQueue()
        : Promise.resolve(),
      typeof StepLogRemoteSync.flushQueue === 'function'
        ? StepLogRemoteSync.flushQueue()
        : Promise.resolve(),
    ]);
    const pending = await refreshPendingSyncCount();
    if (pending === 0) {
      store.setLastSynced();
    } else {
      store.setPhase('pending');
    }
  } catch (e) {
    logger.warn('runFullSync failed:', e);
    try {
      const { AnalyticsService } = await import('./analyticsService');
      void AnalyticsService.track('sync_failed', {
        message: e instanceof Error ? e.message : 'unknown',
      });
    } catch {
      // ignore analytics import failures when Metro is unreachable
    }
    store.setLastError(e instanceof Error ? e.message : 'Sync failed');
    await refreshPendingSyncCount();
  } finally {
    flushInFlight = false;
  }
}

export function initSyncCoordinator(): () => void {
  const stopNet = subscribeConnectivity((online) => {
    if (online) {
      void runFullSync();
    } else {
      useSyncStore.getState().setPhase('offline');
      void refreshPendingSyncCount();
    }
  });

  void refreshPendingSyncCount();

  return () => {
    stopNet();
  };
}
