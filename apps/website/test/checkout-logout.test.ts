import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ query: vi.fn(), end: vi.fn(), pool: vi.fn() }));
vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      mocks.pool();
    }
    query = mocks.query;
    end = mocks.end;
  },
}));

import { POST } from '../app/api/checkout/auth/logout/route';
import {
  checkoutSessionCookieName,
  createCheckoutSession,
  readCheckoutSession,
} from '../lib/checkout-session';

const origin = 'https://checkout.learnboxapp.com';
function request(cookie?: string, host = 'checkout.learnboxapp.com', requestOrigin = origin) {
  return new Request(`${origin}/api/checkout/auth/logout`, {
    method: 'POST',
    headers: {
      host,
      origin: requestOrigin,
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: '{}',
  });
}

describe('checkout logout', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', origin);
    vi.stubEnv('LEARNBOX_CHECKOUT_SESSION_SECRET', 'checkout-session-secret-at-least-32-chars');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:fake@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.query.mockResolvedValue({ rows: [] });
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['wrong host', 'app.learnboxapp.com', origin],
    ['foreign origin', 'checkout.learnboxapp.com', 'https://app.learnboxapp.com'],
  ])('rejects %s before revocation or clearing', async (_name, host, requestOrigin) => {
    const response = await POST(request(undefined, host, requestOrigin));
    expect([403, 404]).toContain(response.status);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(mocks.pool).not.toHaveBeenCalled();
  });

  it('clears an absent session repeatedly without database access', async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await POST(request());
      expect(response.status).toBe(204);
      expect(response.headers.get('set-cookie')).toContain(
        `${checkoutSessionCookieName}=; Path=/; Max-Age=0; HttpOnly; Secure;`,
      );
      expect(response.headers.get('set-cookie')).not.toContain('Domain=');
    }
    expect(mocks.pool).not.toHaveBeenCalled();
  });

  it('revokes the exact session id and is safe to repeat', async () => {
    const cookie = `${checkoutSessionCookieName}=${createCheckoutSession('checkout-user')}`;
    const session = readCheckoutSession(request(cookie));
    for (let attempt = 0; attempt < 2; attempt++)
      expect((await POST(request(cookie))).status).toBe(204);
    expect(mocks.query).toHaveBeenCalledTimes(2);
    expect(mocks.query.mock.calls[0][0]).toContain('ON CONFLICT (session_id) DO NOTHING');
    expect(mocks.query.mock.calls[0][1][0]).toBe(session?.sessionId);
    expect(mocks.query.mock.calls[0][1][1]).toBe(session?.subject);
  });

  it('clears the cookie but reports a failed revocation rather than claiming success', async () => {
    mocks.query.mockRejectedValueOnce(new Error('offline'));
    const response = await POST(
      request(`${checkoutSessionCookieName}=${createCheckoutSession('checkout-user')}`),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(mocks.end).toHaveBeenCalled();
  });
});
