import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pool: vi.fn(),
  create: vi.fn(),
  otp: vi.fn(),
  provider: vi.fn(),
}));
vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      mocks.pool();
    }
    end = vi.fn();
    query = vi.fn().mockResolvedValue({ rows: [{ blocked: false }] });
  },
}));
vi.mock('../lib/store-subscription', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createSubscriptionPurchase: mocks.create,
}));
vi.mock('../lib/otp-runtime', () => ({ otpHttpDependenciesFromEnvironment: mocks.otp }));
vi.mock('../lib/zarinpal-config', () => ({ zarinpalProviderFromEnvironment: mocks.provider }));

import { POST as purchase } from '../app/api/checkout/subscriptions/purchase/route';
import { POST as otpRequest } from '../app/api/checkout/auth/otp/request/route';
import { createLearnerSession } from '../lib/server-session';
import { checkoutSessionCookieName, createCheckoutSession } from '../lib/checkout-session';

const checkout = 'https://checkout.learnboxapp.com';
const body = JSON.stringify({ durationDays: 180, priceVersionId: 'quote' });

function post(path: string, init: { host?: string; origin?: string; cookie?: string } = {}) {
  return new Request(`${checkout}${path}`, {
    method: 'POST',
    headers: {
      host: init.host ?? 'checkout.learnboxapp.com',
      origin: init.origin ?? checkout,
      'content-type': 'application/json',
      ...(init.cookie ? { cookie: init.cookie } : {}),
    },
    body,
  });
}

describe('isolated checkout boundary (real guards, flags on)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.provider.mockReturnValue({ provider: {}, config: { sandbox: true } });
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', checkout);
    vi.stubEnv('LEARNBOX_PUBLIC_APP_ORIGIN', 'https://app.learnboxapp.com');
    vi.stubEnv('LEARNBOX_SESSION_SECRET', 'learner-session-secret-at-least-32-chars-xx');
    vi.stubEnv('LEARNBOX_CHECKOUT_SESSION_SECRET', 'checkout-session-secret-at-least-32-chars');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:***@database.invalid/synthetic?sslmode=verify-full',
    );
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['learner host header', { host: 'app.learnboxapp.com' }],
    ['learner origin', { origin: 'https://app.learnboxapp.com' }],
  ])('rejects %s before authentication, pool or order creation', async (_name, init) => {
    const response = await purchase(post('/api/checkout/subscriptions/purchase', init));
    expect([403, 404]).toContain(response.status);
    expect(mocks.pool).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('a valid learner cookie cannot authorize checkout purchase', async () => {
    const cookie = `learnbox_alpha_session=${createLearnerSession('learner-user')}`;
    const response = await purchase(post('/api/checkout/subscriptions/purchase', { cookie }));
    expect(response.status).toBe(401);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('a learner token copied into the checkout cookie name is refused', async () => {
    const cookie = `${checkoutSessionCookieName}=${createLearnerSession('learner-user')}`;
    const response = await purchase(post('/api/checkout/subscriptions/purchase', { cookie }));
    expect(response.status).toBe(401);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('accepts a valid isolated checkout session once the trusted host interlock is open', async () => {
    mocks.create.mockResolvedValue({
      status: 'created',
      authority: 'https://payment.zarinpal.com/start/x',
    });
    const cookie = `${checkoutSessionCookieName}=${createCheckoutSession('checkout-user')}`;
    const response = await purchase(post('/api/checkout/subscriptions/purchase', { cookie }));
    expect(response.status).toBe(200);
    expect(mocks.create).toHaveBeenCalledOnce();
  });

  it('checkout OTP rejects the learner host before building OTP dependencies', async () => {
    const response = await otpRequest(
      post('/api/checkout/auth/otp/request', { host: 'app.learnboxapp.com' }),
    );
    expect(response.status).toBe(404);
    expect(mocks.otp).not.toHaveBeenCalled();
  });
});
