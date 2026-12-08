import type { RefObject } from 'react';
import { Platform, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import type { View } from 'react-native';
import type { StreakSnapshot } from '../services/streakService';
import { AnalyticsService } from '../services/analyticsService';
import logger from '../utils/logger';

export async function captureStreakCardImage(cardRef: RefObject<View | null>): Promise<string | null> {
  if (!cardRef.current) return null;
  try {
    const uri = await captureRef(cardRef, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
    });
    return uri;
  } catch (e) {
    logger.warn('captureStreakCardImage failed:', e);
    return null;
  }
}

export async function shareStreakCardImage(
  uri: string,
  snapshot: StreakSnapshot
): Promise<boolean> {
  const message = buildStreakShareText(snapshot);

  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && (navigator as Navigator & { share?: typeof Share.share }).share) {
        try {
          const response = await fetch(uri);
          const blob = await response.blob();
          const file = new File([blob], 'caloriesdekho-streak.png', { type: 'image/png' });
          await (navigator as Navigator & { share: (data: ShareData) => Promise<void> }).share({
            files: [file],
            title: 'My CaloriesDekho streak',
            text: message,
          });
          void AnalyticsService.track('streak_shared', { platform: 'web' });
          return true;
        } catch {
          // fall through to text share
        }
      }
      await Share.share({ message, title: 'My CaloriesDekho streak' });
      void AnalyticsService.track('streak_shared', { platform: 'web_text' });
      return true;
    }

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Share your streak',
        UTI: 'public.png',
      });
      void AnalyticsService.track('streak_shared', { platform: Platform.OS });
      return true;
    }

    await Share.share({ message, url: uri, title: 'My CaloriesDekho streak' });
    void AnalyticsService.track('streak_shared', { platform: `${Platform.OS}_fallback` });
    return true;
  } catch (e) {
    logger.warn('shareStreakCardImage failed:', e);
    return false;
  }
}

export async function saveStreakCardToPhotos(uri: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    try {
      if (typeof document !== 'undefined') {
        const link = document.createElement('a');
        link.href = uri;
        link.download = 'caloriesdekho-streak.png';
        link.click();
        void AnalyticsService.track('streak_saved_to_photos', { platform: 'web_download' });
        return true;
      }
    } catch (e) {
      logger.warn('saveStreakCardToPhotos web failed:', e);
    }
    return false;
  }

  try {
    const { status } = await MediaLibrary.requestPermissionsAsync(true);
    if (status !== 'granted') return false;
    await MediaLibrary.saveToLibraryAsync(uri);
    void AnalyticsService.track('streak_saved_to_photos', { platform: Platform.OS });
    return true;
  } catch (e) {
    logger.warn('saveStreakCardToPhotos failed:', e);
    return false;
  }
}

function buildStreakShareText(snapshot: StreakSnapshot): string {
  if (snapshot.currentStreak > 0) {
    return `${snapshot.currentStreak}-day logging streak on CaloriesDekho! Track. Progress. Share.`;
  }
  return `Starting my nutrition streak on CaloriesDekho — join me! Track. Progress. Share.`;
}

export async function shareStreakCard(
  cardRef: RefObject<View | null>,
  snapshot: StreakSnapshot
): Promise<boolean> {
  const uri = await captureStreakCardImage(cardRef);
  if (!uri) {
    await Share.share({
      message: buildStreakShareText(snapshot),
      title: 'My CaloriesDekho streak',
    });
    void AnalyticsService.track('streak_shared', { platform: 'text_fallback' });
    return true;
  }
  return shareStreakCardImage(uri, snapshot);
}

export async function saveStreakCard(
  cardRef: RefObject<View | null>
): Promise<boolean> {
  const uri = await captureStreakCardImage(cardRef);
  if (!uri) return false;
  return saveStreakCardToPhotos(uri);
}
