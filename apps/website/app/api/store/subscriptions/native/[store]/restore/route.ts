import { Pool } from 'pg';
import {
  sibappPurchaseListerFromEnvironment,
  sibappSubscriptionVerifierFromEnvironment,
} from '../../../../../../../lib/sibapp-iab';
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
const maxPurchases = 20;

/** SibApp restore: the learner's own verified phone -> SibApp purchase list -> the same per-purchase
 * verification as /verify (binding nonce, catalog SKU, validate+subscription). Nothing is trusted from the client. */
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
  if (!store || store.provider !== 'sibapp' || !nativeSubscriptionProviderSupported(store.provider))
    return Response.json({ error: 'notFound' }, { status: 404, headers });
  const configured = sibappSubscriptionVerifierFromEnvironment();
  const lister = sibappPurchaseListerFromEnvironment();
  if (!configured || !lister || !process.env.DATABASE_URL)
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 2,
    connectionTimeoutMillis: 5000,
  });
  try {
    const row = (
      await pool.query<{ phone_e164: string }>('SELECT phone_e164 FROM users WHERE id = $1::uuid', [
        session.subject,
      ])
    ).rows[0];
    const match = /^\+98(9\d{9})$/.exec(row?.phone_e164 ?? '');
    if (!match) return Response.json({ error: 'unavailable' }, { status: 409, headers });
    const purchases = await lister(`0${match[1]}`);
    if (!purchases) return Response.json({ error: 'unavailable' }, { status: 503, headers });
    const results: string[] = [];
    for (const purchase of purchases.slice(0, maxPurchases))
      results.push(
        await verifyNativeSubscription(pool, configured.verifier, {
          userId: session.subject,
          provider: 'sibapp',
          sku: purchase.packageId,
          purchaseToken: purchase.purchaseId,
          developerPayload: purchase.developerPayload,
        }),
      );
    return Response.json(
      { restored: results.filter((r) => r === 'verified').length, results },
      { headers },
    );
  } finally {
    await pool.end();
  }
}
