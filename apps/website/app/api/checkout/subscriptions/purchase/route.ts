import { Pool } from 'pg';

import { authenticateCheckout } from '../../../../../lib/checkout-auth';
import { guardCheckoutMutation } from '../../../../../lib/checkout-boundary';
import { subscriptionCheckoutChannelVerified } from '../../../../../lib/subscription-checkout-channel';
import {
  createSubscriptionPurchase,
  subscriptionSalesEnabled,
} from '../../../../../lib/store-subscription';
import { zarinpalProviderFromEnvironment } from '../../../../../lib/zarinpal-config';
import { requireVerifiedDatabaseTls } from '../../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export async function POST(request: Request): Promise<Response> {
  const rejected = guardCheckoutMutation(request);
  if (rejected) return rejected;
  const session = await authenticateCheckout(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  if (
    !subscriptionSalesEnabled() ||
    process.env.WEB_LEARNER_STATE_ENABLED !== 'true' ||
    !process.env.DATABASE_URL
  )
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  if (!subscriptionCheckoutChannelVerified())
    return Response.json({ error: 'subscriptionChannelUnverified' }, { status: 503, headers });
  const zarinpal = zarinpalProviderFromEnvironment(process.env);
  if (!zarinpal) return Response.json({ error: 'paymentUnavailable' }, { status: 503, headers });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalidRequest' }, { status: 400, headers });
  }
  if (
    !body ||
    typeof body !== 'object' ||
    !('durationDays' in body) ||
    !('priceVersionId' in body) ||
    typeof body.durationDays !== 'number' ||
    ![180, 365].includes(body.durationDays) ||
    typeof body.priceVersionId !== 'string'
  )
    return Response.json({ error: 'invalidRequest' }, { status: 400, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    const result = await createSubscriptionPurchase(
      {
        pool,
        provider: zarinpal.provider,
        callbackOrigin: process.env.LEARNBOX_CHECKOUT_ORIGIN
          ? new URL(process.env.LEARNBOX_CHECKOUT_ORIGIN).origin
          : zarinpal.config.callbackOrigin,
        sandbox: zarinpal.config.sandbox,
      },
      {
        userId: session.subject,
        durationDays: body.durationDays,
        priceVersionId: body.priceVersionId,
      },
    );
    if (result.status === 'created') return Response.json(result, { headers });
    if (result.status === 'denied')
      return Response.json(
        { error: result.reason },
        { status: result.reason === 'unavailable' ? 404 : 409, headers },
      );
    return Response.json({ error: 'paymentUnavailable' }, { status: 502, headers });
  } catch {
    return Response.json({ error: 'paymentUnavailable' }, { status: 503, headers });
  } finally {
    await pool.end();
  }
}
