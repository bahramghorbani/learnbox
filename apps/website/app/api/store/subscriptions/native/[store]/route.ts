import { Pool } from 'pg';
import { authenticateLearner } from '../../../../../../lib/learner-auth';
import { iabStores } from '../../../../../../lib/store-iab-purchase';
import {
  nativeSubscriptionEnabled,
  nativeSubscriptionLaunchReady,
  nativeSubscriptionProviderSupported,
  readNativeSubscriptionOffers,
} from '../../../../../../lib/store-native-subscription';
import { requireVerifiedDatabaseTls } from '../../../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ store: string }> },
): Promise<Response> {
  if (!nativeSubscriptionEnabled() || !nativeSubscriptionLaunchReady())
    return Response.json({ error: 'notFound' }, { status: 404, headers });
  const session = await authenticateLearner(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  const slug = (await params).store;
  const store = Object.hasOwn(iabStores, slug) ? iabStores[slug] : undefined;
  if (!store || store.provider === 'myket' || !nativeSubscriptionProviderSupported(store.provider))
    return Response.json({ error: 'notFound' }, { status: 404, headers });
  if (!store.verifierFromEnvironment() || !process.env.DATABASE_URL)
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    return Response.json(
      { offers: await readNativeSubscriptionOffers(pool, store.provider, session.subject) },
      { headers },
    );
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  } finally {
    await pool.end();
  }
}
