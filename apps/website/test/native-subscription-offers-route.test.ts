import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), offers: vi.fn(), ready: vi.fn(), end: vi.fn() }));
vi.mock('../lib/learner-auth', () => ({ authenticateLearner: mocks.auth }));
vi.mock('../lib/store-native-subscription', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  nativeSubscriptionLaunchReady: mocks.ready,
  readNativeSubscriptionOffers: mocks.offers,
}));
vi.mock('../lib/store-iab-purchase', () => ({
  iabStores: {
    bazaar: { provider: 'cafe_bazaar', verifierFromEnvironment: () => ({}) },
    sibapp: { provider: 'sibapp', verifierFromEnvironment: () => ({}) },
    myket: { provider: 'myket', verifierFromEnvironment: () => ({}) },
  },
}));
vi.mock('pg', () => ({
  Pool: class {
    end = mocks.end;
  },
}));
import { GET } from '../app/api/store/subscriptions/native/[store]/route';

const request = new Request('https://app.invalid/api/store/subscriptions/native/bazaar');
const route = (store: string) => GET(request, { params: Promise.resolve({ store }) });
describe('native subscription offers boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:***@database.invalid/synthetic?sslmode=verify-full',
    );
    vi.stubEnv('LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    mocks.ready.mockReturnValue(true); // Protocol only; real gate remains unconditionally false.
    mocks.auth.mockResolvedValue({ subject: '11111111-1111-4111-8111-111111111111' });
    mocks.offers.mockResolvedValue([{ durationDays: 180, amountTomans: 550000 }]);
  });
  afterEach(() => vi.unstubAllEnvs());
  it('stays closed with real launch readiness off and default-off flags', async () => {
    mocks.ready.mockReturnValue(false);
    expect((await route('bazaar')).status).toBe(404);
    expect(mocks.auth).not.toHaveBeenCalled();
    vi.stubEnv('LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED', 'false');
    expect((await route('bazaar')).status).toBe(404);
    expect(mocks.offers).not.toHaveBeenCalled();
  });
  it('rejects unauthorized and Myket before reading catalog', async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await route('bazaar')).status).toBe(401);
    mocks.auth.mockResolvedValue({ subject: '11111111-1111-4111-8111-111111111111' });
    expect((await route('myket')).status).toBe(404);
    expect(mocks.offers).not.toHaveBeenCalled();
  });
  it('refuses the iOS SibApp channel until a bound restore exists', async () => {
    expect((await route('sibapp')).status).toBe(404);
    expect(mocks.offers).not.toHaveBeenCalled();
  });
  it('uses only the authenticated subject and approved store; no public cache', async () => {
    const response = await route('bazaar');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      offers: [{ durationDays: 180, amountTomans: 550000 }],
    });
    expect(mocks.offers).toHaveBeenCalledWith(
      expect.anything(),
      'cafe_bazaar',
      '11111111-1111-4111-8111-111111111111',
    );
  });
});
