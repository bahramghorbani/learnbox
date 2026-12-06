import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), read: vi.fn(), end: vi.fn(), provider: vi.fn() }));
vi.mock('../lib/learner-auth', () => ({ authenticateLearner: mocks.auth }));
vi.mock('pg', () => ({
  Pool: class {
    end = mocks.end;
  },
}));
vi.mock('../lib/store-subscription', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  readSubscriptionStore: mocks.read,
}));
vi.mock('../lib/subscription-checkout-channel', () => ({
  subscriptionCheckoutChannelVerified: () => true,
}));
vi.mock('../lib/zarinpal-config', () => ({ zarinpalProviderFromEnvironment: mocks.provider }));

import { GET } from '../app/api/store/subscriptions/route';
import { POST } from '../app/api/store/subscriptions/purchase/route';

const user = '11111111-1111-4111-8111-111111111111';
function request() {
  return new Request('https://app.learnboxapp.com/api/store/subscriptions/purchase', {
    method: 'POST',
    headers: { origin: 'https://app.learnboxapp.com', 'content-type': 'application/json' },
    body: JSON.stringify({ durationDays: 180 }),
  });
}

describe('legacy shared-origin subscription routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:***@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.provider.mockReturnValue({});
    mocks.auth.mockResolvedValue({ subject: user });
    mocks.read.mockResolvedValue({
      available: true,
      offers: [{ id: user, durationDays: 180, amountTomans: 550000 }],
      periods: [],
      serverTime: '2026-12-02T00:00:00Z',
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('preserves authenticated access metadata but never advertises an offer', async () => {
    const result = await GET(request());
    expect(await result.json()).toMatchObject({ available: false, offers: [], periods: [] });
    expect(result.headers.get('cache-control')).toBe('private, no-store');
  });

  it('never opens purchase from the shared learner origin before authentication or persistence', async () => {
    mocks.auth.mockResolvedValue(null);
    const result = await POST(request());
    expect(result.status).toBe(404);
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
  });
});
