import React, { createContext, useContext, ReactNode } from 'react';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { useSupabaseAuth } from '../hooks/useSupabaseAuth';

interface AuthState {
  session: Session | null;
  user: SupabaseUser | null;
  isLoading: boolean;
  refreshSession: () => Promise<Session | null>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useSupabaseAuth();
  return (
    <AuthContext.Provider
      value={{
        session: auth.session,
        user: auth.user,
        isLoading: auth.isLoading,
        refreshSession: auth.refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
