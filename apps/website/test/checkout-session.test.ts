import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  checkoutSessionCookieName,
  createCheckoutSession,
  readCheckoutSession,
  serializeCheckoutSessionCookie,
} from '../lib/checkout-session';
import { createLearnerSession, readLearnerSession } from '../lib/server-session';
import { POST as requestOtp } from '../app/api/checkout/auth/otp/request/route';
import { POST as verifyOtp } from '../app/api/checkout/auth/otp/verify/route';

const checkoutSecret = 'checkout-session-secret-at-least-32-chars';
const learnerSecret = 'learner-session-secret-at-least-32-chars-xx';
const t0 = Date.UTC(2026, 11, 3, 12, 0, 0);

function request(cookie?: string) {
  return new Request('https://checkout.learnboxapp.com/api/checkout/session', {
    headers: cookie ? { cookie } : {},
  });
}

describe('checkout session isolation', () => {
  beforeEach(() => {
    process.env.LEARNBOX_CHECKOUT_SESSION_SECRET = checkoutSecret;
    process.env.LEARNBOX_SESSION_SECRET = learnerSecret;
  });

  afterEach(() => {
    delete process.env.LEARNBOX_CHECKOUT_SESSION_SECRET;
    delete process.env.LEARNBOX_SESSION_SECRET;
  });

  it('issues a host-only checkout cookie with an independently signed checkout token', () => {
    const token = createCheckoutSession('checkout-user', t0);
    const session = readCheckoutSession(request(`${checkoutSessionCookieName}=${token}`), t0);
    const cookie = serializeCheckoutSessionCookie(token);

    expect(session?.subject).toBe('checkout-user');
    expect(cookie).toContain(`${checkoutSessionCookieName}=${token}; Path=/;`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain('Domain=');
  });

  it('rejects a learner token even when it is copied into the checkout cookie name', () => {
    const learnerToken = createLearnerSession('learner-user', t0);

    expect(
      readCheckoutSession(request(`${checkoutSessionCookieName}=${learnerToken}`), t0),
    ).toBeNull();
  });

  it('rejects a checkout token when it is copied into the learner cookie name', () => {
    const token = createCheckoutSession('checkout-user', t0);

    expect(readLearnerSession(request(`learnbox_alpha_session=${token}`), t0)).toBeNull();
  });

  it.each([requestOtp, verifyOtp])(
    'rejects an untrusted host before OTP configuration',
    async (handler) => {
      const previous = process.env.LEARNBOX_CHECKOUT_ORIGIN;
      process.env.LEARNBOX_CHECKOUT_ORIGIN = 'https://checkout.learnboxapp.com';
      try {
        const response = await handler(
          new Request('https://app.learnboxapp.com/api/checkout/auth/otp/request', {
            method: 'POST',
            headers: {
              host: 'app.learnboxapp.com',
              origin: 'https://app.learnboxapp.com',
              'content-type': 'application/json',
            },
            body: '{}',
          }),
        );
        expect(response.status).toBe(404);
      } finally {
        if (previous === undefined) delete process.env.LEARNBOX_CHECKOUT_ORIGIN;
        else process.env.LEARNBOX_CHECKOUT_ORIGIN = previous;
      }
    },
  );

  it('rejects a token after its inactivity window', () => {
    const token = createCheckoutSession('checkout-user', t0);
    const fifteenDays = t0 + 15 * 24 * 60 * 60 * 1000;

    expect(
      readCheckoutSession(request(`${checkoutSessionCookieName}=${token}`), fifteenDays),
    ).toBeNull();
  });
});
