import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { isBenignSupabaseError, isMissingTableError } from '../lib/supabaseErrors';
import { isOnline } from './connectivityService';
import logger from '../utils/logger';
import { NotificationService } from './notificationService';

export type InboxItemType = 'system' | 'support' | 'feedback';

export type InboxItem = {
  id: string;
  userId: string;
  itemType: InboxItemType;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
};

/** Local / scheduled push types we do NOT mirror into the inbox. */
const EXCLUDE_MIRROR_TYPES = new Set(['meal_reminder', 'tracking_reminder']);

export type UnifiedInboxSource = 'user_message' | 'team_reply' | 'system_push';

export type UnifiedInboxItem = {
  id: string;
  source: UnifiedInboxSource;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
  threadId?: string;
};

type FeedbackRow = {
  id: string;
  user_id: string;
  request_type: string;
  subject: string;
  message: string;
  status?: string;
  created_at: string;
  admin_reply?: string | null;
  replied_at?: string | null;
  user_read_reply_at?: string | null;
};

function mapInboxRow(row: any): InboxItem {
  return {
    id: row.id,
    userId: row.user_id,
    itemType: row.item_type,
    title: row.title,
    body: row.body,
    metadata: row.metadata ?? {},
    isRead: !!row.is_read,
    createdAt: row.created_at,
  };
}

function hasTeamReplyText(reply: string | null | undefined): boolean {
  return reply != null && String(reply).trim().length > 0;
}

/** When admin sets reply without replied_at, sort just after the user's message. */
function replySortTime(fb: FeedbackRow): string {
  if (fb.replied_at) return fb.replied_at;
  const sent = new Date(fb.created_at).getTime();
  return new Date(sent + 60_000).toISOString();
}

function labelForRequestType(t: string): string {
  const map: Record<string, string> = {
    feedback: 'Feedback',
    suggestion: 'Suggestion',
    request: 'Request',
    question: 'Question',
    dish_request: 'Dish request',
    dietitian_connect: 'Connect With A Dietitian',
    trainer_connect: 'Connect With A Personal Trainer',
  };
  return map[t] ?? t;
}

export class InboxService {
  /**
   * Merged stream: your sent feedback, team replies, mirrored pushes (excludes daily track + meal reminders), and any `user_inbox_items` (e.g. from server or device mirror).
   */
  static async listUnifiedInbox(
    userId: string,
    opts?: { limit?: number },
  ): Promise<{ items: UnifiedInboxItem[]; fetchError: string | null }> {
    if (!isOnline()) return { items: [], fetchError: null };
    const limit = Math.max(1, Math.min(300, opts?.limit ?? 120));
    const out: UnifiedInboxItem[] = [];
    let fetchError: string | null = null;

    const [inboxRes, feedbackRes] = await Promise.all([
      supabase
        .from('user_inbox_items')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit),
      supabase
        .from('user_feedback')
        .select('id, user_id, request_type, subject, message, status, created_at, admin_reply, replied_at, user_read_reply_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .limit(200),
    ]);

    if (inboxRes.error && !isBenignSupabaseError(inboxRes.error)) {
      logger.warn('InboxService user_inbox_items:', inboxRes.error.message || inboxRes.error.code);
      fetchError = fetchError ?? inboxRes.error.message;
    } else if (inboxRes.error) {
      /* table missing or optional — skip */
    } else {
      (inboxRes.data ?? []).forEach((row: any) => {
        const it = mapInboxRow(row);
        const meta = it.metadata as { source?: string };
        const fromDeviceMirror = meta?.source === 'push_mirror';
        const source: UnifiedInboxSource =
          fromDeviceMirror
            ? 'system_push'
            : it.itemType === 'support' || it.itemType === 'feedback'
              ? 'team_reply'
              : 'system_push';
        out.push({
          id: `inbox:${it.id}`,
          source,
          title: it.title,
          body: it.body,
          createdAt: it.createdAt,
          isRead: it.isRead,
        });
      });
    }

    if (feedbackRes.error && !isBenignSupabaseError(feedbackRes.error)) {
      logger.warn('InboxService user_feedback:', feedbackRes.error.message || feedbackRes.error.code);
      fetchError = fetchError ?? feedbackRes.error.message;
    } else if (!feedbackRes.error) {
      (feedbackRes.data as FeedbackRow[] | null)?.forEach((fb) => {
        out.push({
          id: `sent:${fb.id}`,
          source: 'user_message',
          title: `You · ${labelForRequestType(fb.request_type)}`,
          body: `Subject: ${fb.subject}\n\n${fb.message}`,
          createdAt: fb.created_at,
          isRead: true,
          threadId: fb.id,
        });
        if (hasTeamReplyText(fb.admin_reply)) {
          out.push({
            id: `reply:${fb.id}`,
            source: 'team_reply',
            title: `CaloriesDekho · Reply to “${fb.subject}”`,
            body: String(fb.admin_reply).trim(),
            createdAt: replySortTime(fb),
            isRead: !!fb.user_read_reply_at,
            threadId: fb.id,
          });
        }
      });
    }

    out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { items: out.slice(0, limit), fetchError };
  }

