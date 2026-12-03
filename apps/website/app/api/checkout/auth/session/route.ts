import { authenticateCheckout } from '../../../../../lib/checkout-auth';
import { isCheckoutHost } from '../../../../../lib/checkout-boundary';
import { checkoutSessionCookie, renewCheckoutSession } from '../../../../../lib/checkout-session';
import {
  absoluteSessionLifetimeSeconds,
  inactivityWindowSeconds,
} from '../../../../../lib/server-session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'private, no-store' };
const renewalThrottleSeconds = 24 * 60 * 60;

export async function GET(request: Request): Promise<Response> {
  if (!isCheckoutHost(request)) return new Response(null, { status: 404, headers });
  const session = await authenticateCheckout(request);
  if (!session) return Response.json({ authenticated: false }, { headers });

  const response = Response.json({ authenticated: true }, { headers });
  const now = Date.now();
  if (session.expiresAt - Math.floor(now / 1000) > inactivityWindowSeconds - renewalThrottleSeconds)
    return response;
  try {
    const token = renewCheckoutSession(session, now);
    if (token) {
      const renewed = checkoutSessionCookie(
        token,
        {
          ...session,
          expiresAt: Math.min(
            session.issuedAt + absoluteSessionLifetimeSeconds,
            Math.floor(now / 1000) + inactivityWindowSeconds,
          ),
        },
        now,
      );
      response.headers.set(
        'set-cookie',
        `${renewed.name}=${renewed.value}; Path=/; Max-Age=${renewed.maxAge}; HttpOnly; Secure; SameSite=Lax`,
      );
    }
  } catch {
    // A missing signing key cannot extend an otherwise authenticated session.
  }
  return response;
}
