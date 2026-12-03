import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { absoluteSessionLifetimeSeconds, inactivityWindowSeconds } from './server-session';

export const checkoutSessionCookieName = '__Host-learnbox_checkout_session';
const tokenVersion = 'v1';

export type CheckoutSession = {
  subject: string;
  issuedAt: number;
  expiresAt: number;
  sessionId: string;
};

type SessionPayload = CheckoutSession & { scope: 'checkout' };

function checkoutSessionSecret() {
  const secret = process.env.LEARNBOX_CHECKOUT_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : undefined;
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

function cookieValue(request: Request) {
  const prefix = `${checkoutSessionCookieName}=`;
  return request.headers
    .get('cookie')
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix))
    ?.slice(prefix.length);
}

function validSubject(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,96}$/.test(value);
}

function validSessionId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(value);
}

function expiry(issuedAt: number, now: number) {
  return Math.min(issuedAt + absoluteSessionLifetimeSeconds, now + inactivityWindowSeconds);
}

function encode(payload: SessionPayload, secret: string) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signed = `${tokenVersion}.${encoded}`;
  return `${signed}.${sign(signed, secret)}`;
}

export function createCheckoutSession(subject: string, now = Date.now()) {
  if (!validSubject(subject)) throw new Error('Invalid checkout session subject.');
  const secret = checkoutSessionSecret();
  if (!secret) throw new Error('LEARNBOX_CHECKOUT_SESSION_SECRET is not configured.');
  const issuedAt = Math.floor(now / 1000);
  return encode(
    {
      subject,
      scope: 'checkout',
      issuedAt,
      expiresAt: expiry(issuedAt, issuedAt),
      sessionId: randomUUID(),
    },
    secret,
  );
}

export function readCheckoutSession(request: Request, now = Date.now()): CheckoutSession | null {
  const secret = checkoutSessionSecret();
  const token = cookieValue(request);
  if (!secret || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [version, encoded, signature] = parts;
  if (!version || !encoded || !signature || version !== tokenVersion) return null;
  const signed = `${version}.${encoded}`;
  const expected = Buffer.from(sign(signed, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionPayload;
    const current = Math.floor(now / 1000);
    if (
      payload.scope !== 'checkout' ||
      !validSubject(payload.subject) ||
      !validSessionId(payload.sessionId) ||
      typeof payload.issuedAt !== 'number' ||
      typeof payload.expiresAt !== 'number' ||
      payload.expiresAt <= current ||
      payload.issuedAt + absoluteSessionLifetimeSeconds <= current ||
      payload.issuedAt > current + 60
    )
      return null;
    return {
      subject: payload.subject,
      issuedAt: payload.issuedAt,
      expiresAt: payload.expiresAt,
      sessionId: payload.sessionId,
    };
  } catch {
    return null;
  }
}

export function renewCheckoutSession(session: CheckoutSession, now = Date.now()): string | null {
  const secret = checkoutSessionSecret();
  if (!secret) throw new Error('LEARNBOX_CHECKOUT_SESSION_SECRET is not configured.');
  const current = Math.floor(now / 1000);
  if (session.issuedAt + absoluteSessionLifetimeSeconds <= current) return null;
  const expiresAt = expiry(session.issuedAt, current);
  if (expiresAt <= session.expiresAt) return null;
  return encode({ ...session, scope: 'checkout', expiresAt }, secret);
}

export function checkoutSessionCookie(token: string, session?: CheckoutSession, now = Date.now()) {
  const maxAge = session
    ? Math.max(0, session.expiresAt - Math.floor(now / 1000))
    : inactivityWindowSeconds;
  return {
    name: checkoutSessionCookieName,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: true,
    path: '/',
    maxAge,
  };
}

export function serializeCheckoutSessionCookie(token: string) {
  const cookie = checkoutSessionCookie(token);
  return `${cookie.name}=${cookie.value}; Path=/; Max-Age=${cookie.maxAge}; HttpOnly; Secure; SameSite=Lax`;
}
