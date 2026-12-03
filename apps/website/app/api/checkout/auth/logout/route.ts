import { Pool } from 'pg';

import { guardCheckoutMutation } from '../../../../../lib/checkout-boundary';
import {
  checkoutSessionCookieName,
  readCheckoutSession,
} from '../../../../../lib/checkout-session';
import { revokeSession } from '../../../../../lib/session-revocation';
import { requireVerifiedDatabaseTls } from '../../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const rejected = guardCheckoutMutation(request);
  if (rejected) return rejected;

  const headers = {
    'set-cookie': `${checkoutSessionCookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
    'cache-control': 'private, no-store',
  };
  const session = readCheckoutSession(request);
  if (!session) return new Response(null, { status: 204, headers });
  const url = process.env.DATABASE_URL;
  if (!url) return Response.json({ error: 'revocation_failed' }, { status: 503, headers });

  try {
    const pool = new Pool({ connectionString: requireVerifiedDatabaseTls(url), max: 1 });
    try {
      await revokeSession(pool, session);
      return new Response(null, { status: 204, headers });
    } finally {
      await pool.end();
    }
  } catch {
    return Response.json({ error: 'revocation_failed' }, { status: 503, headers });
  }
}
