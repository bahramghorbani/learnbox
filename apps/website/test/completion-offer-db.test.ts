import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { guardForcedTeardown } from './support/forced-teardown-guard';
import { claimCompletionOffer, dismissCompletionOffer } from '../lib/completion-offer';

vi.mock('../lib/zarinpal-config', () => ({ zarinpalProviderFromEnvironment: () => ({}) }));
vi.mock('../lib/completion-offer-channel', () => ({ completionOfferChannelVerified: () => true }));
const url = process.env.TEST_DATABASE_URL;
if (!url && process.env.CI) throw new Error('TEST_DATABASE_URL is required in CI');
const suite = url ? describe : describe.skip;
const dbName = `completion_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
let admin: Pool;
let pool: Pool;
const guards: Array<{ beginTeardown(): void }> = [];

suite('completion offer policy (real PostgreSQL)', () => {
  beforeAll(async () => {
    vi.stubEnv('LEARNBOX_COMPLETION_OFFER_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    const { Pool } = await vi.importActual<typeof import('pg')>('pg');
    admin = new Pool({ connectionString: url, max: 1 });
    guards.push(guardForcedTeardown(admin));
    await admin.query(`CREATE DATABASE ${dbName}`);
    const scoped = new URL(url as string);
    scoped.pathname = `/${dbName}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 6 });
    guards.push(guardForcedTeardown(pool));
    const migrations = join(__dirname, '../../../database/migrations');
    for (const name of readdirSync(migrations)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort())
      await pool.query(readFileSync(join(migrations, name), 'utf8'));
  }, 180_000);
  afterAll(async () => {
    guards.forEach((g) => g.beginTeardown());
    await pool?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin?.end();
    vi.unstubAllEnvs();
  });
  it('atomically claims once, respects 7/30 days, and deletes with the account', async () => {
    const user = randomUUID();
    const card = randomUUID();
    await pool.query('INSERT INTO users(id,phone_e164) VALUES($1,$2)', [user, '+989121111112']);
    await pool.query('INSERT INTO cards(id,lemma,content_id) VALUES($1,$2,$2)', [card, 'test']);
    // Three server-backed learning days, never a client-reported count.
    for (const day of [3, 2, 1])
      for (let i = 0; i < 5; i++)
        await pool.query(
          `INSERT INTO review_events(id,user_id,card_id,grade,occurred_at,client_event_id)
        VALUES($1,$2,$3,'remembered',now()-($4::integer * interval '1 day'),$5)`,
          [randomUUID(), user, card, day, randomUUID()],
        );
    // Install only the price shape consumed by the read store; the full migration ran above.
    const price = randomUUID();
    await pool.query(
      `INSERT INTO subscription_price_versions(id,duration_days,price_tomans,revision,reason)
      VALUES($1,180,550000,1,'completion test')`,
      [price],
    );
    const results = await Promise.all([
      claimCompletionOffer(pool, user),
      claimCompletionOffer(pool, user),
    ]);
    expect(results.filter(Boolean)).toEqual(['https://checkout.learnboxapp.com/checkout']);
    expect(await claimCompletionOffer(pool, user)).toBeNull();
    await pool.query(
      `UPDATE learner_completion_offer_cooldowns SET last_shown_at=now()-interval '8 days' WHERE user_id=$1`,
      [user],
    );
    await dismissCompletionOffer(pool, user);
    expect(await claimCompletionOffer(pool, user)).toBeNull();
    await pool.query(
      `UPDATE learner_completion_offer_cooldowns SET dismissed_at=now()-interval '31 days' WHERE user_id=$1`,
      [user],
    );
    expect(await claimCompletionOffer(pool, user)).not.toBeNull();
    const period = randomUUID();
    await pool.query(
      `INSERT INTO subscription_access_periods(id,user_id,duration_days,starts_at,expires_at)
      VALUES($1,$2,180,now()-interval '1 day',now()+interval '179 days')`,
      [period, user],
    );
    await pool.query(
      `UPDATE learner_completion_offer_cooldowns SET last_shown_at=now()-interval '8 days',
      dismissed_at=now()-interval '31 days' WHERE user_id=$1`,
      [user],
    );
    expect(await claimCompletionOffer(pool, user)).toBeNull();
    await pool.query('DELETE FROM subscription_access_periods WHERE id=$1', [period]);
    await pool.query('DELETE FROM review_events WHERE user_id=$1', [user]);
    await pool.query('DELETE FROM users WHERE id=$1', [user]);
    expect(
      (
        await pool.query('SELECT 1 FROM learner_completion_offer_cooldowns WHERE user_id=$1', [
          user,
        ])
      ).rowCount,
    ).toBe(0);
  }, 90_000);
  it('fails closed when channel flag is off', async () => {
    vi.stubEnv('LEARNBOX_COMPLETION_OFFER_ENABLED', 'false');
    expect(await claimCompletionOffer(pool, randomUUID())).toBeNull();
  });
});
