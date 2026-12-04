import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { guardForcedTeardown } from './support/forced-teardown-guard';
import {
  initiateNativeSubscription,
  readNativeSubscriptionOffers,
  verifyNativeSubscription,
  reconcileNativeSubscriptions,
} from '../lib/store-native-subscription';
import type { StoreIabReceiptOutcome } from '../lib/myket-iab';
import { createNativePurchaseBinding } from '../lib/store-iab-purchase';
import { readSubscriptionStore } from '../lib/store-subscription';

const url = process.env.TEST_DATABASE_URL;
if (!url && process.env.CI) throw new Error('TEST_DATABASE_URL required');
const suite = url ? describe : describe.skip;
const name = `native_sub_${randomUUID().replaceAll('-', '')}`;
const alice = '11111111-1111-4111-8111-111111111111';
const bob = '22222222-2222-4222-8222-222222222222';
const p180 = '33333333-3333-4333-8333-333333333333';
const p365 = '44444444-4444-4444-8444-444444444444';
let root: Pool, pool: Pool;
let bazaarPayload = '';
// Pre-gate iOS term: initiate now refuses sibapp, but already-sold terms must still verify/reconcile.
const legacySibappOffer = async (user: string) => ({
  sku: 'sibapp-sub-365',
  developerPayload: await createNativePurchaseBinding(pool, user, 'sibapp', 'sibapp-sub-365'),
});
const oldSales = process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED;
const oldAccess = process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED;
const starts = new Date(Date.now() - 86400000).toISOString();
const expiry = (days: number) => new Date(Date.parse(starts) + days * 86400000).toISOString();

