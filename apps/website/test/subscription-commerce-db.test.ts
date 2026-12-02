import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { verifyPurchase } from '../lib/store-purchase';

import { guardForcedTeardown } from './support/forced-teardown-guard';

const url = process.env.TEST_DATABASE_URL;
if (!url && process.env.CI) throw new Error('TEST_DATABASE_URL is required in CI');
const suite = url ? describe : describe.skip;
const dbName = `subscription_commerce_${randomUUID().replaceAll('-', '')}`;
let root: Pool;
let pool: Pool;
let teardown: ReturnType<typeof guardForcedTeardown>;
const userId = '11111111-1111-4111-8111-111111111111';
const priceId = '22222222-2222-4222-8222-222222222222';

suite('subscription paid fulfillment (real Postgres, synthetic payment facts)', () => {
  beforeAll(async () => {
    root = new Pool({ connectionString: url, max: 1 });
    guardForcedTeardown(root);
    await root.query(`CREATE DATABASE ${dbName}`);
    const scoped = new URL(url!);
    scoped.pathname = `/${dbName}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 8 });
    teardown = guardForcedTeardown(pool);
    const dir = join(__dirname, '../../../database/migrations');
    for (const file of readdirSync(dir)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort()) {
      await pool.query(readFileSync(join(dir, file), 'utf8'));
    }
    await pool.query('INSERT INTO users (id,phone_e164,first_name) VALUES ($1,$2,$3)', [
      userId,
      '+19995550101',
      'Synthetic learner',
    ]);
    await pool.query(
      `INSERT INTO subscription_price_versions (id,duration_days,revision,price_tomans,reason)
       VALUES ($1,180,1,550000,'Synthetic fixture price')`,
      [priceId],
    );
  });
  afterAll(async () => {
    teardown?.beginTeardown();
    await pool?.end();
    await root?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await root?.end();
  });

  beforeEach(async () => {
    await pool.query('DELETE FROM subscription_access_revocations');
    await pool.query('DELETE FROM subscription_access_periods');
    await pool.query('DELETE FROM purchase_order_events');
    await pool.query('DELETE FROM purchase_events');
    await pool.query('DELETE FROM purchase_orders');
  });

  async function payment(orderId = randomUUID(), priceVersion = priceId, amountKnown = true) {
    const eventId = randomUUID();
    const authority = `A${eventId.replaceAll('-', '').padEnd(35, '0')}`;
    await pool.query(
      `INSERT INTO purchase_orders
       (id,user_id,pack_id,channel,environment,amount_tomans,pack_display_name,subscription_price_version_id)
       SELECT $1,$2,NULL,'web_zarinpal','sandbox',price_tomans,'Synthetic subscription',id
       FROM subscription_price_versions WHERE id=$3 ON CONFLICT(id) DO NOTHING`,
      [orderId, userId, priceVersion],
    );
    await pool.query(
      `INSERT INTO purchase_events
       (id,user_id,provider,environment,provider_purchase_id,product_id,pack_id,
        amount_tomans,status,order_id,provider_amount,provider_currency,subscription_price_version_id)
       SELECT $1,$2,'zarinpal','sandbox',$3,NULL,NULL,price_tomans,'verified',$4,
              CASE WHEN $6 THEN price_tomans::bigint*10 ELSE NULL END,
              CASE WHEN $6 THEN 'IRR' ELSE NULL END,id FROM subscription_price_versions WHERE id=$5`,
      [eventId, userId, authority, orderId, priceVersion, amountKnown],
    );
    return { eventId, orderId, authority };
  }
  async function fulfill(eventId: string) {
    return (
      await pool.query('SELECT public.fulfill_subscription_payment($1::uuid) AS id', [eventId])
    ).rows[0].id;
  }

  function gateway() {
    return {
      requestPayment: async (): Promise<never> => {
        throw new Error('No gateway requests in settlement fixtures');
      },
      paymentUrl: (): never => {
        throw new Error('No redirects in settlement fixtures');
      },
      verifyPayment: vi.fn(async () => ({
        status: 'verified' as const,
        referenceId: 'synthetic-reference',
        alreadyVerified: false,
        code: 100,
      })),
    };
  }

  it('settles only after the injected provider verifies the persisted amount and replays without another provider call', async () => {
    const { eventId, authority } = await payment();
    await pool.query("UPDATE purchase_events SET status='pending' WHERE id=$1", [eventId]);
    const provider = gateway();
    const result = await verifyPurchase({ pool, provider }, { authority, callbackStatus: 'OK' });
    expect(result).toMatchObject({
      status: 'verified',
      packId: null,
      purchaseId: eventId,
      entitlementCreated: true,
    });
    expect(provider.verifyPayment).toHaveBeenCalledWith({ authority, amountRials: 5500000 });
    const replay = await verifyPurchase({ pool, provider }, { authority, callbackStatus: 'OK' });
    expect(replay).toMatchObject({ status: 'verified', entitlementCreated: false });
    expect(provider.verifyPayment).toHaveBeenCalledTimes(1);
    expect((await pool.query('SELECT count(*)::int AS n FROM user_packs')).rows[0].n).toBe(0);
  });

  it('rolls back verified status when access insertion fails, and later provider 101 recovers exactly once', async () => {
    const { eventId, orderId, authority } = await payment();
    await pool.query("UPDATE purchase_events SET status='pending' WHERE id=$1", [eventId]);
    await pool.query(`CREATE FUNCTION public.synthetic_subscription_failure() RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'synthetic storage failure'; END; $$;
      CREATE TRIGGER synthetic_subscription_failure BEFORE INSERT ON subscription_access_periods
      FOR EACH ROW EXECUTE FUNCTION public.synthetic_subscription_failure()`);
    try {
      await expect(
        verifyPurchase({ pool, provider: gateway() }, { authority, callbackStatus: 'OK' }),
      ).rejects.toThrow('synthetic storage failure');
      expect(
        (await pool.query('SELECT status FROM purchase_events WHERE id=$1', [eventId])).rows[0]
          .status,
      ).toBe('pending');
      expect(
        (await pool.query('SELECT status FROM purchase_orders WHERE id=$1', [orderId])).rows[0]
          .status,
      ).toBe('open');
    } finally {
      await pool.query(
        'DROP TRIGGER synthetic_subscription_failure ON subscription_access_periods; DROP FUNCTION public.synthetic_subscription_failure()',
      );
    }
    const provider = gateway();
    provider.verifyPayment.mockResolvedValue({
      status: 'verified',
      referenceId: 'synthetic-reference',
      alreadyVerified: true,
      code: 101,
    });
    expect(
      await verifyPurchase({ pool, provider }, { authority, callbackStatus: 'OK' }),
    ).toMatchObject({ status: 'verified', entitlementCreated: true });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(1);
  });

  it('records duplicate-paid review truth through settlement and replay instead of hiding it as a pack entitlement', async () => {
    const first = await payment();
    const second = await payment(first.orderId);
    await pool.query("UPDATE purchase_events SET status='pending'");
    const provider = gateway();
    expect(
      await verifyPurchase(
        { pool, provider },
        { authority: first.authority, callbackStatus: 'OK' },
      ),
    ).toMatchObject({ status: 'verified', entitlementCreated: true });
    expect(
      await verifyPurchase(
        { pool, provider },
        { authority: second.authority, callbackStatus: 'OK' },
      ),
    ).toMatchObject({
      status: 'verified',
      entitlementCreated: false,
      reviewReason: 'duplicate_verified_payment',
    });
    expect(
      await verifyPurchase(
        { pool, provider },
        { authority: second.authority, callbackStatus: 'OK' },
      ),
    ).toMatchObject({ status: 'verified', reviewReason: 'duplicate_verified_payment' });
    expect(
      (
        await pool.query(
          "SELECT kind FROM purchase_order_events WHERE kind='duplicate_verified_payment'",
        )
      ).rows,
    ).toHaveLength(1);
  });

  it('records a subscription order without a fake pack and fulfills exactly one 180-day period', async () => {
    const orderId = randomUUID();
    const eventId = randomUUID();
    await pool.query(
      `INSERT INTO purchase_orders
       (id,user_id,pack_id,channel,environment,amount_tomans,pack_display_name,subscription_price_version_id)
       VALUES ($1,$2,NULL,'web_zarinpal','sandbox',550000,'Synthetic 180-day subscription',$3)`,
      [orderId, userId, priceId],
    );
    await pool.query(
      `INSERT INTO purchase_events
       (id,user_id,provider,environment,provider_purchase_id,product_id,pack_id,
        amount_tomans,status,order_id,provider_amount,provider_currency,subscription_price_version_id)
       VALUES ($1,$2,'zarinpal','sandbox',$3,NULL,NULL,550000,'verified',$4,5500000,'IRR',$5)`,
      [eventId, userId, `synthetic-${eventId}`, orderId, priceId],
    );
    await pool.query('SELECT public.fulfill_subscription_payment($1::uuid)', [eventId]);
    await pool.query('SELECT public.fulfill_subscription_payment($1::uuid)', [eventId]);
    const { rows } = await pool.query(
      `SELECT source_purchase_event_id, duration_days,
         extract(epoch FROM expires_at-starts_at)::integer AS seconds
       FROM subscription_access_periods WHERE user_id=$1`,
      [userId],
    );
    expect(rows).toEqual([
      { source_purchase_event_id: eventId, duration_days: 180, seconds: 15552000 },
    ]);
    expect(
      (await pool.query('SELECT count(*)::integer AS n FROM user_packs WHERE user_id=$1', [userId]))
        .rows[0].n,
    ).toBe(0);
  });

  it('serializes concurrent replays into the same immutable period', async () => {
    const { eventId } = await payment();
    const ids = await Promise.all(Array.from({ length: 6 }, () => fulfill(eventId)));
    expect(new Set(ids).size).toBe(1);
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(1);
  });

  it('keeps a second verified attempt for the same order for reconciliation, not another term', async () => {
    const first = await payment();
    const second = await payment(first.orderId);
    const results = await Promise.all([fulfill(first.eventId), fulfill(second.eventId)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(1);
    const reviews = (
      await pool.query('SELECT review_reason FROM purchase_events WHERE review_reason IS NOT NULL')
    ).rows;
    expect(reviews).toEqual([{ review_reason: 'duplicate_verified_payment' }]);
  });

  it('serializes distinct paid orders into adjacent exact-duration terms', async () => {
    const first = await payment();
    await pool.query("UPDATE purchase_orders SET status='expired' WHERE id=$1", [first.orderId]);
    const second = await payment();
    expect(
      (await Promise.all([fulfill(first.eventId), fulfill(second.eventId)])).every(Boolean),
    ).toBe(true);
    const { rows } = await pool.query(`SELECT duration_days,
      extract(epoch FROM expires_at-starts_at)::int AS seconds,
      lag(expires_at) OVER (ORDER BY starts_at)=starts_at AS adjacent
      FROM subscription_access_periods ORDER BY starts_at`);
    expect(rows).toEqual([
      { duration_days: 180, seconds: 15552000, adjacent: null },
      { duration_days: 180, seconds: 15552000, adjacent: true },
    ]);
  });

  it('retains the original price snapshot after a different price version becomes available', async () => {
    const original = await payment();
    await pool.query(
      `INSERT INTO subscription_price_versions
      (id,duration_days,revision,price_tomans,reason) VALUES($1,180,2,600000,'Synthetic changed price')`,
      [randomUUID()],
    );
    expect(await fulfill(original.eventId)).toBeTruthy();
    expect(
      (
        await pool.query('SELECT amount_tomans FROM purchase_orders WHERE id=$1', [
          original.orderId,
        ])
      ).rows[0].amount_tomans,
    ).toBe(550000);
  });

  it('grants exactly 365 days for an independently snapshotted 365-day price', async () => {
    const annual = randomUUID();
    await pool.query(
      `INSERT INTO subscription_price_versions
      (id,duration_days,revision,price_tomans,reason) VALUES($1,365,1,995000,'Synthetic annual price')`,
      [annual],
    );
    const { eventId } = await payment(undefined, annual);
    await fulfill(eventId);
    expect(
      (
        await pool.query(`SELECT duration_days,
      extract(epoch FROM expires_at-starts_at)::int AS seconds FROM subscription_access_periods`)
      ).rows,
    ).toEqual([{ duration_days: 365, seconds: 31536000 }]);
  });

  it('rejects unknown and unverified payment facts without granting access', async () => {
    await expect(fulfill(randomUUID())).rejects.toMatchObject({ code: '22023' });
    const { eventId } = await payment();
    await pool.query("UPDATE purchase_events SET status='pending' WHERE id=$1", [eventId]);
    await expect(fulfill(eventId)).rejects.toMatchObject({ code: '22023' });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(0);
  });

  it('rejects mismatched provider amount instead of trusting a verified status alone', async () => {
    const { eventId } = await payment();
    await expect(
      pool.query('UPDATE purchase_events SET provider_amount=1 WHERE id=$1', [eventId]),
    ).rejects.toMatchObject({ code: '55000' });
    const malformed = await payment(
      (await pool.query('SELECT order_id FROM purchase_events WHERE id=$1', [eventId])).rows[0]
        .order_id,
      priceId,
      false,
    );
    await expect(fulfill(malformed.eventId)).rejects.toMatchObject({ code: '22023' });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(0);
  });

  it('rolls back both access and order fulfillment if the settlement transaction fails', async () => {
    const { eventId, orderId } = await payment();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT public.fulfill_subscription_payment($1::uuid)', [eventId]);
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(0);
    expect(
      (await pool.query('SELECT status FROM purchase_orders WHERE id=$1', [orderId])).rows[0]
        .status,
    ).toBe('open');
    expect(await fulfill(eventId)).toBeTruthy();
  });

  it('freezes order snapshots while leaving status projection writable', async () => {
    const { orderId } = await payment();
    await expect(
      pool.query('UPDATE purchase_orders SET amount_tomans=600000 WHERE id=$1', [orderId]),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      pool.query(
        "UPDATE purchase_orders SET snapshot='{}'::jsonb||jsonb_build_object('tampered',true) WHERE id=$1",
        [orderId],
      ),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      pool.query("UPDATE purchase_orders SET status='expired' WHERE id=$1", [orderId]),
    ).resolves.toBeTruthy();
  });

  it('does not silently stack web access over an unbound or externally managed period', async () => {
    await pool.query(
      `INSERT INTO subscription_access_periods
      (id,user_id,duration_days,starts_at,expires_at) VALUES(gen_random_uuid(),$1,180,now(),now()+interval '15552000 seconds')`,
      [userId],
    );
    const { eventId, orderId } = await payment();
    expect(await fulfill(eventId)).toBeNull();
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(1);
    expect(
      (await pool.query('SELECT status FROM purchase_orders WHERE id=$1', [orderId])).rows[0]
        .status,
    ).toBe('needs_review');
    expect(
      (await pool.query('SELECT status,review_reason FROM purchase_events WHERE id=$1', [eventId]))
        .rows[0],
    ).toEqual({ status: 'verified', review_reason: 'subscription_channel_overlap' });
  });

  it('replays a revoked payment without reviving or duplicating the revoked term', async () => {
    const { eventId } = await payment();
    const id = await fulfill(eventId);
    await pool.query(
      `INSERT INTO subscription_access_revocations(period_id,effective_at)
      VALUES($1,clock_timestamp())`,
      [id],
    );
    expect(await fulfill(eventId)).toBe(id);
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_periods')).rows[0].n,
    ).toBe(1);
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_access_revocations')).rows[0]
        .n,
    ).toBe(1);
  });
});