  static async getUnreadCount(userId: string): Promise<number> {
    if (!isOnline()) return 0;
    const { count, error: inboxError } = await supabase
      .from('user_inbox_items')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    const inboxUnread = inboxError ? 0 : count ?? 0;

    const { data: unreadReplies, error: replyError } = await supabase
      .from('user_feedback')
      .select('id')
      .eq('user_id', userId)
      .not('admin_reply', 'is', null)
      .is('user_read_reply_at', null);
    const replyUnread =
      replyError && (isMissingTableError(replyError) || isBenignSupabaseError(replyError))
        ? 0
        : unreadReplies?.length ?? 0;

    return inboxUnread + replyUnread;
  }

  /** After user opens the inbox, clear unread: all inbox table rows + all team-reply read timestamps. */
  static async markEverythingReadOnOpen(userId: string): Promise<void> {
    if (Platform.OS !== 'web') {
      await NotificationService.cancelAllInboxReminders();
    }
    if (!isOnline()) return;
    try {
      const { error } = await supabase
        .from('user_inbox_items')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);
      if (error && error.code !== 'PGRST205') throw error;
    } catch (e) {
      logger.error('InboxService mark all inbox read:', e);
    }
    try {
      const { error } = await supabase
        .from('user_feedback')
        .update({ user_read_reply_at: new Date().toISOString() })
        .eq('user_id', userId)
        .not('admin_reply', 'is', null)
        .is('user_read_reply_at', null);
      if (error && error.code !== 'PGRST205') throw error;
    } catch (e) {
      logger.error('InboxService mark all replies read:', e);
    }
  }

  /**
   * Mirror a delivered push into `user_inbox_items` (weekly recap, payment success, etc.). Skips meal + daily tracking reminders.
   */
  static shouldMirrorNotifType(notifType: string | undefined): boolean {
    if (!notifType) return true;
    return !EXCLUDE_MIRROR_TYPES.has(notifType);
  }

  static async mirrorPushFromDevice(
    userId: string,
    params: { title: string; body: string; notifType: string; dedupeKey?: string }
  ): Promise<void> {
    if (!InboxService.shouldMirrorNotifType(params.notifType)) return;
    try {
      if (params.dedupeKey) {
        const { data, error: qe } = await supabase
          .from('user_inbox_items')
          .select('id')
          .eq('user_id', userId)
          .contains('metadata', { dedupeKey: params.dedupeKey })
          .limit(1);
        if (qe && qe.code !== 'PGRST205') throw qe;
        if (data && data.length > 0) return;
      }
      const { error } = await supabase.from('user_inbox_items').insert({
        user_id: userId,
        item_type: 'system',
        title: params.title,
        body: params.body,
        is_read: false,
        metadata: {
          source: 'push_mirror',
          notifType: params.notifType,
          ...(params.dedupeKey ? { dedupeKey: params.dedupeKey } : {}),
        },
      });
      if (error && error.code !== 'PGRST205') throw error;
    } catch (e) {
      logger.error('InboxService.mirrorPushFromDevice:', e);
    }
  }
}
