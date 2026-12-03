import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ query: vi.fn(), pool: vi.fn() }));
vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      mocks.pool();
    }
    query = mocks.query;
    end = vi.fn();
  },
}));

import { GET } from '../app/api/checkout/subscriptions/result/route';
import { checkoutSessionCookieName, createCheckoutSession } from '../lib/checkout-session';
import { createLearnerSession } from '../lib/server-session';

const subject = '2efaf676-84e4-45b1-8a13-50735a8df2c8';
const id = '72c877d8-f87d-4d7d-a625-046776b57b32';
function request(host = 'checkout.learnboxapp.com', cookie = '') {
  return new Request(`https://${host}/api/checkout/subscriptions/result?id=${id}`, {
    headers: { host, cookie },
  });
}

describe('checkout subscription result ownership boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    vi.stubEnv('LEARNBOX_CHECKOUT_SESSION_SECRET', 'checkout-session-secret-at-least-32-chars');
    vi.stubEnv('LEARNBOX_SESSION_SECRET', 'learner-session-secret-at-least-32-chars-xx');
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv('DATABASE_URL', 'postgresql://synthetic:synthetic@database.invalid/synthetic');
    mocks.query.mockImplementation(async (sql: string, params?: string[]) => {
      if (sql.includes('AS blocked')) return { rows: [{ blocked: false }] };
      if (sql.includes('FROM purchase_events pe')) {
        expect(params).toEqual([subject, id]);
        return { rows: [] };
      }
      throw new Error('unexpected query');
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('refuses the learner host before constructing a pool', async () => {
    expect((await GET(request('app.learnboxapp.com'))).status).toBe(404);
    expect(mocks.pool).not.toHaveBeenCalled();
  });
  it('refuses learner-only cookie and copied learner token', async () => {
    const token = createLearnerSession(subject);
    expect((await GET(request(undefined, `learnbox_alpha_session=${token}`))).status).toBe(401);
    expect((await GET(request(undefined, `${checkoutSessionCookieName}=${token}`))).status).toBe(
      401,
    );
    expect(mocks.pool).not.toHaveBeenCalled();
  });
  it('returns 404 for another user’s purchase without provider access', async () => {
    const cookie = `${checkoutSessionCookieName}=${createCheckoutSession(subject)}`;
    expect((await GET(request(undefined, cookie))).status).toBe(404);
    expect(mocks.query).toHaveBeenCalledTimes(2);
    expect(mocks.query.mock.calls[1][1]).toEqual([subject, id]);
  });
  it('returns only an owned subscription receipt, never an owned permanent pack', async () => {
    const cookie = `${checkoutSessionCookieName}=${createCheckoutSession(subject)}`;
    const row = {
      id,
      pack_id: null,
      display_name: 'اشتراک همهٔ بسته‌ها',
      amount_tomans: 550000,
      status: 'verified',
      provider_reference: null,
      public_code: 'test',
      created_at: new Date(),
      verified_at: null,
    };
    // The real PostgreSQL fixture separately proves the row mapping and ownership predicate.
    mocks.query.mockImplementationOnce(async () => ({ rows: [{ blocked: false }] }));
    mocks.query.mockImplementationOnce(async () => ({ rows: [row] }));
    const result = await GET(request(undefined, cookie));
    expect(result.status).toBe(200);
    expect((await result.json()).purchase.packId).toBeNull();
    expect(result.headers.get('cache-control')).toContain('no-store');
    mocks.query.mockImplementationOnce(async () => ({ rows: [{ blocked: false }] }));
    mocks.query.mockImplementationOnce(async () => ({
      rows: [{ ...row, pack_id: 'permanent-pack' }],
    }));
    expect((await GET(request(undefined, cookie))).status).toBe(404);
  });
});
