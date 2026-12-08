import { AnalyticsService } from '../analyticsService';
import { OfflineActionQueueService } from '../offlineActionQueueService';

const store = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (key: string) => store.get(key) ?? null,
  setItem: async (key: string, value: string) => {
    store.set(key, value);
  },
}));

describe('analytics and offline queue smoke', () => {
  beforeEach(() => {
    store.clear();
  });

  it('tracks analytics events', async () => {
    await AnalyticsService.track('intro_screen_view', { index: 0 });
    await AnalyticsService.track('auth_sign_in');
    const raw = store.get('analytics_events_v1');
    expect(raw).toBeTruthy();
    const events = JSON.parse(raw || '[]');
    expect(events.length).toBe(2);
    expect(events[0].name).toBe('intro_screen_view');
  });

  it('queues and flushes actions', async () => {
    const handled: string[] = [];
    await OfflineActionQueueService.enqueue('x', { a: 1 });
    await OfflineActionQueueService.enqueue('y', { b: 2 });
    await OfflineActionQueueService.flush(async (action) => {
      handled.push(action.type);
    });
    expect(handled).toEqual(['x', 'y']);
    const raw = store.get('offline_action_queue_v1');
    const remaining = JSON.parse(raw || '[]');
    expect(remaining.length).toBe(0);
  });
});
