import { AppState, Platform, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pedometer } from 'expo-sensors';
import { VALIDATION } from '../constants/validation';
import { parseLocalCalendarDate, subtractCalendarDays, toLocalCalendarDate } from '../utils/calendarDate';
import logger from '../utils/logger';

const ANDROID_STATE_KEY = 'caloriesdekho_android_step_watch_state';
const RECENT_DAYS = 7;

type AndroidWatchState = {
  date: string;
  persistedSteps: number;
};

let watchSubscription: ReturnType<typeof Pedometer.watchStepCount> | null = null;
let sessionSteps = 0;
let watchState: AndroidWatchState | null = null;

function getDayEnd(date: string): Date {
  const end = parseLocalCalendarDate(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

function clampSteps(steps: number): number | null {
  const rounded = Math.round(steps);
  if (rounded < VALIDATION.dailySteps.min) return null;
  if (rounded > VALIDATION.dailySteps.max) return VALIDATION.dailySteps.max;
  return rounded;
}

export async function isDeviceStepSyncSupported(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return await Pedometer.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function getDeviceStepPermissionStatus(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const res = await Pedometer.getPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

export async function requestDeviceStepPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (!(await isDeviceStepSyncSupported())) return false;
    const res = await Pedometer.requestPermissionsAsync();
    return res.granted;
  } catch (error) {
    logger.error('Device step permission request failed:', error);
    return false;
  }
}

async function loadAndroidWatchState(): Promise<AndroidWatchState> {
  const today = toLocalCalendarDate();
  try {
    const raw = await AsyncStorage.getItem(ANDROID_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AndroidWatchState;
      if (parsed.date === today) return parsed;
    }
  } catch (error) {
    logger.error('Failed to load Android step watch state:', error);
  }
  return { date: today, persistedSteps: 0 };
}

async function saveAndroidWatchState(state: AndroidWatchState): Promise<void> {
  try {
    await AsyncStorage.setItem(ANDROID_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    logger.error('Failed to save Android step watch state:', error);
  }
}

async function readIosStepsForDate(date: string): Promise<number | null> {
  if (Platform.OS !== 'ios') return null;
  try {
    const start = parseLocalCalendarDate(date);
    const today = toLocalCalendarDate();
    const end = date === today ? new Date() : getDayEnd(date);
    if (start > end) return 0;
    const result = await Pedometer.getStepCountAsync(start, end);
    return typeof result?.steps === 'number' ? Math.round(result.steps) : null;
  } catch (error) {
    logger.error(`iOS step read failed for ${date}:`, error);
    return null;
  }
}

async function readAndroidStepsForToday(): Promise<number | null> {
  if (Platform.OS !== 'android') return null;
  const state = watchState ?? (await loadAndroidWatchState());
  watchState = state;
  return Math.round(state.persistedSteps + sessionSteps);
}

export async function readDeviceStepsForDate(date: string): Promise<number | null> {
  const today = toLocalCalendarDate();
  if (Platform.OS === 'ios') return readIosStepsForDate(date);
  if (Platform.OS === 'android' && date === today) return readAndroidStepsForToday();
  return null;
}

export async function syncDeviceStepsForDate(date: string): Promise<number | null> {
  const raw = await readDeviceStepsForDate(date);
  if (raw == null) return null;
  const steps = clampSteps(raw);
  if (steps == null) return null;

  const { DailyLogService } = await import('./dailyLogService');
  const existing = await DailyLogService.getLogForDate(date);
  const existingSteps = typeof existing?.steps === 'number' ? existing.steps : 0;
  if (existingSteps === steps) return steps;

  await DailyLogService.setSteps(date, steps);
  return steps;
}

export async function syncRecentDeviceSteps(): Promise<string[]> {
  const supported = await isDeviceStepSyncSupported();
  const granted = await getDeviceStepPermissionStatus();
  if (!supported || !granted) return [];

  const updated: string[] = [];
  const today = toLocalCalendarDate();

  if (Platform.OS === 'ios') {
    for (let i = 0; i < RECENT_DAYS; i++) {
      const date = subtractCalendarDays(today, RECENT_DAYS - 1 - i);
      const synced = await syncDeviceStepsForDate(date);
      if (synced != null) updated.push(date);
    }
  } else if (Platform.OS === 'android') {
    const synced = await syncDeviceStepsForDate(today);
    if (synced != null) updated.push(today);
  }

  return updated;
}

async function flushAndroidSessionSteps(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const state = watchState ?? (await loadAndroidWatchState());
  if (sessionSteps <= 0) return;
  state.persistedSteps += sessionSteps;
  sessionSteps = 0;
  watchState = state;
  await saveAndroidWatchState(state);
  await syncDeviceStepsForDate(state.date);
}

function stopAndroidWatch(): void {
  watchSubscription?.remove();
  watchSubscription = null;
  sessionSteps = 0;
}

async function startAndroidWatch(): Promise<void> {
  if (Platform.OS !== 'android') return;
  if (!(await isDeviceStepSyncSupported())) return;
  if (!(await getDeviceStepPermissionStatus())) return;

  watchState = await loadAndroidWatchState();
  const today = toLocalCalendarDate();
  if (watchState.date !== today) {
    watchState = { date: today, persistedSteps: 0 };
    await saveAndroidWatchState(watchState);
  }

  if (watchSubscription) return;

  sessionSteps = 0;
  watchSubscription = Pedometer.watchStepCount((result) => {
    if (typeof result?.steps !== 'number') return;
    sessionSteps = Math.round(result.steps);
    void syncDeviceStepsForDate(today);
  });
}

export function startDeviceStepWatch(onSynced?: () => void): () => void {
  if (Platform.OS === 'web') return () => {};

  let appState = AppState.currentState;

  const runSync = async () => {
    const updated = await syncRecentDeviceSteps();
    if (updated.length > 0) onSynced?.();
  };

  const handleAppState = (next: AppStateStatus) => {
    if (appState.match(/inactive|background/) && next === 'active') {
      void (async () => {
        await startAndroidWatch();
        await runSync();
      })();
    } else if (next.match(/inactive|background/)) {
      void flushAndroidSessionSteps().then(() => stopAndroidWatch());
    }
    appState = next;
  };

  void (async () => {
    await startAndroidWatch();
    await runSync();
  })();

  const sub = AppState.addEventListener('change', handleAppState);

  return () => {
    sub.remove();
    void flushAndroidSessionSteps().then(() => stopAndroidWatch());
  };
}
