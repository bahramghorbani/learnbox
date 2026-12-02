import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  create: vi.fn(),
  read: vi.fn(),
  provider: vi.fn(),
  end: vi.fn(),
}));
// Tests below exercise the dormant protocol beyond the release interlock.
// The separate unmocked channel suite proves the actual release boundary.
vi.mock('../lib/subscription-checkout-channel', () => ({
  subscriptionCheckoutChannelVerified: () => true,
}));
vi.mock('../lib/learner-auth', () => ({ authenticateLearner: mocks.auth }));
vi.mock('pg', () => ({
  Pool: class {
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
const user = '11111111-1111-4111-8111-111111111111';
const quote = '22222222-2222-4222-8222-222222222222';
function request(
  body: unknown = { durationDays: 180, priceVersionId: quote },
  origin = 'https://subscription.invalid',
) {
  return new Request('https://subscription.invalid/api/store/subscriptions/purchase', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
describe('subscription HTTP boundaries (mock persistence; real mutation guard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LEARNBOX_PUBLIC_APP_ORIGIN', 'https://subscription.invalid');
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'true');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:fixture@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.auth.mockResolvedValue({ subject: user });
    mocks.provider.mockReturnValue({
      provider: {},
      config: { sandbox: true, callbackOrigin: 'https://subscription.invalid' },
    });
    mocks.read.mockResolvedValue({
      available: true,
      offers: [{ id: quote, durationDays: 180, amountTomans: 550000 }],
      periods: [],
      serverTime: '2026-12-02T00:00:00Z',
    });
    mocks.create.mockResolvedValue({
      status: 'created',
      purchaseId: quote,
      redirectUrl: 'https://sandbox.zarinpal.com/pg/StartPay/A123',
      amountTomans: 550000,
    });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('rejects hostile origins before authentication or checkout', async () => {
    expect((await POST(request({}, 'https://hostile.invalid'))).status).toBe(403);
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('rejects missing session for both endpoints and never queries subscription data', async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await GET(request())).status).toBe(401);
    expect((await POST(request())).status).toBe(401);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it.each(['false', 'TRUE', '1', ''])('requires exact sales=true, got %s', async (flag) => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', flag);
    expect((await POST(request())).status).toBe(503);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('only takes identity from session and never takes a client amount', async () => {
    const result = await POST(
      request({ durationDays: 180, priceVersionId: quote, userId: 'attacker', amountTomans: 1 }),
    );
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toBe('private, no-store');
    expect(mocks.create).toHaveBeenCalledWith(expect.anything(), {
      userId: user,
      durationDays: 180,
      priceVersionId: quote,
    });
  });
  it.each([
    null,
    {},
    { durationDays: 181, priceVersionId: quote },
    { durationDays: 180, priceVersionId: 3 },
  ])('rejects invalid quote input %j', async (body) => {
    expect((await POST(request(body))).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('a stale quote returns a conflict, not a redirected new price', async () => {
    mocks.create.mockResolvedValue({ status: 'denied', reason: 'price_changed' });
    const result = await POST(request());
    expect(result.status).toBe(409);
    expect(await result.json()).toEqual({ error: 'price_changed' });
  });
  it('metadata never advertises an unconfigured provider', async () => {
    mocks.provider.mockReturnValue(null);
    const result = await GET(request());
    expect(await result.json()).toMatchObject({ available: false, offers: [] });
    expect(result.headers.get('cache-control')).toBe('private, no-store');
  });
});