suite('native subscription settlement (isolated PostgreSQL, synthetic verified receipts)', () => {
  beforeAll(async () => {
    root = new Pool({ connectionString: url, max: 1 });
    guardForcedTeardown(root);
    await root.query(`CREATE DATABASE ${name}`);
    const db = new URL(url!);
    db.pathname = `/${name}`;
    pool = new Pool({ connectionString: db.toString(), max: 6 });
    guardForcedTeardown(pool);
    const dir = join(__dirname, '../../../database/migrations');
    for (const file of readdirSync(dir)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort())
      await pool.query(readFileSync(join(dir, file), 'utf8'));
    await pool.query(
      `INSERT INTO users(id,phone_e164,first_name) VALUES
      ($1,'+491****0101','alice'),($2,'+491****0102','bob')`,
      [alice, bob],
    );
    await pool.query(
      `INSERT INTO subscription_price_versions(id,duration_days,revision,price_tomans,reason)
      VALUES($1,180,1,550000,'Synthetic price'),($2,365,1,995000,'Synthetic price')`,
      [p180, p365],
    );
    await pool.query(
      `INSERT INTO native_subscription_catalog(provider,sku_id,subscription_price_version_id,synced_price_tomans,confirmed)
      VALUES('cafe_bazaar','lb.sub.180',$1,550000,true),('sibapp','sibapp-sub-365',$2,995000,true)`,
      [p180, p365],
    );
    process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED = 'true';
    process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED = 'true';
  });
  afterAll(async () => {
    if (oldSales === undefined) delete process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED;
    else process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED = oldSales;
    if (oldAccess === undefined) delete process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED;
    else process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED = oldAccess;
    await pool?.end();
    await root?.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await root?.end();
  });
  async function verify(
    provider: 'cafe_bazaar' | 'sibapp',
    userId: string,
    sku: string,
    token: string,
    payload: string,
    result: StoreIabReceiptOutcome = {
      status: 'paid',
      developerPayload: payload,
      startsAt: starts,
      expiresAt: expiry(sku === 'lb.sub.180' ? 180 : 365),
    },
  ) {
    return verifyNativeSubscription(pool, async () => result, {
      provider,
      userId,
      sku,
      purchaseToken: token,
      developerPayload: payload,
    });
  }
  it('is off by default and requires confirmed mapped SKU at current immutable price', async () => {
    process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED = 'false';
    expect(await initiateNativeSubscription(pool, alice, 'cafe_bazaar', 180)).toBeNull();
    process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED = 'true';
    expect(await initiateNativeSubscription(pool, alice, 'cafe_bazaar', 366)).toBeNull();
    expect(await initiateNativeSubscription(pool, alice, 'cafe_bazaar', 365)).toBeNull();
    expect((await initiateNativeSubscription(pool, alice, 'cafe_bazaar', 180))?.sku).toBe(
      'lb.sub.180',
    );
    expect(await readNativeSubscriptionOffers(pool, 'cafe_bazaar', alice)).toEqual([
      { durationDays: 180, amountTomans: 550000 },
    ]);
    // iOS has no bound restore yet: fail closed even though a confirmed catalog row exists.
    expect(await readNativeSubscriptionOffers(pool, 'sibapp', alice)).toEqual([]);
    expect(await initiateNativeSubscription(pool, alice, 'sibapp', 365)).toBeNull();
  });
  it('issues only a verified exact 180-day period, never a permanent pack grant; rejects replay and wrong user', async () => {
    const offer = (await initiateNativeSubscription(pool, alice, 'cafe_bazaar', 180))!;
    bazaarPayload = offer.developerPayload;
    expect(await verify('cafe_bazaar', bob, offer.sku, 'wrong-user', offer.developerPayload)).toBe(
      'invalid_binding',
    );
    expect(
      await verify('cafe_bazaar', alice, offer.sku, 'wrong-duration', offer.developerPayload, {
        status: 'paid',
        developerPayload: offer.developerPayload,
        startsAt: starts,
        expiresAt: expiry(365),
      }),
    ).toBe('invalid_term');
    const edge = (ms: number) => new Date(Date.parse(starts) + 180 * 86400000 + ms).toISOString();
    expect(
      await verify('cafe_bazaar', alice, offer.sku, 'over-tolerance', offer.developerPayload, {
        status: 'paid',
        developerPayload: offer.developerPayload,
        startsAt: starts,
        expiresAt: edge(3600001),
      }),
    ).toBe('invalid_term');
    expect(
      await verify('cafe_bazaar', alice, offer.sku, 'under-tolerance', offer.developerPayload, {
        status: 'paid',
        developerPayload: offer.developerPayload,
        startsAt: starts,
        expiresAt: edge(-3600001),
      }),
    ).toBe('invalid_term');
    expect(
      await verify('cafe_bazaar', alice, offer.sku, 'missing-expiry', offer.developerPayload, {
        status: 'paid',
        developerPayload: offer.developerPayload,
      }),
    ).toBe('invalid_term');
    expect(
      await verify('cafe_bazaar', alice, offer.sku, 'valid-token', offer.developerPayload),
    ).toBe('verified');
    expect(
      await verify('cafe_bazaar', alice, offer.sku, 'other-token', offer.developerPayload),
    ).toBe('invalid_binding');
    expect(await verify('cafe_bazaar', bob, offer.sku, 'valid-token', offer.developerPayload)).toBe(
      'invalid_binding',
    );
    const rows = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM subscription_access_periods WHERE user_id=$1`,
      [alice],
    );
    expect(rows.rows[0].n).toBe(1);
    expect(
      (await pool.query('SELECT 1 FROM user_packs WHERE user_id=$1', [alice])).rows,
    ).toHaveLength(0);
  });
  it('returns already_processed for concurrent verifies of the same token and nonce', async () => {
    const offer = (await initiateNativeSubscription(pool, alice, 'cafe_bazaar', 180))!;
    const token = 'same-token-concurrent';
    let entered = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const verifier = async (): Promise<StoreIabReceiptOutcome> => {
      if (++entered === 2) release();
      await gate;
      return {
        status: 'paid',
        developerPayload: offer.developerPayload,
        startsAt: starts,
        expiresAt: expiry(180),
      };
    };
    const input = {
      userId: alice,
      provider: 'cafe_bazaar' as const,
      sku: offer.sku,
      purchaseToken: token,
      developerPayload: offer.developerPayload,
    };
    expect(
      (
        await Promise.all([
          verifyNativeSubscription(pool, verifier, input),
          verifyNativeSubscription(pool, verifier, input),
        ])
      ).sort(),
    ).toEqual(['already_processed', 'verified']);
    expect(
      (
        await pool.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM purchase_events WHERE provider_purchase_id=$1`,
          [token],
        )
      ).rows[0].n,
    ).toBe(1);
    expect(
      await verify('cafe_bazaar', alice, offer.sku, token, offer.developerPayload, {
        status: 'refunded',
      }),
    ).toBe('refunded');
  });
  it('settles an independent 365-day Sibapp token and refuses a wrong package', async () => {
    const offer = (await legacySibappOffer(bob))!;
    expect(
      await verify('sibapp', bob, 'unknown-sku', 'other-package', offer.developerPayload),
    ).toBe('unknown_sku');
    expect(await verify('sibapp', bob, offer.sku, 'sibapp-token', offer.developerPayload)).toBe(
      'verified',
    );
    const row = await pool.query<{ duration_days: number }>(
      `SELECT duration_days FROM subscription_access_periods WHERE user_id=$1`,
      [bob],
    );
    expect(row.rows[0].duration_days).toBe(365);
  });
  it('keeps verified cross-channel money for review without granting a second period', async () => {
    const offer = (await initiateNativeSubscription(pool, bob, 'cafe_bazaar', 180))!;
    expect(
      await verify('cafe_bazaar', bob, offer.sku, 'overlap-token', offer.developerPayload),
    ).toBe('needs_review');
    const rows = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM subscription_access_periods WHERE user_id=$1`,
      [bob],
    );
    expect(rows.rows[0].n).toBe(1);
    const record = await pool.query<{ status: string; review_reason: string }>(
      `SELECT po.status,pe.review_reason FROM purchase_events pe JOIN purchase_orders po ON po.id=pe.order_id
       WHERE pe.provider_purchase_id='overlap-token'`,
    );
    expect(record.rows[0]).toEqual({
      status: 'needs_review',
      review_reason: 'subscription_channel_overlap',
    });
  });
  it('revokes only a provider-verified refunded token without rewriting purchased boundaries', async () => {
    const offer = (
      await pool.query<{ native_binding_hash: string }>(
        `SELECT native_binding_hash FROM purchase_events WHERE provider_purchase_id='valid-token'`,
      )
    ).rows[0];
    expect(offer.native_binding_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(
      await verify('cafe_bazaar', alice, 'lb.sub.180', 'valid-token', bazaarPayload, {
        status: 'refunded',
      }),
    ).toBe('refunded');
    const period = await pool.query<{ expires_at: Date; effective_at: Date }>(
      `SELECT sap.expires_at,sar.effective_at FROM subscription_access_periods sap
       JOIN subscription_access_revocations sar ON sar.period_id=sap.id
       JOIN purchase_events pe ON pe.id=sap.source_purchase_event_id
       WHERE pe.provider_purchase_id='valid-token'`,
    );
    expect(period.rows).toHaveLength(1);
    expect(period.rows[0].effective_at.getTime()).toBeLessThan(period.rows[0].expires_at.getTime());
    expect(
      await verify('cafe_bazaar', alice, 'lb.sub.180', 'valid-token', bazaarPayload, {
        status: 'refunded',
      }),
    ).toBe('not_paid');
    expect(
      (await pool.query(`SELECT count(*)::int AS n FROM user_packs WHERE user_id=$1`, [alice]))
        .rows[0].n,
    ).toBe(0);
  });
  it('reconciles only bounded, due native attempts; definitive refund revokes without renewal inference', async () => {
    const calls: string[] = [];
    const first = await reconcileNativeSubscriptions(
      pool,
      {
        sibapp: async ({ purchaseToken }) => {
          calls.push(purchaseToken);
          return { status: 'not_paid' };
        },
      },
      1,
    );
    expect(first).toEqual({ checked: 1, revoked: 0 });
    expect(calls).toEqual(['sibapp-token']);
    expect(
      await reconcileNativeSubscriptions(pool, {
        sibapp: async () => ({ status: 'refunded' }),
      }),
    ).toEqual({ checked: 0, revoked: 0 });
    await pool.query(`UPDATE purchase_events SET last_checked_at=now()-interval '11 minutes'
      WHERE provider_purchase_id='sibapp-token'`);
    expect(
      await reconcileNativeSubscriptions(pool, {
        sibapp: async () => ({ status: 'refunded' }),
      }),
    ).toEqual({ checked: 1, revoked: 1 });
    expect(
      (
        await pool.query(`SELECT 1 FROM subscription_access_revocations sar
      JOIN subscription_access_periods sap ON sap.id=sar.period_id
      JOIN purchase_events pe ON pe.id=sap.source_purchase_event_id
      WHERE pe.provider_purchase_id='sibapp-token'`)
      ).rows,
    ).toHaveLength(1);
    expect(
      await reconcileNativeSubscriptions(pool, {
        sibapp: async () => ({ status: 'refunded' }),
      }),
    ).toEqual({ checked: 0, revoked: 0 });
  });
  it('retries an active subscription after more than five inconclusive/provider-error checks', async () => {
    const offer = (await legacySibappOffer(bob))!;
    const token = 'retry-after-five';
    expect(await verify('sibapp', bob, offer.sku, token, offer.developerPayload)).toBe('verified');
    for (let attempt = 0; attempt < 6; attempt++) {
      expect(
        await reconcileNativeSubscriptions(pool, {
          sibapp: async () => (attempt % 2 ? { status: 'not_paid' } : { status: 'error' }),
        }),
      ).toEqual({ checked: 1, revoked: 0 });
      await pool.query(
        `UPDATE purchase_events SET last_checked_at=now()-interval '11 minutes' WHERE provider_purchase_id=$1`,
        [token],
      );
    }
    expect(
      await reconcileNativeSubscriptions(pool, {
        sibapp: async () => ({ status: 'refunded' }),
      }),
    ).toEqual({ checked: 1, revoked: 1 });
    const event = await pool.query<{ status: string; check_count: number; revoked: boolean }>(
      `SELECT pe.status,pe.check_count,sar.period_id IS NOT NULL AS revoked FROM purchase_events pe
       JOIN subscription_access_periods sap ON sap.source_purchase_event_id=pe.id
       LEFT JOIN subscription_access_revocations sar ON sar.period_id=sap.id
       WHERE pe.provider_purchase_id=$1`,
      [token],
    );
    expect(event.rows[0]).toEqual({ status: 'refunded', check_count: 7, revoked: true });
  });
  it('installs the expanded refund check validated and rerunnable on PostgreSQL', async () => {
    const migration = readFileSync(
      join(__dirname, '../../../database/migrations/0080_native_subscription_refund_timeline.sql'),
      'utf8',
    );
    const constraint = async () =>
      (
        await pool.query<{ convalidated: boolean }>(
          `SELECT convalidated FROM pg_constraint WHERE conname='purchase_order_events_kind_expanded_check'
       AND conrelid='public.purchase_order_events'::regclass`,
        )
      ).rows;
    expect(await constraint()).toEqual([{ convalidated: true }]);
    expect(
      (
        await pool.query(
          `SELECT 1 FROM pg_constraint WHERE conname='purchase_order_events_kind_check'
       AND conrelid='public.purchase_order_events'::regclass`,
        )
      ).rows,
    ).toHaveLength(0);
    await pool.query(migration);
    expect(await constraint()).toEqual([{ convalidated: true }]);
  });
  it('reads only the authenticated learner periods including source, expiry and refund', async () => {
    const own = await readSubscriptionStore(pool, alice);
    const other = await readSubscriptionStore(pool, bob);
    expect(own.periods.some((period) => period.provider === 'cafe_bazaar')).toBe(true);
    expect(own.periods.every((period) => typeof period.expiresAt === 'string')).toBe(true);
    expect(other.periods.some((period) => period.provider === 'cafe_bazaar')).toBe(false);
    expect(other.periods.some((period) => period.revokedAt !== null)).toBe(true);
    expect((await readSubscriptionStore(pool, 'invalid-user')).periods).toEqual([]);
  });
});
