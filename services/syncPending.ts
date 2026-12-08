import { useSyncStore } from '../store/syncStore';
import { isOnline } from './connectivityService';

/** Recompute pending offline ops and update the global sync banner. */
export async function refreshPendingSyncCount(): Promise<number> {
  const { DailyLogRemoteSync } = await import('./dailyLogRemoteSync');
  const { WeightLogRemoteSync } = await import('./weightLogRemoteSync');
  const { SleepLogRemoteSync } = await import('./sleepLogRemoteSync');
  const { StepLogRemoteSync } = await import('./stepLogRemoteSync');
  const n =
    (await DailyLogRemoteSync.getPendingCount()) +
    (await WeightLogRemoteSync.getPendingCount()) +
    (await SleepLogRemoteSync.getPendingCount()) +
    (await StepLogRemoteSync.getPendingCount());
  const store = useSyncStore.getState();
  store.setPendingOps(n);
  if (n > 0 && isOnline()) {
    store.setPhase('pending');
  } else if (n === 0 && store.phase !== 'syncing') {
    store.setPhase(isOnline() ? 'idle' : 'offline');
  }
  return n;
}
