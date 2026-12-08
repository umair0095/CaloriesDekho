import * as Notifications from 'expo-notifications';
import { Platform, Linking } from 'react-native';
import { supabase } from '../lib/supabase';
import logger from '../utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DailyLogService } from './dailyLogService';
import { NutritionService } from './nutritionService';
import { toLocalCalendarDate, subtractCalendarDays } from '../utils/calendarDate';
import { computeActualTdee } from '../lib/actualTdee';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    } as Notifications.NotificationBehavior),
});

export interface NotificationPreferences {
  meal_reminders: boolean;
  meal_reminder_times: string[]; // HH:MM:SS format
  /** Remind ~1h after the 2nd meal time when no food has been logged that day. */
  missed_meal_reminder: boolean;
  weekly_progress_summary: boolean;
  /** Suggest revisiting the calorie target after a meaningful weight change. */
  macro_update_nudges: boolean;
  /** Let the user know their real (measured) TDEE once enough data exists. */
  tdee_calibration: boolean;
  /** A daily chai-time reminder. */
  chai_time_reminder: boolean;
  chai_time: string; // HH:MM:SS format
  reminder_time: string; // HH:MM format
  reminder_days: number[]; // 1-7 (Monday-Sunday)
}

const DEFAULT_MEAL_REMINDER_TIMES = ['08:00:00', '12:00:00', '18:00:00'];

export class NotificationService {
  static async openNotificationSettings(): Promise<void> {
    try {
      await Linking.openSettings();
    } catch (error) {
      logger.error('Error opening app settings:', error);
    }
  }

