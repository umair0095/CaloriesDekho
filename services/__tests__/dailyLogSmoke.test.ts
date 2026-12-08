import { DailyLogService, setDailyLogUserContext } from '../dailyLogService';
import type { FoodEntry } from '../../types';

jest.mock('../dailyLogRemoteSync', () => ({
  DailyLogRemoteSync: {
    scheduleUpsert: jest.fn().mockResolvedValue(undefined),
    scheduleDelete: jest.fn().mockResolvedValue(undefined),
    flushQueue: jest.fn().mockResolvedValue(undefined),
    sessionMatchesUser: jest.fn().mockResolvedValue(true),
    fetchRemoteDailyLogs: jest.fn().mockResolvedValue([]),
    pushAllFoodEntriesBatch: jest.fn().mockResolvedValue(undefined),
  },
}));

const store = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (key: string) => store.get(key) ?? null,
  setItem: async (key: string, value: string) => {
    store.set(key, value);
  },
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

describe('daily log smoke', () => {
  beforeEach(() => {
    store.clear();
    setDailyLogUserContext('test-user-smoke');
  });
  afterEach(() => {
    setDailyLogUserContext(null);
  });

  it('adds and deletes a food entry', async () => {
    const today = new Date().toISOString().split('T')[0];
    const entryId = '11111111-1111-4111-8111-111111111111';
    const entry: FoodEntry = {
      id: entryId,
      foodId: 'f1',
      food: {
        id: 'f1',
        name: 'Test Food',
        description: '',
        category: '',
        tags: [],
        aliases: [],
        nutrition: { calories: 200, protein: 10, carbs: 20, fat: 5 },
      },
      amount: 100,
      meal: 'breakfast',
      date: today,
    };
    await DailyLogService.addFoodEntry(entry);
    const log = await DailyLogService.getLogForDate(today);
    expect(log?.entries.length).toBe(1);
    await DailyLogService.deleteFoodEntry(entryId, today);
    const after = await DailyLogService.getLogForDate(today);
    expect(after?.entries.length).toBe(0);
  });
});
