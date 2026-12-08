import React, { Suspense, useEffect, useLayoutEffect, useState } from 'react';
import {
  View,
  Text,
  Animated,
  Platform,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenCapture from 'expo-screen-capture';
import ErrorBoundary from '../components/ErrorBoundary';
import RootErrorOverlay from '../components/RootErrorOverlay';
import { registerGlobalErrorHandlers } from '../lib/registerGlobalErrorHandlers';

import RootGate from '../components/RootGate';
import { AuthProvider } from '../auth/AuthProvider';
import { ThemeProvider } from '../theme/ThemeProvider';
import OnboardingNavigator from '../onboarding/OnboardingNavigator';
import TabBar from '../components/TabBar';
import { setPaperTheme } from '../components/paper/paperTheme';
import DailyTab from '../components/tabs/DailyTab';
import TabSkeletonFallback, { type TabSkeletonId } from '../components/skeletons/TabSkeletonFallback';
import StreakCelebrationModal from '../components/streak/StreakCelebrationModal';
import WhatsNewSheet from '../components/account/WhatsNewSheet';
import { hasUnseenWhatsNew, markWhatsNewSeen } from '../lib/whatsNew';
import { useAuth } from '../auth/AuthProvider';
import { fetchUserProfileWithNeedsOnboarding, upsertUserProfile } from '../services/userService';
import { NotificationService } from '../services/notificationService';
import { setFirebaseUserId } from '../lib/observability';
import { MacroSuggestionService } from '../services/macroSuggestionService';
import { setDailyLogUserContext } from '../services/dailyLogService';
import { DailyLogRemoteSync } from '../services/dailyLogRemoteSync';
import { WeightLogRemoteSync } from '../services/weightLogRemoteSync';
import { SleepLogRemoteSync } from '../services/sleepLogRemoteSync';
import { StepLogRemoteSync } from '../services/stepLogRemoteSync';
import { useTheme } from '../theme/useTheme';
import { signOut } from '../lib/supabaseAuth';
import { useProfileStore } from '../store/profileStore';
import { useDailyStreakCelebration } from '../hooks/useDailyStreakCelebration';
import type { User } from '../types';
import type { AddTabIntent } from '../types/navigation';
import logger from '../utils/logger';
import { formatAppError } from '../lib/formatAppError';
import { reportIssue } from '../utils/reportIssue';
import { toLocalCalendarDate } from '../utils/calendarDate';
import { AppAlertProvider, appAlert } from '../lib/appAlert';
import { ToastProvider } from '../lib/toast';
import * as Notifications from 'expo-notifications';
import { InboxService } from '../services/inboxService';
import { useInboxRealtime } from '../hooks/useInboxRealtime';
import { startConnectivityMonitoring } from '../services/connectivityService';
import { initSyncCoordinator } from '../services/syncCoordinator';
import { useDeviceStepSync } from '../hooks/useDeviceStepSync';

const LazyProgressTab = React.lazy(() => import('../components/tabs/ProgressTab'));
const LazyAddTab = React.lazy(() => import('../components/tabs/AddTab'));
const LazyCommunityTab = React.lazy(() => import('../components/tabs/CommunityTab'));
const LazyAccountTab = React.lazy(() => import('../components/tabs/AccountTab'));

function TabPane({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return <View style={{ flex: 1, display: visible ? 'flex' : 'none' }}>{children}</View>;
}

// AddTabIntent is imported from types/navigation.ts

interface MainScreenProps {
  initialProfile?: User;
}

function MainScreen({ initialProfile }: MainScreenProps) {
  const { commonStyles, colors } = useTheme();
  const { user: authUser } = useAuth();
  const [user, setUser] = useState<User | null>(initialProfile ?? null);
  const [hasInitialProfile] = useState(!!initialProfile);
  const userRef = React.useRef<User | null>(user);
  userRef.current = user;

  // ── Zustand store sync: keep global store in sync with local state ──
  const storeSetUser = useProfileStore((s) => s.setUser);
  const storeClear = useProfileStore((s) => s.clear);

  useEffect(() => {
    storeSetUser(user as import('../store/profileStore').ProfileUser | null);
  }, [user, storeSetUser]);

  // Clear store on sign-out
  useEffect(() => {
    if (!authUser) storeClear();
  }, [authUser, storeClear]);

  // ── Daily streak celebration (once per calendar day) ──

  useEffect(() => {
    if (initialProfile) setUser(initialProfile);
  }, [initialProfile]);

  // Apply the user's saved color theme whenever the profile's theme changes.
  useEffect(() => {
    if (user?.preferences?.theme) setPaperTheme(user.preferences.theme);
  }, [user?.preferences?.theme]);
  const [activeTab, setActiveTab] = useState('daily');
  // Bumped when the user taps the tab they're already on, to reset it to default.
  const [tabReset, setTabReset] = useState<Record<string, number>>({});
  const handleTabPress = (tab: string) => {
    if (tab === activeTab) {
      setTabReset((r) => ({ ...r, [tab]: (r[tab] ?? 0) + 1 }));
    } else {
      setActiveTab(tab);
    }
  };
  const [selectedLogDate, setSelectedLogDate] = useState(toLocalCalendarDate());
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [hasTriedLoading, setHasTriedLoading] = useState(false);
  const [addIntent, setAddIntent] = useState<AddTabIntent | null>(null);
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [inboxRealtimeSignal, setInboxRealtimeSignal] = useState(0);
  const [visitedTabs, setVisitedTabs] = useState(() => new Set(['daily']));
  useInboxRealtime(authUser?.id, () => setInboxRealtimeSignal((n) => n + 1));
  const tabFade = React.useRef(new Animated.Value(1)).current;

  const autoStepSyncEnabled = user?.preferences?.autoStepSync ?? false;
  const bumpRefreshFromDeviceSteps = React.useCallback(() => {
    setRefreshTrigger((t) => t + 1);
  }, []);
  useDeviceStepSync(autoStepSyncEnabled, bumpRefreshFromDeviceSteps);
  const {
    visible: streakVisible,
    loading: streakLoading,
    snapshot: streakSnapshot,
    dismiss: dismissStreakCelebration,
    openManually: openStreakCelebration,
  } = useDailyStreakCelebration({
    authUserId: authUser?.id ?? null,
    blockAutoShow: false,
    logSignal: refreshTrigger,
  });

  useEffect(() => {
    setVisitedTabs((prev) => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  useEffect(() => {
    if (!authUser) return;
    const initNotifications = async () => {
      const status = await NotificationService.getPermissionStatus();
      if (status === 'granted') {
        NotificationService.scheduleNotifications(authUser.id);
        return;
      }
      if (status === 'undetermined') {
        appAlert(
          'Stay on track with gentle reminders?',
          'Optional meal prompts, a daily logging nudge, a weekly summary, and target tips when your weight or goals change. No ads.',
          [
            { text: 'Not now', style: 'cancel' },
            {
              text: 'Allow',
              onPress: () => {
                NotificationService.requestPermissions().then((granted) => {
                  if (granted && authUser) {
                    NotificationService.scheduleNotifications(authUser.id);
                  }
                });
              },
            },
          ]
        );
        return;
      }
    };
    initNotifications();
  }, [authUser]);

  // On-device daily logs are keyed by user; sync before paint so first tab reads the right store.
  useLayoutEffect(() => {
    setDailyLogUserContext(authUser?.id ?? null);
  }, [authUser?.id]);

  const lastDailyLogSyncAtRef = React.useRef(0);
  const refreshDailyLogsFromServer = React.useCallback(async () => {
    if (!authUser?.id) return;
    lastDailyLogSyncAtRef.current = Date.now();
    try {
      const { DailyLogService } = await import('../services/dailyLogService');
      await DailyLogService.syncFromRemote();
    } catch {
      /* logged inside service */
    } finally {
      setRefreshTrigger((t) => t + 1);
    }
  }, [authUser?.id]);

  useEffect(() => {
    if (!authUser?.id) {
      void DailyLogRemoteSync.flushQueue();
      void WeightLogRemoteSync.flushQueue();
      void SleepLogRemoteSync.flushQueue();
      void StepLogRemoteSync.flushQueue();
      return;
    }
    void refreshDailyLogsFromServer();
  }, [authUser?.id, refreshDailyLogsFromServer]);

  // Show "What's new" once after the app updates with a new changelog entry.
  useEffect(() => {
    if (!authUser?.id || !user) return;
    let cancelled = false;
    void hasUnseenWhatsNew().then((unseen) => { if (!cancelled && unseen) setShowWhatsNew(true); });
    return () => { cancelled = true; };
  }, [authUser?.id, user]);

  useEffect(() => {
    if (!authUser?.id) return;
    // Re-evaluate the "haven't logged" reminder whenever logs change (logging food cancels it).
    void NotificationService.armMissedMealReminder(authUser.id);
    // Continuously monitor real vs set TDEE from logs + weight trend.
    void NotificationService.maybeNotifyTdeeCalibration(authUser.id);
    const t = setTimeout(() => {
      void MacroSuggestionService.maybeSchedule(authUser.id);
    }, 3500);
    return () => clearTimeout(t);
  }, [authUser?.id, refreshTrigger]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !authUser?.id) return;
      const now = Date.now();
      if (now - lastDailyLogSyncAtRef.current < 45_000) return;
      lastDailyLogSyncAtRef.current = now;
      void refreshDailyLogsFromServer();
    });
    return () => sub.remove();
  }, [authUser?.id, refreshDailyLogsFromServer]);

  /** Mirror non-excluded local pushes (weekly recap, payment, etc.) into the Supabase inbox. Skips meal + daily tracking reminders. */
  useEffect(() => {
    if (Platform.OS === 'web' || !authUser?.id) return;
    const mirror = (n: Notifications.Notification) => {
      const d = n.request.content.data as { type?: string } | undefined;
      const t = d?.type;
      if (t && !InboxService.shouldMirrorNotifType(t)) return;
      const title = n.request.content.title ?? 'CaloriesDekho update';
      const body = n.request.content.body ?? '';
      const notifType = typeof t === 'string' && t.length > 0 ? t : 'unknown';
      const dayKey = toLocalCalendarDate();
      const nativeId = n.request.identifier;
      const dedupeKey =
        nativeId && nativeId.length > 0
          ? `native:${nativeId}`
          : notifType === 'weekly_progress_summary'
            ? `weekly_progress_summary-${dayKey}`
            : undefined;
      void InboxService.mirrorPushFromDevice(authUser.id, { title, body, notifType, dedupeKey });
    };
    const sub1 = Notifications.addNotificationReceivedListener(mirror);
    const sub2 = Notifications.addNotificationResponseReceivedListener((r) => mirror(r.notification));
    return () => {
      sub1.remove();
      sub2.remove();
    };
  }, [authUser?.id]);

  useEffect(() => {
    void setFirebaseUserId(authUser?.id ?? null);
  }, [authUser?.id]);

  useEffect(() => {
    if (!authUser) {
      setUser(null);
      setHasTriedLoading(true);
      return;
    }
    // IMPORTANT: depend on `user?.id`, not `user`. New object references fire every tab save and were re-triggering this effect.
    if (hasInitialProfile) {
      const profile = userRef.current;
      if (!profile) return;

      setHasTriedLoading(true);
      setIsProfileLoading(false);
      let cancelled = false;
      void (async () => {
        const p = userRef.current;
        if (!p || p.id !== profile.id) return;
        if (p.isDev) {
          try {
            await ScreenCapture.allowScreenCaptureAsync();
          } catch (error) {
            logger.error('Error allowing screen capture:', error);
          }
        } else {
          try {
            await ScreenCapture.preventScreenCaptureAsync();
          } catch (error) {
            logger.error('Error preventing screen capture:', error);
          }
        }
        if (cancelled) return;
      })();
      return () => {
        cancelled = true;
      };
    }
    let isMounted = true;
    setIsProfileLoading(true);

    const loadProfile = async () => {
      try {
        const { user: profile, needsOnboarding } = await fetchUserProfileWithNeedsOnboarding(authUser.id);
        if (!isMounted) return;
        setUser(profile);

        if (profile?.isDev) {
          try {
            await ScreenCapture.allowScreenCaptureAsync();
          } catch (error) {
            logger.error('Error allowing screen capture:', error);
          }
        } else {
          try {
            await ScreenCapture.preventScreenCaptureAsync();
          } catch (error) {
            logger.error('Error preventing screen capture:', error);
          }
        }

        if (needsOnboarding) {
          setShowMeasurements(true);
        }

      } catch (error) {
        logger.error('Failed to load profile:', error);
        if (isMounted) {
          const formatted = formatAppError(error, 'MainScreen.loadProfile');
          reportIssue(formatted.refCode, formatted.detail, error instanceof Error ? error : new Error(String(error)));
          appAlert(
            "Profile couldn't load",
            `We couldn't load your profile right now. Please check your connection and try again.\n\nRef: ${formatted.refCode}`
          );
        }
        try {
          await ScreenCapture.preventScreenCaptureAsync();
        } catch (screenError) {
          logger.error('Error preventing screen capture:', screenError);
        }
      } finally {
        if (isMounted) {
          setIsProfileLoading(false);
          setHasTriedLoading(true);
        }
      }
    };

    void loadProfile();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally omit `user`; use `user?.id` + userRef to avoid loops
  }, [authUser, authUser?.id, hasInitialProfile, user?.id]);

  const handleUserUpdate = async (updatedUser: User) => {
    if (!authUser) {
      throw new Error('No authenticated user found.');
    }

    const payload: User = {
      ...updatedUser,
      id: authUser.id,
      email: authUser.email ?? updatedUser.email,
    };

    const savedProfile = await upsertUserProfile(payload);
    setUser(savedProfile);
    // Update Zustand store synchronously so all consumers see new data immediately
    storeSetUser(savedProfile as import('../store/profileStore').ProfileUser);

  };

  const handleMeasurementsComplete = async (measurements: any) => {
    if (!user) return;

    const updatedUser = {
      ...user,
      ...measurements,
    };

    await handleUserUpdate(updatedUser);
    setShowMeasurements(false);
  };

  const handleMeasurementsSkip = () => {
    setShowMeasurements(false);
  };

  const handleSignOut = async () => {
    const { error } = await signOut();
    if (error) {
      throw error;
    }
    setUser(null);
    setActiveTab('daily');
  };

  const handleFoodAdded = (loggedDate?: string) => {
    // Stay on the current tab after logging. Point the Daily tab at the logged
    // date and refresh it in the background so the entry is there when the user
    // navigates to it themselves.
    setSelectedLogDate(loggedDate ?? toLocalCalendarDate());
    setRefreshTrigger(prev => prev + 1);
  };

  const handleNavigateToAdd = (intent: AddTabIntent) => {
    setAddIntent(intent);
    if (intent.date) {
      setSelectedLogDate(intent.date);
    }
    setActiveTab('add');
  };

  const handleIntentHandled = () => {
    setAddIntent(null);
  };

  useEffect(() => {
    tabFade.setValue(0.92);
    Animated.timing(tabFade, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [activeTab, tabFade]);

  const tabFallback = (tab: TabSkeletonId) => <TabSkeletonFallback tab={tab} />;

  const renderMountedTabs = () => {
    if (!user) return null;

    return (
      <>
        {visitedTabs.has('daily') ? (
          <TabPane visible={activeTab === 'daily'}>
            <DailyTab
              user={user}
              selectedDate={selectedLogDate}
              onSelectedDateChange={setSelectedLogDate}
              onNavigateToAdd={handleNavigateToAdd}
              onUserUpdate={handleUserUpdate}
              refreshTrigger={refreshTrigger}
              resetSignal={tabReset.daily ?? 0}
              onNutritionChanged={() => setRefreshTrigger((t) => t + 1)}
            />
          </TabPane>
        ) : null}
        {visitedTabs.has('progress') ? (
          <TabPane visible={activeTab === 'progress'}>
            <Suspense fallback={tabFallback('progress')}>
              <LazyProgressTab user={user} refreshTrigger={refreshTrigger} resetSignal={tabReset.progress ?? 0} />
            </Suspense>
          </TabPane>
        ) : null}
        {visitedTabs.has('add') ? (
          <TabPane visible={activeTab === 'add'}>
            <Suspense fallback={tabFallback('add')}>
              <LazyAddTab
                user={user}
                onFoodAdded={handleFoodAdded}
                intent={addIntent}
                onIntentHandled={handleIntentHandled}
                resetSignal={tabReset.add ?? 0}
              />
            </Suspense>
          </TabPane>
        ) : null}
        {visitedTabs.has('community') ? (
          <TabPane visible={activeTab === 'community'}>
            <Suspense fallback={tabFallback('community')}>
              <LazyCommunityTab inboxRealtimeSignal={inboxRealtimeSignal} />
            </Suspense>
          </TabPane>
        ) : null}
        {visitedTabs.has('account') ? (
          <TabPane visible={activeTab === 'account'}>
            <Suspense fallback={tabFallback('account')}>
              <LazyAccountTab
                user={user}
                onUserUpdate={handleUserUpdate}
                onSignOut={handleSignOut}
                onOpenStreakCelebration={openStreakCelebration}
                onDataCleared={() => setRefreshTrigger((t) => t + 1)}
              />
            </Suspense>
          </TabPane>
        ) : null}
      </>
    );
  };

  if (isProfileLoading && !user) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <TabSkeletonFallback tab="daily" />
      </SafeAreaView>
    );
  }

  if (authUser && (!user && hasTriedLoading) || showMeasurements) {
    return (
      <OnboardingNavigator
        onComplete={async (userId, savedUser) => {
          if (savedUser) {
            setUser(savedUser);
          } else {
            const { user: profile } = await fetchUserProfileWithNeedsOnboarding(userId);
            setUser(profile);
          }
          setShowMeasurements(false);
        }}
      />
    );
  }


  if (authUser && !user) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <TabSkeletonFallback tab="daily" />
      </SafeAreaView>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <SafeAreaView style={commonStyles.wrapper} edges={['top']}>
      <Animated.View
        style={[
          commonStyles.content,
          { flex: 1, position: 'relative', opacity: tabFade, transform: [{ scale: tabFade }] },
        ]}
      >
        {renderMountedTabs()}
      </Animated.View>
      <TabBar activeTab={activeTab} onTabPress={handleTabPress} inboxRealtimeSignal={inboxRealtimeSignal} />

      <StreakCelebrationModal
        visible={streakVisible}
        loading={streakLoading}
        snapshot={streakSnapshot}
        onDismiss={dismissStreakCelebration}
      />

      <WhatsNewSheet
        visible={showWhatsNew}
        onClose={() => { setShowWhatsNew(false); void markWhatsNewSeen(); }}
      />
    </SafeAreaView>
  );
}

export default function App() {
  React.useEffect(() => registerGlobalErrorHandlers(), []);

  React.useEffect(() => {
    const stopConnectivity = startConnectivityMonitoring();
    const stopSync = initSyncCoordinator();
    return () => {
      stopConnectivity();
      stopSync();
    };
  }, []);

  React.useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void import('../services/analyticsService')
        .then(({ AnalyticsService }) => AnalyticsService.flushLocalQueue())
        .catch(() => {});
      void import('../services/syncCoordinator')
        .then(({ runFullSync }) => runFullSync())
        .catch(() => {});
    });
    return () => sub.remove();
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppAlertProvider>
          <ToastProvider>
            <RootErrorOverlay />
            <AuthProvider>
              <RootGate renderMain={(initialProfile) => <MainScreen initialProfile={initialProfile} />} />
            </AuthProvider>
          </ToastProvider>
        </AppAlertProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
