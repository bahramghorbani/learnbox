import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ verify: vi.fn(), query: vi.fn() }));
vi.mock('pg', () => ({
  Pool: class {
    query = mocks.query;
    end = vi.fn();
  },
}));
vi.mock('../lib/store-purchase', () => ({ verifyPurchase: mocks.verify }));
vi.mock('../lib/zarinpal-config', () => ({
  zarinpalProviderFromEnvironment: () => ({ provider: {} }),
}));
import { GET } from '../app/api/store/purchase/callback/route';

function callback(host: string) {
  return new Request(`https://${host}/api/store/purchase/callback?Authority=A123&Status=OK`, {
    headers: { host },
  });
}
describe('subscription callback host return', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('LEARNBOX_PUBLIC_APP_ORIGIN', 'https://app.learnboxapp.com');
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:fake@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.verify.mockResolvedValue({ status: 'verified', purchaseId: 'synthetic-id' });
    mocks.query.mockResolvedValue({ rows: [{ subscription_price_version_id: 'price-id' }] });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('keeps permanent packs on the learner host, even with checkout configured', async () => {
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    mocks.query.mockResolvedValue({ rows: [{ subscription_price_version_id: null }] });
    const result = await GET(callback('checkout.learnboxapp.com'));
    expect(result.headers.get('location')).toBe(
      'https://app.learnboxapp.com/?purchase=synthetic-id',
    );
    expect(mocks.verify).toHaveBeenCalledOnce();
  });

  it('returns subscriptions to checkout only on the configured host', async () => {
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    const result = await GET(callback('checkout.learnboxapp.com'));
    expect(result.headers.get('location')).toBe(
      'https://checkout.learnboxapp.com/checkout/result?purchase=synthetic-id',
    );
    expect(result.headers.get('referrer-policy')).toBe('no-referrer');
    expect((await GET(callback('app.learnboxapp.com'))).headers.get('location')).toBe(
      'https://app.learnboxapp.com/?purchase=synthetic-id',
    );
  });

  it('without checkout origin never sends a callback to checkout', async () => {
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', '');
    expect((await GET(callback('checkout.learnboxapp.com'))).headers.get('location')).toBe(
      'https://app.learnboxapp.com/?purchase=synthetic-id',
    );
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
