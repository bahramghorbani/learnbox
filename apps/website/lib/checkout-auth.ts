import { Pool } from 'pg';

import { requireVerifiedDatabaseTls } from '../../api/dist/database/migration-runner.js';
import { readCheckoutSession, type CheckoutSession } from './checkout-session';
import { isSessionBlocked } from './session-revocation';

export async function authenticateCheckout(request: Request): Promise<CheckoutSession | null> {
  const session = readCheckoutSession(request);
  if (!session) return null;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;

  const pool = new Pool({ connectionString: requireVerifiedDatabaseTls(databaseUrl), max: 1 });
  try {
    return (await isSessionBlocked(pool, session)) ? null : session;
  } catch {
    return null;
  } finally {
    await pool.end();
  }
}
