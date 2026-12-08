/** Jest setup — mock native modules that use ESM in Node test runs. */
jest.mock('expo-crypto', () => ({
  randomUUID: () => '00000000-0000-4000-8000-000000000000',
  digestStringAsync: jest.fn(async () => 'mock-digest'),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));

jest.mock('./lib/observability/telemetry', () => ({
  persistErrorReport: jest.fn(async () => undefined),
  persistProductEvent: jest.fn(async () => undefined),
  reportError: jest.fn(),
  trackEvent: jest.fn(async () => undefined),
}));

jest.mock('./lib/observability/sentry', () => ({
  initSentry: jest.fn(),
  isSentryEnabled: jest.fn(() => false),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  Sentry: { wrap: (c: unknown) => c },
}));

jest.mock('./lib/observability/firebase', () => ({
  initFirebase: jest.fn(),
  isFirebaseAnalyticsReady: jest.fn(() => false),
  logFirebaseEvent: jest.fn(async () => undefined),
  setFirebaseUserId: jest.fn(async () => undefined),
}));

jest.mock('./lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(async () => ({ data: { user: null }, error: null })),
    },
    from: jest.fn(() => ({
      insert: jest.fn(() => ({ error: null })),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          maybeSingle: jest.fn(async () => ({ data: null, error: null })),
        })),
      })),
    })),
    rpc: jest.fn(async () => ({ data: null, error: null })),
  },
}));
