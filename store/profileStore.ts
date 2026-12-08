/**
 * Zustand store for the current user profile — single source of truth.
 *
 * Kept in sync with legacy `user` state in MainScreen.
 * Any component can read the profile via `useProfileStore`.
 */
import { create } from 'zustand';
import type { User } from '../types';

/** Extended user shape that includes computed/optional fields from the DB. */
export type ProfileUser = User & {
  targetWeight?: number;
  startWeightKg?: number;
};

interface ProfileState {
  /** Current user profile (null when logged out or not yet loaded). */
  user: ProfileUser | null;
  /** True while the initial profile is being fetched. */
  isLoading: boolean;
  /** Last error message, if any. */
  error: string | null;

  // ── Actions ──
  setUser: (user: ProfileUser | null) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  /** Reset store on sign-out. */
  clear: () => void;
}

export const useProfileStore = create<ProfileState>((set) => ({
  user: null,
  isLoading: false,
  error: null,

  setUser: (user) => set({ user, error: null }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  clear: () => set({ user: null, isLoading: false, error: null }),
}));
