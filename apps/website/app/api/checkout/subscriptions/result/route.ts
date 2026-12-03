import { Pool } from 'pg';

import { authenticateCheckout } from '../../../../../lib/checkout-auth';
import { isCheckoutHost } from '../../../../../lib/checkout-boundary';
import { readPurchaseForLearner } from '../../../../../lib/store-purchase';
import { requireVerifiedDatabaseTls } from '../../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export async function GET(request: Request): Promise<Response> {
  if (!isCheckoutHost(request)) return new Response(null, { status: 404, headers });
  const session = await authenticateCheckout(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  if (process.env.WEB_LEARNER_STATE_ENABLED !== 'true' || !process.env.DATABASE_URL)
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!id) return Response.json({ error: 'invalidRequest' }, { status: 400, headers });

  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    // Ownership is enforced in SQL; do not re-check the gateway or expose permanent-pack receipts.
    const purchase = await readPurchaseForLearner(pool, session.subject, id);
    if (!purchase || purchase.packId !== null)
      return Response.json({ error: 'notFound' }, { status: 404, headers });
    return Response.json({ purchase }, { headers });
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  } finally {
    await pool.end();
  }
}
