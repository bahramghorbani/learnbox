import { bazaarSubscriptionVerifierFromEnvironment } from '../../../../../../../lib/bazaar-iab';
import { sibappSubscriptionVerifierFromEnvironment } from '../../../../../../../lib/sibapp-iab';
import { Pool } from 'pg';
import { authenticateLearner } from '../../../../../../../lib/learner-auth';
import { guardMutation } from '../../../../../../../lib/mutation-guard';
import { iabStores } from '../../../../../../../lib/store-iab-purchase';
import {
  nativeSubscriptionEnabled,
  nativeSubscriptionLaunchReady,
  nativeSubscriptionProviderSupported,
  verifyNativeSubscription,
} from '../../../../../../../lib/store-native-subscription';
import { requireVerifiedDatabaseTls } from '../../../../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export async function POST(
  request: Request,
  { params }: { params: Promise<{ store: string }> },
): Promise<Response> {
  const rejected = guardMutation(request, { method: 'POST' });
  if (rejected) return rejected;
  if (!nativeSubscriptionEnabled() || !nativeSubscriptionLaunchReady())
    return Response.json({ error: 'notFound' }, { status: 404, headers });
  const session = await authenticateLearner(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  const slug = (await params).store;
  const store = Object.hasOwn(iabStores, slug) ? iabStores[slug] : undefined;
  if (!store || store.provider === 'myket' || !nativeSubscriptionProviderSupported(store.provider))
    return Response.json({ error: 'notFound' }, { status: 404, headers });
  const configured =
    store.provider === 'cafe_bazaar'
      ? bazaarSubscriptionVerifierFromEnvironment()
      : store.provider === 'sibapp'
        ? sibappSubscriptionVerifierFromEnvironment()
        : null;
  if (!configured || !process.env.DATABASE_URL)
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  let body: { sku?: unknown; purchaseToken?: unknown; developerPayload?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'invalidRequest' }, { status: 400, headers });
  }
  if (
    typeof body.sku !== 'string' ||
    typeof body.purchaseToken !== 'string' ||
    typeof body.developerPayload !== 'string' ||
    !body.sku ||
    !body.purchaseToken
  )
    return Response.json({ error: 'invalidRequest' }, { status: 400, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 2,
    connectionTimeoutMillis: 5000,
  });
  try {
    const status = await verifyNativeSubscription(pool, configured.verifier, {
      userId: session.subject,
      provider: store.provider,
      sku: body.sku,
      purchaseToken: body.purchaseToken,
      developerPayload: body.developerPayload,
    });
    return Response.json(
      { status },
      {
        status:
          status === 'verified' || status === 'already_processed' || status === 'refunded'
            ? 200
            : 409,
        headers,
      },
    );
  } finally {
    await pool.end();
  }
}
