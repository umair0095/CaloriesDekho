import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDailyLogsStorageKey } from './dailyLogService';
import { DailyLogRemoteSync } from './dailyLogRemoteSync';
import { WeightLogRemoteSync } from './weightLogRemoteSync';
import { SleepLogRemoteSync } from './sleepLogRemoteSync';
import { StepLogRemoteSync } from './stepLogRemoteSync';
import logger from '../utils/logger';

export class LocalUserDataService {
  /**
   * Clear local-only user caches after account deletion or sign-out cleanup.
   * Server data deletion is handled separately by Supabase auth cascade / Edge Functions.
   */
  static async clearLocalStorage(userId: string): Promise<void> {
    try {
      const keysToDelete = [
        getDailyLogsStorageKey(userId),
        'dailyLogs',
        'recentFoods',
        'userPreferences',
        'cachedProfile',
        'nutritionInsights',
        'achievements',
      ];

      const uniqueKeys = [...new Set(keysToDelete)];

      if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
        uniqueKeys.forEach((key) => localStorage.removeItem(key));
      } else {
        await Promise.all(uniqueKeys.map((key) => AsyncStorage.removeItem(key)));
      }

      await DailyLogRemoteSync.clearQueueForUser(userId);
      await WeightLogRemoteSync.clearQueueForUser(userId);
      await SleepLogRemoteSync.clearQueueForUser(userId);
      await StepLogRemoteSync.clearQueueForUser(userId);
    } catch (error) {
      logger.error('Error clearing local storage:', error);
      throw new Error('Failed to clear local storage');
    }
  }
}
