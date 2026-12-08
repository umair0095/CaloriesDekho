import { useCallback, useEffect, useState } from 'react';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

import { supabase } from '../lib/supabase';
import logger from '../utils/logger';

interface SupabaseAuthState {
  session: Session | null;
  user: SupabaseUser | null;
  isLoading: boolean;
  refreshSession: () => Promise<Session | null>;
}

export const useSupabaseAuth = (): SupabaseAuthState => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async (): Promise<Session | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      logger.error('Failed to fetch session', error);
      return null;
    }
    setSession(data.session);
    setUser(data.session?.user ?? null);
    setIsLoading(false);
    return data.session;
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initialise = async () => {
      try {
        await refreshSession();
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void initialise();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!isMounted) return;
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [refreshSession]);

  return {
    session,
    user,
    isLoading,
    refreshSession,
  };
};

