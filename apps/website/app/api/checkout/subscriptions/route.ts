import { Pool } from 'pg';

import { authenticateCheckout } from '../../../../lib/checkout-auth';
import { isCheckoutHost } from '../../../../lib/checkout-boundary';
import { readSubscriptionStore } from '../../../../lib/store-subscription';
import { subscriptionCheckoutChannelVerified } from '../../../../lib/subscription-checkout-channel';
import { zarinpalProviderFromEnvironment } from '../../../../lib/zarinpal-config';
import { requireVerifiedDatabaseTls } from '../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export async function GET(request: Request): Promise<Response> {
  if (!isCheckoutHost(request)) return new Response(null, { status: 404 });
  const session = await authenticateCheckout(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  if (process.env.WEB_LEARNER_STATE_ENABLED !== 'true' || !process.env.DATABASE_URL)
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    const result = await readSubscriptionStore(pool, session.subject);
    const available =
      result.available &&
      subscriptionCheckoutChannelVerified() &&
      zarinpalProviderFromEnvironment(process.env) !== null;
    return Response.json(
      { ...result, available, offers: available ? result.offers : [] },
      { headers },
    );
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  } finally {
    await pool.end();
  }
}
