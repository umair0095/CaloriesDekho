import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger';
import { trackEvent } from '../lib/observability/telemetry';
import { supabase } from '../lib/supabase';

const KEY = 'analytics_events_v1';
const FLUSH_BATCH = 40;

export type AnalyticsEventName =
  | 'intro_screen_view'
  | 'intro_skip'
  | 'intro_complete'
  | 'auth_mode_switch'
  | 'auth_sign_in'
  | 'auth_sign_up'
  | 'auth_magic_link'
  | 'auth_social_tap'
  | 'daily_repeat_yesterday'
  | 'daily_delete_entry'
  | 'daily_undo_delete'
  | 'add_frequent_food_tap'
  | 'sync_failed'
  | 'admin_notification_open'
  | 'streak_celebration_shown'
  | 'streak_shared'
  | 'streak_saved_to_photos';

type EventItem = {
  name: AnalyticsEventName;
  ts: string;
  payload?: Record<string, unknown>;
};

export class AnalyticsService {
  static async track(name: AnalyticsEventName, payload?: Record<string, unknown>) {
    const item: EventItem = { name, payload, ts: new Date().toISOString() };
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const events: EventItem[] = raw ? JSON.parse(raw) : [];
      const next = [...events.slice(-249), item];
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {
      logger.error('Analytics track failed:', e);
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    void trackEvent({
      name,
      payload,
      userId: user?.id ?? null,
    });
  }

  static async flushLocalQueue(): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const events: EventItem[] = raw ? JSON.parse(raw) : [];
      if (events.length === 0) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const batch = events.slice(-FLUSH_BATCH);
      for (const ev of batch) {
        await trackEvent({
          name: ev.name,
          payload: ev.payload,
          userId: user?.id ?? null,
        });
      }
    } catch (e) {
      logger.warn('Analytics flush failed:', e);
    }
  }
}
