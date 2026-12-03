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

import { GET } from '../app/api/checkout/auth/session/route';
import {
  checkoutSessionCookieName,
  createCheckoutSession,
  readCheckoutSession,
} from '../lib/checkout-session';
import { absoluteSessionLifetimeSeconds, inactivityWindowSeconds } from '../lib/server-session';

const start = Date.UTC(2026, 11, 3, 12);
function request(token?: string, host = 'checkout.learnboxapp.com') {
  return new Request('https://checkout.learnboxapp.com/api/checkout/auth/session', {
    headers: { host, ...(token ? { cookie: `${checkoutSessionCookieName}=${token}` } : {}) },
  });
}

describe('checkout session status and renewal', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(start);
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    vi.stubEnv('LEARNBOX_CHECKOUT_SESSION_SECRET', 'checkout-session-secret-at-least-32-chars');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:fake@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.query.mockResolvedValue({ rows: [{ blocked: false }] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('rejects wrong host and does not authenticate a missing checkout cookie', async () => {
    expect((await GET(request(undefined, 'app.learnboxapp.com'))).status).toBe(404);
    expect(mocks.pool).not.toHaveBeenCalled();
    expect(await (await GET(request())).json()).toEqual({ authenticated: false });
  });

  it('preserves id and issue time and caps renewal at the absolute lifetime', async () => {
    let token = createCheckoutSession('checkout-user');
    const initial = readCheckoutSession(request(token), start)!;
    for (const day of [13, 26]) {
      const now = start + day * 24 * 60 * 60 * 1000;
      vi.setSystemTime(now);
      const response = await GET(request(token));
      expect(await response.json()).toEqual({ authenticated: true });
      const cookie = response.headers.get('set-cookie')!;
      expect(cookie).toContain('HttpOnly; Secure; SameSite=Lax');
      token = cookie.split(';')[0].slice(`${checkoutSessionCookieName}=`.length);
      const session = readCheckoutSession(request(token), now)!;
      expect(session.sessionId).toBe(initial.sessionId);
      expect(session.issuedAt).toBe(initial.issuedAt);
      expect(session.expiresAt).toBeLessThanOrEqual(
        initial.issuedAt + absoluteSessionLifetimeSeconds,
      );
      expect(Number(/Max-Age=(\d+)/.exec(cookie)?.[1])).toBe(
        session.expiresAt - Math.floor(now / 1000),
      );
    }
    vi.setSystemTime(start + 29 * 24 * 60 * 60 * 1000);
    expect((await GET(request(token))).headers.get('set-cookie')).toBeNull();
    vi.setSystemTime(start + absoluteSessionLifetimeSeconds * 1000);
    expect(await (await GET(request(token))).json()).toEqual({ authenticated: false });
  });

  it('does not renew too early or a revoked checkout session', async () => {
    const token = createCheckoutSession('checkout-user');
    expect((await GET(request(token))).headers.get('set-cookie')).toBeNull();
    vi.setSystemTime(start + (inactivityWindowSeconds - 60) * 1000);
    mocks.query.mockResolvedValueOnce({ rows: [{ blocked: true }] });
    expect(await (await GET(request(token))).json()).toEqual({ authenticated: false });
  });
});
