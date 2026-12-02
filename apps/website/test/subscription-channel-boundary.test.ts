import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  create: vi.fn(),
  read: vi.fn(),
  provider: vi.fn(),
  end: vi.fn(),
  pool: vi.fn(),
}));
vi.mock('../lib/learner-auth', () => ({ authenticateLearner: mocks.auth }));
vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      mocks.pool();
    }
    end = mocks.end;
  },
}));
vi.mock('../lib/store-subscription', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createSubscriptionPurchase: mocks.create,
  readSubscriptionStore: mocks.read,
}));
vi.mock('../lib/zarinpal-config', () => ({ zarinpalProviderFromEnvironment: mocks.provider }));
import { GET } from '../app/api/store/subscriptions/route';
import { POST } from '../app/api/store/subscriptions/purchase/route';
import { subscriptionCheckoutChannelVerified } from '../lib/subscription-checkout-channel';
const user = '11111111-1111-4111-8111-111111111111';
const period = {
  startsAt: '2026-12-01T00:00:00Z',
  expiresAt: '2027-05-30T00:00:00Z',
  revokedAt: null,
  provider: 'zarinpal',
};
describe('real subscription channel release interlock (not mocked)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LEARNBOX_PUBLIC_APP_ORIGIN', 'https://app.learnboxapp.com');
    for (const name of [
      'WEB_LEARNER_STATE_ENABLED',
      'LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED',
      'LEARNBOX_SUBSCRIPTION_SALES_ENABLED',
    ])
      vi.stubEnv(name, 'true');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:***@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.auth.mockResolvedValue({ subject: user });
    mocks.read.mockResolvedValue({
      available: true,
      offers: [{ id: user, durationDays: 180, amountTomans: 550000 }],
      periods: [period],
      serverTime: '2026-12-02T00:00:00Z',
    });
    mocks.provider.mockReturnValue({
      provider: {},
      config: { sandbox: true, callbackOrigin: 'https://app.learnboxapp.com' },
    });
  });
  afterEach(() => vi.unstubAllEnvs());
  it.each(['', 'Android; wv', 'Myket', 'Bazaar', 'SibApp', 'Mozilla/5.0'])(
    'cannot initiate external billing with UA %s even with every sales flag enabled',
    async (userAgent) => {
      const request = new Request('https://app.learnboxapp.com/api/store/subscriptions/purchase', {
        method: 'POST',
        headers: {
          origin: 'https://app.learnboxapp.com',
          'content-type': 'application/json',
          'user-agent': userAgent,
          'x-learnbox-channel': 'web',
        },
        body: JSON.stringify({ durationDays: 180, priceVersionId: user, channel: 'web' }),
      });
      const response = await POST(request);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: 'subscriptionChannelUnverified' });
      expect(mocks.create).not.toHaveBeenCalled();
      expect(mocks.provider).not.toHaveBeenCalled();
      expect(mocks.pool).not.toHaveBeenCalled();
    },
  );
  it('does not advertise a purchasable offer but preserves existing access metadata', async () => {
    expect(subscriptionCheckoutChannelVerified()).toBe(false);
    const response = await GET(new Request('https://app.learnboxapp.com/api/store/subscriptions'));
    expect(await response.json()).toMatchObject({
      available: false,
      offers: [],
      periods: [period],
    });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
});