  /**
   * Get current notification permission status
   */
  static async getPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
    if (Platform.OS === 'web') return 'denied';
    const { status } = await Notifications.getPermissionsAsync();
    return status;
  }

  /**
   * Request notification permissions
   */
  static async requestPermissions(): Promise<boolean> {
    try {
      // Notifications not supported on web
      if (Platform.OS === 'web') {
        return false;
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        logger.warn('Notification permissions not granted');
        return false;
      }

      // Configure notification channel for Android
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
        });
      }

      return true;
    } catch (error) {
      logger.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  /**
   * Get or create notification preferences for user.
   * If notification_preferences table doesn't exist (PGRST205), returns default prefs without throwing.
   */
  static async getPreferences(userId: string): Promise<NotificationPreferences | null> {
    const defaultPrefs: NotificationPreferences = {
      meal_reminders: true,
      meal_reminder_times: DEFAULT_MEAL_REMINDER_TIMES,
      missed_meal_reminder: true,
      weekly_progress_summary: true,
      macro_update_nudges: true,
      tdee_calibration: true,
      chai_time_reminder: false,
      chai_time: '17:00:00',
      reminder_time: '09:00:00',
      reminder_days: [1, 2, 3, 4, 5, 6, 7],
    };

    try {
      const { data, error } = await supabase
        .from('personal_profile')
        .select('preferences')
        .eq('id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      const prefs = (data?.preferences as Record<string, unknown>) ?? {};
      const storedTimes = (prefs.mealReminderTimes as string[])?.filter((t) => typeof t === 'string' && t.length > 0);
      const slots = (prefs.mealReminderSlots as string[])?.filter((t) => typeof t === 'string' && t.length > 0);
      const fromSlots =
        slots?.map((s) => {
          const parts = s.split(':');
          if (parts.length === 2) {
            const hh = parts[0].padStart(2, '0');
            const mm = parts[1].padStart(2, '0');
            return `${hh}:${mm}:00`;
          }
          return s;
        }) ?? [];
      const meal_reminder_times =
        storedTimes && storedTimes.length > 0 ? storedTimes : fromSlots.length > 0 ? fromSlots : DEFAULT_MEAL_REMINDER_TIMES;

      return {
        meal_reminders: (prefs.mealReminders as boolean) ?? true,
        meal_reminder_times,
        missed_meal_reminder: (prefs.missedMealReminder as boolean) ?? true,
        weekly_progress_summary: (prefs.weeklyProgressSummary as boolean) ?? true,
        macro_update_nudges: (prefs.macroUpdateNudges as boolean) ?? true,
        tdee_calibration: (prefs.tdeeCalibration as boolean) ?? true,
        chai_time_reminder: (prefs.chaiTimeReminder as boolean) ?? false,
        chai_time: (prefs.chaiTime as string) || '17:00:00',
        reminder_time: (prefs.reminderTime as string) || '09:00:00',
        reminder_days: (prefs.reminderDays as number[]) || [1, 2, 3, 4, 5, 6, 7],
      };
    } catch (error) {
      logger.error('Error getting notification preferences:', error);
      return defaultPrefs;
    }
  }

  /**
   * Update notification preferences. No-op if notification_preferences table missing (PGRST205).
   */
  static async updatePreferences(
    userId: string,
    preferences: Partial<NotificationPreferences>
  ): Promise<void> {
    try {
      const { data } = await supabase
        .from('personal_profile')
        .select('preferences')
        .eq('id', userId)
        .single();

      const existing = (data?.preferences as Record<string, unknown>) ?? {};
      const merged = {
        ...existing,
        ...(preferences.meal_reminders !== undefined && { mealReminders: preferences.meal_reminders }),
        ...(preferences.meal_reminder_times !== undefined && { mealReminderTimes: preferences.meal_reminder_times }),
        ...(preferences.missed_meal_reminder !== undefined && { missedMealReminder: preferences.missed_meal_reminder }),
        ...(preferences.weekly_progress_summary !== undefined && {
          weeklyProgressSummary: preferences.weekly_progress_summary,
        }),
        ...(preferences.macro_update_nudges !== undefined && { macroUpdateNudges: preferences.macro_update_nudges }),
        ...(preferences.tdee_calibration !== undefined && { tdeeCalibration: preferences.tdee_calibration }),
        ...(preferences.chai_time_reminder !== undefined && { chaiTimeReminder: preferences.chai_time_reminder }),
        ...(preferences.chai_time !== undefined && { chaiTime: preferences.chai_time }),
        ...(preferences.reminder_time !== undefined && { reminderTime: preferences.reminder_time }),
        ...(preferences.reminder_days !== undefined && { reminderDays: preferences.reminder_days }),
      };

      const { error } = await supabase
        .from('personal_profile')
        .update({ preferences: merged })
        .eq('id', userId);

      if (error) throw error;

      await this.scheduleNotifications(userId);
    } catch (error) {
      logger.error('Error updating notification preferences:', error);
      throw error;
    }
  }

  /**
   * Weekly recap body: weight change, days logged, and days on track (at/under
   * the calorie goal) over the last 7 days.
   */
  static async buildWeeklyProgressSummaryBody(calorieGoal: number): Promise<string> {
    try {
      const logs = await DailyLogService.getLast7DaysLogs();
      const byDate = new Map(logs.map((l) => [l.date, l]));
      const dates: string[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dates.push(toLocalCalendarDate(d));
      }

      let daysLogged = 0;
      let daysOnTrack = 0;
      for (const date of dates) {
        const log = byDate.get(date);
        if (!NutritionService.isDayWithFoodOrManualMacros(log)) continue;
        daysLogged += 1;
        if (calorieGoal > 0 && NutritionService.isDayAtOrUnderCalorieGoal(log, calorieGoal)) {
          daysOnTrack += 1;
        }
      }

      // Weight change across the week (first vs last weigh-in within the window).
      let weightPhrase = '';
      try {
        const start = dates[dates.length - 1]; // 6 days ago (oldest)
        const inWindow = (await DailyLogService.getWeightHistory()).filter((w) => w.date >= start);
        if (inWindow.length >= 2) {
          const delta = Math.round((inWindow[inWindow.length - 1].weight - inWindow[0].weight) * 10) / 10;
          if (Math.abs(delta) >= 0.1) {
            weightPhrase = `${delta < 0 ? 'Down' : 'Up'} ${Math.abs(delta)} kg · `;
          } else {
            weightPhrase = 'Weight steady · ';
          }
        }
      } catch {
        /* weight optional */
      }

      if (daysLogged === 0) {
        return 'No meals logged this week—add one today to start your summary.';
      }
      const onTrack = calorieGoal > 0 ? ` · ${daysOnTrack} on track` : '';
      return `${weightPhrase}${daysLogged} of 7 days logged${onTrack}.`;
    } catch (e) {
      logger.error('weekly progress summary body failed:', e);
      return 'Open CaloriesDekho to see how your week went.';
    }
  }

  /**
   * Schedule tracking, meal, and weekly recap local notifications from profile preferences.
   */
  static async scheduleNotifications(userId: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        return;
      }

      const pending = await Notifications.getAllScheduledNotificationsAsync();
      for (const req of pending) {
        const id = req.identifier;
        if (!id || id.startsWith('cd-inbox-')) continue;
        await Notifications.cancelScheduledNotificationAsync(id);
      }

      const preferences = await this.getPreferences(userId);
      if (!preferences) {
        return;
      }

      let calorieGoal = 0;
      try {
        const { data: hp } = await supabase
          .from('health_profile')
          .select('daily_calories')
          .eq('id', userId)
          .maybeSingle();
        calorieGoal = Number(hp?.daily_calories) || 0;
      } catch {
        /* goal optional — weekly summary degrades to days-logged only */
      }

      const scheduleDailyOnDays = async (time: string, content: Notifications.NotificationContentInput) => {
        const parts = time.split(':').map(Number);
        const hours = parts[0];
        const minutes = parts[1];
        if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return;

        for (const day of preferences.reminder_days) {
          const weekday = day === 7 ? 0 : day;
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
              weekday,
              hour: hours,
              minute: minutes,
              repeats: true,
            },
          });
        }
      };

      if (preferences.weekly_progress_summary) {
        const body = await this.buildWeeklyProgressSummaryBody(calorieGoal);
        const firstDay =
          preferences.reminder_days && preferences.reminder_days.length > 0
            ? [...preferences.reminder_days].sort((a, b) => a - b)[0]
            : 7;
        const weekday = firstDay === 7 ? 0 : firstDay;
        const tParts = preferences.reminder_time.split(':').map(Number);
        const rawH = tParts[0];
        const rawM = tParts[1];
        let hours = Number.isFinite(rawH) ? rawH : 9;
        let minutes = (Number.isFinite(rawM) ? rawM : 0) + 5;
        if (minutes >= 60) {
          minutes -= 60;
          hours = (hours + 1) % 24;
        }
        if (Number.isFinite(hours) && Number.isFinite(minutes)) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Your week at a glance',
              body,
              sound: true,
              data: { type: 'weekly_progress_summary' },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
              weekday,
              hour: hours,
              minute: minutes,
              repeats: true,
            },
          });
        }
      }

      if (preferences.meal_reminders) {
        const times =
          preferences.meal_reminder_times && preferences.meal_reminder_times.length > 0
            ? preferences.meal_reminder_times
            : DEFAULT_MEAL_REMINDER_TIMES;

        for (const time of times) {
          await scheduleDailyOnDays(time, {
            title: 'Time to log',
            body: 'Record what you ate while it’s still fresh.',
            sound: true,
            data: { type: 'meal_reminder', time },
          });
        }
      }

      if (preferences.chai_time_reminder && preferences.chai_time) {
        await scheduleDailyOnDays(preferences.chai_time, {
          title: 'Chai time',
          body: 'Time for a cup — take a breather and enjoy your chai.',
          sound: true,
          data: { type: 'chai_time' },
        });
      }

      await this.armMissedMealReminder(userId);
    } catch (error) {
      logger.error('Error scheduling notifications:', error);
    }
  }

  /** Stable id for the conditional "you haven't logged" reminder (one per day). */
  static readonly MISSED_MEAL_ID = 'cd-missed-meal';

  /**
   * Arms a one-shot reminder for ~1 hour after the user's 2nd meal time, but only
   * if no food has been logged today. Re-run on app foreground and after every
   * food log: logging anything today cancels it. No-op if it's already past the
   * window or fewer than two meal times are set.
   */
  static async armMissedMealReminder(userId: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelScheduledNotificationAsync(this.MISSED_MEAL_ID);

      if ((await this.getPermissionStatus()) !== 'granted') return;
      const prefs = await this.getPreferences(userId);
      if (!prefs || !prefs.missed_meal_reminder || !prefs.meal_reminders) return;

      const times = [...(prefs.meal_reminder_times ?? [])]
        .filter((t) => typeof t === 'string' && t.length >= 4)
        .sort();
      if (times.length < 2) return;

      const todayLog = await DailyLogService.getTodayLog();
      if (NutritionService.isDayWithFoodOrManualMacros(todayLog ?? undefined)) return; // already logged

      const [h, m] = times[1].split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(m)) return;
      const fire = new Date();
      fire.setHours(h, m, 0, 0);
      fire.setTime(fire.getTime() + 60 * 60 * 1000); // +1 hour after the 2nd meal time
      const seconds = Math.round((fire.getTime() - Date.now()) / 1000);
      if (seconds <= 0) return; // window already passed for today

      await Notifications.scheduleNotificationAsync({
        identifier: this.MISSED_MEAL_ID,
        content: {
          title: 'Forgot to log?',
          body: 'You haven’t logged any meals yet today — tap to add one.',
          sound: true,
          data: { type: 'missed_meal' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds,
          repeats: false,
        },
      });
    } catch (e) {
      logger.error('armMissedMealReminder:', e);
    }
  }

  static readonly TDEE_NOTIFIED_KEY = 'tdee:lastCalibrationNotify';
  /** Meaningful gap between the set and measured TDEE before we bother the user. */
  static readonly TDEE_DELTA_THRESHOLD = 150;
  /** Don't re-notify about the same finding more than once per this many days. */
  static readonly TDEE_NOTIFY_COOLDOWN_DAYS = 14;

  /**
   * Continuous TDEE monitor. Whenever the app is active and the toggle is on, we
   * back-calculate the user's real maintenance calories from their logged food +
   * weight trend and, if it meaningfully differs from the TDEE currently set,
   * send a (cooldown-limited, de-duplicated) heads-up. Runs on every foreground —
   * it's not a one-off "2-week" check.
   */
  static async maybeNotifyTdeeCalibration(userId: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      if ((await this.getPermissionStatus()) !== 'granted') return;
      const prefs = await this.getPreferences(userId);
      if (!prefs || !prefs.tdee_calibration) return;

      let setTdee = 0;
      try {
        const { data: hp } = await supabase
          .from('health_profile')
          .select('tdee')
          .eq('id', userId)
          .maybeSingle();
        setTdee = Number(hp?.tdee) || 0;
      } catch { /* no profile — nothing to compare against */ }
      if (setTdee <= 0) return;

      const end = toLocalCalendarDate();
      const start = subtractCalendarDays(end, 120);
      const [logs, weighIns] = await Promise.all([
        DailyLogService.getDailyLogsInRange(start, end),
        DailyLogService.getWeightHistory(),
      ]);
      const result = computeActualTdee({ logs, weighIns, estimatedTdee: setTdee });
      if (!result || !result.confident) return;
      if (Math.abs(result.deltaKcal) < this.TDEE_DELTA_THRESHOLD) return;

      // Cooldown + de-dupe on the actual value so we don't nag repeatedly.
      const stamp = `${result.actualTdee}`;
      try {
        const raw = await AsyncStorage.getItem(this.TDEE_NOTIFIED_KEY);
        if (raw) {
          const prev = JSON.parse(raw) as { at?: string; value?: string };
          const ageDays = prev.at ? (Date.now() - new Date(prev.at).getTime()) / 86_400_000 : Infinity;
          if (prev.value === stamp && ageDays < this.TDEE_NOTIFY_COOLDOWN_DAYS) return;
          if (ageDays < this.TDEE_NOTIFY_COOLDOWN_DAYS) return;
        }
      } catch { /* treat as not-yet-notified */ }

      const higher = result.deltaKcal > 0;
      const body =
        `Your logs put your real maintenance near ${result.actualTdee.toLocaleString()} kcal — about ` +
        `${Math.abs(result.deltaKcal).toLocaleString()} ${higher ? 'above' : 'below'} the ${setTdee.toLocaleString()} we set. ` +
        `Tap to review your target.`;
      await Notifications.scheduleNotificationAsync({
        identifier: 'cd-tdee-calibration',
        content: { title: 'Your real TDEE', body, sound: true, data: { type: 'tdee_calibration' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, repeats: false },
      });
      try { await AsyncStorage.setItem(this.TDEE_NOTIFIED_KEY, JSON.stringify({ at: new Date().toISOString(), value: stamp })); } catch { /* non-fatal */ }
    } catch (e) {
      logger.error('maybeNotifyTdeeCalibration:', e);
    }
  }

  /**
   * Send immediate notification (for testing)
   */
  static async sendImmediateNotification(
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          ...(data && Object.keys(data).length > 0 ? { data: data as Record<string, unknown> } : {}),
        },
        trigger: null, // Immediate
      });
    } catch (error) {
      logger.error('Error sending notification:', error);
    }
  }

  /** Immediate ping when support replies to your feedback (Realtime). */
  static async notifyTeamReplyReceived(messagePreview: string): Promise<void> {
    if (Platform.OS === 'web') return;
    const body =
      messagePreview.trim().length > 0
        ? messagePreview.trim()
        : 'There’s a new note in your Inbox.';
    await this.sendImmediateNotification('We replied', body, { type: 'team_reply' });
  }

  /** When a new mirrored/system inbox row is inserted (Realtime). */
  static async notifyNewInboxItem(): Promise<void> {
    if (Platform.OS === 'web') return;
    await this.sendImmediateNotification(
      'Something new for you',
      'Open Inbox under Community to read it.',
      { type: 'inbox_insert' }
    );
  }

  /**
   * Gentle nudge if the user has not opened the inbox after a reply (cancelled when they read).
   * Default delay 36 hours.
   */
  static readonly INBOX_UNREAD_REMINDER_SECONDS = 36 * 60 * 60;

  static async scheduleUnreadReplyReminder(feedbackId: string): Promise<void> {
    if (Platform.OS === 'web') return;
    const identifier = `cd-inbox-reminder-${feedbackId}`;
    try {
      await Notifications.cancelScheduledNotificationAsync(identifier);
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: 'Still unread',
          body: 'Your reply is waiting in Inbox whenever you’re ready.',
          sound: true,
          data: { type: 'inbox_unread_reminder', feedbackId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: this.INBOX_UNREAD_REMINDER_SECONDS,
          repeats: false,
        },
      });
    } catch (error) {
      logger.error('scheduleUnreadReplyReminder:', error);
    }
  }

  static async cancelUnreadReplyReminder(feedbackId: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelScheduledNotificationAsync(`cd-inbox-reminder-${feedbackId}`);
    } catch {
      /* noop */
    }
  }

  static async cancelAllInboxReminders(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      const pending = await Notifications.getAllScheduledNotificationsAsync();
      for (const req of pending) {
        if (req.identifier?.startsWith('cd-inbox-')) {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        }
      }
    } catch (error) {
      logger.error('cancelAllInboxReminders:', error);
    }
  }

  /**
   * Cancel all scheduled notifications
   */
  static async cancelAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch (error) {
      logger.error('Error canceling notifications:', error);
    }
  }
}


