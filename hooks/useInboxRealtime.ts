import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { NotificationService } from '../services/notificationService';
import logger from '../utils/logger';

type FeedbackRowSnap = {
  id: string;
  admin_reply?: string | null;
};

/**
 * Subscribes to inbox-related Supabase Realtime events so new team replies and inbox rows
 * appear without restarting the app. Triggers local notifications when a first-time reply arrives (native).
 */
export function useInboxRealtime(userId: string | undefined, onInboxChanged: () => void): void {
  const onInboxChangedRef = useRef(onInboxChanged);
  onInboxChangedRef.current = onInboxChanged;

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`inbox-stream:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_feedback',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          try {
            const oldRow = payload.old as FeedbackRowSnap | null;
            const newRow = payload.new as FeedbackRowSnap | null;
            const hadReply =
              oldRow?.admin_reply != null && String(oldRow.admin_reply).trim().length > 0;
            const hasReply =
              newRow?.admin_reply != null && String(newRow.admin_reply).trim().length > 0;
            if (
              Platform.OS !== 'web' &&
              payload.eventType === 'UPDATE' &&
              hasReply &&
              !hadReply &&
              newRow?.id
            ) {
              const preview = String(newRow.admin_reply).slice(0, 160);
              void NotificationService.notifyTeamReplyReceived(preview);
              void NotificationService.scheduleUnreadReplyReminder(newRow.id);
            }
          } catch (e) {
            logger.warn('useInboxRealtime feedback handler:', e);
          }
          onInboxChangedRef.current();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_inbox_items',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as { metadata?: { source?: string } } | null;
          const fromMirror = row?.metadata?.source === 'push_mirror';
          if (!fromMirror && Platform.OS !== 'web') {
            void NotificationService.notifyNewInboxItem();
          }
          onInboxChangedRef.current();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);
}
