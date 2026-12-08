import { useEffect, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { getTipsTableName, getMythsTableName, getFeaturedTableName } from '../lib/communityContentTables';
import logger from '../utils/logger';

/**
 * Refetches community tips / myths / featured when rows change in Supabase
 * (insert, update, delete) — no app-store update required.
 * Requires those tables to be in the `supabase_realtime` publication.
 */
export function useCommunityContentRealtime(onContentChanged: () => void): void {
  const cbRef = useRef(onContentChanged);
  cbRef.current = onContentChanged;
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const [tipsTable, mythsTable, featuredTable] = await Promise.all([
          getTipsTableName(),
          getMythsTableName(),
          getFeaturedTableName(),
        ]);
        if (cancelled) return;

        const channel = supabase
          .channel(`community-content:${tipsTable}:${mythsTable}:${featuredTable}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: tipsTable },
            () => cbRef.current()
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: mythsTable },
            () => cbRef.current()
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: featuredTable },
            () => cbRef.current()
          )
          .subscribe((status) => {
            if (status === 'CHANNEL_ERROR') {
              logger.warn('useCommunityContentRealtime: channel error');
            }
          });
        if (cancelled) {
          void supabase.removeChannel(channel);
          return;
        }
        channelRef.current = channel;
      } catch (e) {
        logger.warn('useCommunityContentRealtime setup:', e);
      }
    })();

    return () => {
      cancelled = true;
      const ch = channelRef.current;
      channelRef.current = null;
      if (ch) void supabase.removeChannel(ch);
    };
  }, []);
}
