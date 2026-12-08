import { create } from 'zustand';

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'pending' | 'error';

interface SyncState {
  phase: SyncPhase;
  pendingOps: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  setPhase: (phase: SyncPhase) => void;
  setPendingOps: (n: number) => void;
  setLastSynced: (iso?: string) => void;
  setLastError: (msg: string | null) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  phase: 'idle',
  pendingOps: 0,
  lastSyncedAt: null,
  lastError: null,
  setPhase: (phase) => set({ phase }),
  setPendingOps: (pendingOps) =>
    set((s) => ({
      pendingOps,
      phase:
        pendingOps > 0 && s.phase !== 'syncing' && s.phase !== 'offline'
          ? 'pending'
          : pendingOps === 0 && s.phase === 'pending'
            ? 'idle'
            : s.phase,
    })),
  setLastSynced: (iso) =>
    set({
      lastSyncedAt: iso ?? new Date().toISOString(),
      lastError: null,
      phase: 'idle',
      pendingOps: 0,
    }),
  setLastError: (lastError) => set({ lastError, phase: lastError ? 'error' : 'idle' }),
}));
