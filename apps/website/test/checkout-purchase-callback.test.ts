import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('pg', () => ({
  Pool: class {
    end = vi.fn();
  },
}));
vi.mock('../lib/checkout-auth', () => ({
  authenticateCheckout: async () => ({ subject: 'synthetic-user' }),
}));
// Protocol-only: the real channel interlock remains false and is tested separately.
vi.mock('../lib/subscription-checkout-channel', () => ({
  subscriptionCheckoutChannelVerified: () => true,
}));
vi.mock('../lib/store-subscription', () => ({
  subscriptionSalesEnabled: () => true,
  createSubscriptionPurchase: mocks.create,
}));
vi.mock('../lib/zarinpal-config', () => ({
  zarinpalProviderFromEnvironment: () => ({
    provider: {},
    config: { callbackOrigin: 'https://app.learnboxapp.com', sandbox: true },
  }),
}));
import { POST } from '../app/api/checkout/subscriptions/purchase/route';

const checkout = 'https://checkout.learnboxapp.com';
describe('checkout purchase callback origin', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', checkout);
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:fake@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.create.mockResolvedValue({
      status: 'created',
      redirectUrl: 'https://sandbox.zarinpal.com/pg/StartPay/A',
    });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('only requests provider callback on the isolated checkout origin', async () => {
    const response = await POST(
      new Request(`${checkout}/api/checkout/subscriptions/purchase`, {
        method: 'POST',
        headers: {
          host: 'checkout.learnboxapp.com',
          origin: checkout,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ durationDays: 180, priceVersionId: 'synthetic-quote' }),
      }),
    );
    expect(response.status).toBe(200);
    expect(mocks.create.mock.calls[0][0].callbackOrigin).toBe(checkout);
  });
});
