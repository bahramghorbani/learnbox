import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), query: vi.fn(), end: vi.fn() }));
vi.mock('../lib/learner-auth', () => ({ authenticateLearner: mocks.auth }));
vi.mock('../lib/mutation-guard', () => ({ guardMutation: () => null }));
vi.mock('../lib/store-native-subscription', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  nativeSubscriptionLaunchReady: () => true, // Protocol only; real gate remains unconditionally false.
}));
vi.mock('../lib/store-iab-purchase', () => ({
  iabStores: {
    bazaar: { provider: 'cafe_bazaar', verifierFromEnvironment: () => ({}) },
    sibapp: { provider: 'sibapp', verifierFromEnvironment: () => ({}) },
  },
  createNativePurchaseBinding: async () => 'a'.repeat(64),
}));
vi.mock('pg', () => ({
  Pool: class {
    query = mocks.query;
    end = mocks.end;
  },
}));
import { POST as initiate } from '../app/api/store/subscriptions/native/[store]/initiate/route';
import { POST as verify } from '../app/api/store/subscriptions/native/[store]/verify/route';
import { initiateNativeSubscription } from '../lib/store-native-subscription';

const call = (handler: typeof initiate, store: string, body: unknown) =>
  handler(
    new Request(`https://app.invalid/api/store/subscriptions/native/${store}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ store }) },
  );
describe('native subscription initiate/verify refuse iOS SibApp', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('DATABASE_URL', 'postgresql://synthetic:***@database.invalid/s?sslmode=verify-full');
    vi.stubEnv('LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    mocks.auth.mockResolvedValue({ subject: '11111111-1111-4111-8111-111111111111' });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('404s sibapp before touching the database', async () => {
    expect((await call(initiate, 'sibapp', { durationDays: 365 })).status).toBe(404);
    expect(
      (await call(verify, 'sibapp', { sku: 's', purchaseToken: 't', developerPayload: 'p' }))
        .status,
    ).toBe(404);
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('lib initiate returns null for sibapp without querying; bazaar still queries', async () => {
    const pool = { query: mocks.query, connect: vi.fn() };
    mocks.query.mockResolvedValue({ rows: [] });
    expect(await initiateNativeSubscription(pool, 'u', 'sibapp', 365)).toBeNull();
    expect(mocks.query).not.toHaveBeenCalled();
    await initiateNativeSubscription(pool, 'u', 'cafe_bazaar', 365);
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
