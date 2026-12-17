import { Pool } from 'pg';
import { authenticateLearner } from '../../../../lib/learner-auth';
import { guardMutation } from '../../../../lib/mutation-guard';
import { claimCompletionOffer, dismissCompletionOffer } from '../../../../lib/completion-offer';
import { requireVerifiedDatabaseTls } from '../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

/** A successful response is an atomic impression claim, not a speculative eligibility read. */
export async function POST(request: Request): Promise<Response> {
  const rejected = guardMutation(request, { method: 'POST' });
  if (rejected) return rejected;
  const session = await authenticateLearner(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  if (process.env.WEB_LEARNER_STATE_ENABLED !== 'true' || !process.env.DATABASE_URL)
    return Response.json({ offered: false }, { headers });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || !['claim', 'dismiss'].includes(body.action))
    return Response.json({ error: 'invalid_action' }, { status: 400, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 1,
  });
  try {
    if (body.action === 'dismiss') {
      await dismissCompletionOffer(pool, session.subject);
      return Response.json({ offered: false }, { headers });
    }
    const checkoutUrl = await claimCompletionOffer(pool, session.subject);
    return Response.json(checkoutUrl ? { offered: true, checkoutUrl } : { offered: false }, {
      headers,
    });
  } catch {
    // The offer must fail closed; review completion and the free pack remain untouched.
    return Response.json({ offered: false }, { headers });
  } finally {
    await pool.end();
  }
}
