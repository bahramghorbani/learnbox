import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSubscriptionPurchase, readSubscriptionStore } from '../lib/store-subscription';
import {
  verifyPurchase,
  reconcileDeletedPurchaseClaims,
  readLearnerPurchases,
  readPurchaseForLearner,
} from '../lib/store-purchase';
import { deleteAccount } from '../lib/account-deletion-store';
import { guardForcedTeardown } from './support/forced-teardown-guard';

const databaseUrl = process.env.TEST_DATABASE_URL;
const suite = databaseUrl ? describe : describe.skip;
suite('subscription checkout (isolated PostgreSQL, injected gateway only)', () => {
  const name = `subscription_checkout_${randomUUID().replaceAll('-', '')}`;
  const userId = randomUUID();
  const priceId = randomUUID();
  let root: Pool;
  let pool: Pool;
  let teardown: ReturnType<typeof guardForcedTeardown>;
  let rootTeardown: ReturnType<typeof guardForcedTeardown>;
  beforeAll(async () => {
    root = new Pool({ connectionString: databaseUrl });
    rootTeardown = guardForcedTeardown(root);
    await root.query(`CREATE DATABASE "${name}"`);
    const scoped = new URL(databaseUrl!);
    scoped.pathname = `/${name}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 2 });
    teardown = guardForcedTeardown(pool);
    const dir = path.resolve(process.cwd(), '../../database/migrations');
    for (const file of (await readdir(dir)).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort())
      await pool.query(await readFile(path.join(dir, file), 'utf8'));
    await pool.query(
      "INSERT INTO users(id,phone_e164,first_name) VALUES($1,'+19995550191','Synthetic subscriber')",
      [userId],
    );
    await pool.query(
      "INSERT INTO subscription_price_versions(id,duration_days,revision,price_tomans,reason) VALUES($1,180,1,550000,'Synthetic fixture')",
      [priceId],
    );
  }, 60000);
  beforeEach(() => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'true');
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    teardown?.beginTeardown();
    rootTeardown?.beginTeardown();
    await pool?.end();
    if (root) {
      await root.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await root.end();
    }
  });
  function dependencies() {
    return {
      pool,
      callbackOrigin: 'https://subscription.invalid',
      sandbox: true,
      provider: {
        requestPayment: vi.fn(async () => ({
          status: 'created' as const,
          authority: `A${randomUUID().replaceAll('-', '').padEnd(35, '0')}`,
        })),
        paymentUrl: (authority: string) => `https://gateway.invalid/${authority}`,
        verifyPayment: vi.fn(async () => ({
          status: 'verified' as const,
          referenceId: 'synthetic-reference',
          alreadyVerified: false,
          code: 100,
        })),
      },
    };
  }
  it('disabled sales touches neither the schema nor the gateway; metadata is separately gated', async () => {
    const deps = dependencies();
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'false');
    expect(
      await createSubscriptionPurchase(deps, {
        userId,
        durationDays: 180,
        priceVersionId: priceId,
      }),
    ).toEqual({ status: 'denied', reason: 'unavailable' });
    expect(deps.provider.requestPayment).not.toHaveBeenCalled();
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'false');
    const noDatabase = {
      query: vi.fn().mockRejectedValue(new Error('must not touch disabled schema')),
    };
    expect(await readSubscriptionStore(noDatabase, userId)).toMatchObject({
      available: false,
      offers: [],
      periods: [],
    });
    expect(noDatabase.query).not.toHaveBeenCalled();
  });
  it('parallel tabs reuse one payable attempt and settle through the existing callback core', async () => {
    const deps = dependencies();
    const input = { userId, durationDays: 180, priceVersionId: priceId };
    const outcomes = await Promise.all([
      createSubscriptionPurchase(deps, input),
      createSubscriptionPurchase(deps, input),
    ]);
    expect(outcomes.every((o) => o.status === 'created')).toBe(true);
    if (outcomes[0].status !== 'created' || outcomes[1].status !== 'created')
      throw new Error('expected created');
    expect(outcomes[0].purchaseId).toBe(outcomes[1].purchaseId);
    expect(deps.provider.requestPayment).toHaveBeenCalledTimes(1);
    const request = deps.provider.requestPayment.mock.calls[0];
    expect(request).toBeDefined();
    const attempt = (
      await pool.query(
        'SELECT provider_purchase_id,provider_amount,provider_currency FROM purchase_events WHERE id=$1',
        [outcomes[0].purchaseId],
      )
    ).rows[0];
    expect(attempt.provider_amount).toBe('5500000');
    expect(attempt.provider_currency).toBe('IRR');
    expect(
      await verifyPurchase(deps, { authority: attempt.provider_purchase_id, callbackStatus: 'OK' }),
    ).toMatchObject({ status: 'verified', entitlementCreated: true });
    const store = await readSubscriptionStore(pool, userId);
    expect(store.periods).toHaveLength(1);
    expect(Date.parse(store.periods[0].expiresAt) - Date.parse(store.periods[0].startsAt)).toBe(
      15552000000,
    );
    expect((await pool.query('SELECT count(*)::int AS n FROM user_packs')).rows[0].n).toBe(0);
  });
  async function seedSubscriptionPeriod(
    userId: string,
    provider: 'zarinpal' | 'cafe_bazaar',
    future = false,
  ) {
    const orderId = randomUUID();
    const eventId = randomUUID();
    await pool.query(
      `INSERT INTO purchase_orders
         (id,user_id,pack_id,environment,amount_tomans,pack_display_name,snapshot,status,subscription_price_version_id)
       VALUES($1,$2,NULL,'sandbox',550000,'Synthetic subscription','{}','fulfilled',$3)`,
      [orderId, userId, priceId],
    );
    await pool.query(
      `INSERT INTO purchase_events
         (id,user_id,provider,environment,provider_purchase_id,pack_id,amount_tomans,status,verified_at,order_id,provider_amount,provider_currency,subscription_price_version_id)
       VALUES($1,$2,$3,'sandbox',$4,NULL,550000,'verified',clock_timestamp(),$5,5500000,'IRR',$6)`,
      [eventId, userId, provider, `synthetic-${randomUUID()}`, orderId, priceId],
    );
    await pool.query(
      `INSERT INTO subscription_access_periods
         (id,user_id,duration_days,starts_at,expires_at,source_purchase_event_id)
       VALUES($1,$2,180,clock_timestamp()+$3::interval,clock_timestamp()+$4::interval,$5)`,
      [
        randomUUID(),
        userId,
        future ? '1 day' : '0 days',
        future ? '181 days' : '180 days',
        eventId,
      ],
    );
  }
  it('allows checkout when every existing period starts in the future', async () => {
    const futureUser = randomUUID();
    await pool.query(
      "INSERT INTO users(id,phone_e164,first_name) VALUES($1,'+199****0194','Synthetic scheduled subscriber')",
      [futureUser],
    );
    await seedSubscriptionPeriod(futureUser, 'zarinpal', true);
    expect(
      await createSubscriptionPurchase(dependencies(), {
        userId: futureUser,
        durationDays: 180,
        priceVersionId: priceId,
      }),
    ).toMatchObject({ status: 'created' });
  });
  it('denies checkout while an active subscription from another provider exists', async () => {
    const nativeUser = randomUUID();
    await pool.query(
      "INSERT INTO users(id,phone_e164,first_name) VALUES($1,'+199****0195','Synthetic native subscriber')",
      [nativeUser],
    );
    await seedSubscriptionPeriod(nativeUser, 'cafe_bazaar');
    expect(
      await createSubscriptionPurchase(dependencies(), {
        userId: nativeUser,
        durationDays: 180,
        priceVersionId: priceId,
      }),
    ).toEqual({ status: 'denied', reason: 'subscription_channel_overlap' });
  });
  it('keeps subscriptions in learner-owned receipts/history without manufacturing pack ownership', async () => {
    const history = await readLearnerPurchases(pool, userId);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      packId: null,
      amountTomans: 550000,
      status: 'verified',
      packName: 'اشتراک همهٔ بسته‌ها — 180 روز',
    });
    expect(await readPurchaseForLearner(pool, userId, history[0].purchaseId)).toEqual(history[0]);
    expect(await readPurchaseForLearner(pool, randomUUID(), history[0].purchaseId)).toBeNull();
    expect(await readLearnerPurchases(pool, randomUUID())).toEqual([]);
  });
  it('a stale quote cannot charge the current price, but a prior in-flight order keeps its original price', async () => {
    const priceUser = randomUUID();
    await pool.query(
      "INSERT INTO users(id,phone_e164,first_name) VALUES($1,'+199****0193','Synthetic price subscriber')",
      [priceUser],
    );
    const deps = dependencies();
    const first = await createSubscriptionPurchase(deps, {
      userId: priceUser,
      durationDays: 180,
      priceVersionId: priceId,
    });
    if (first.status !== 'created') throw new Error('expected created');
    const newer = randomUUID();
    await pool.query(
      "INSERT INTO subscription_price_versions(id,duration_days,revision,price_tomans,reason) VALUES($1,180,2,600000,'Synthetic price revision')",
      [newer],
    );
    expect(
      await createSubscriptionPurchase(deps, {
        userId: priceUser,
        durationDays: 180,
        priceVersionId: priceId,
      }),
    ).toEqual({ status: 'denied', reason: 'price_changed' });
    const authority = (
      await pool.query('SELECT provider_purchase_id FROM purchase_events WHERE id=$1', [
        first.purchaseId,
      ])
    ).rows[0].provider_purchase_id;
    expect(await verifyPurchase(deps, { authority, callbackStatus: 'OK' })).toMatchObject({
      status: 'verified',
      entitlementCreated: true,
      amountTomans: 550000,
    });
    expect(deps.provider.verifyPayment).toHaveBeenCalledWith({ authority, amountRials: 5500000 });
    const next = await createSubscriptionPurchase(deps, {
      userId: priceUser,
      durationDays: 180,
      priceVersionId: newer,
    });
    expect(next).toEqual({ status: 'denied', reason: 'subscription_channel_overlap' });
    const stored = (
      await pool.query('SELECT amount_tomans FROM purchase_events WHERE id=$1', [first.purchaseId])
    ).rows[0];
    expect(stored.amount_tomans).toBe(550000);
  });
  it('deletion racing a successful provider response retains an unverified reconciliation handle without restoring access', async () => {
    const racingUser = randomUUID();
    await pool.query(
      "INSERT INTO users(id,phone_e164,first_name) VALUES($1,'+19900000202','Synthetic race')",
      [racingUser],
    );
    const currentPrice = (
      await pool.query(
        'SELECT id FROM subscription_price_versions WHERE duration_days=180 ORDER BY revision DESC LIMIT 1',
      )
    ).rows[0].id;
    const deps = dependencies();
    const checkout = await createSubscriptionPurchase(deps, {
      userId: racingUser,
      durationDays: 180,
      priceVersionId: currentPrice,
    });
    if (checkout.status !== 'created') throw new Error('expected payable attempt');
    const authority = (
      await pool.query('SELECT provider_purchase_id FROM purchase_events WHERE id=$1', [
        checkout.purchaseId,
      ])
    ).rows[0].provider_purchase_id;
    let started!: () => void;
    let release!: () => void;
    const entered = new Promise<void>((resolve) => {
      started = resolve;
    });
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    deps.provider.verifyPayment.mockImplementationOnce(async () => {
      started();
      await barrier;
      return {
        status: 'verified',
        referenceId: 'synthetic-deleted-reference',
        alreadyVerified: false,
        code: 100,
      };
    });
    const verifying = verifyPurchase(deps, { authority, callbackStatus: 'OK' });
    await entered;
    try {
      const deleted = await deleteAccount(pool, {
        userId: racingUser,
        subjectHash: 'b'.repeat(64),
        actor: 'learner',
        requestedAt: new Date(),
        requestId: randomUUID(),
      });
      expect(deleted).toMatchObject({ status: 'deleted', counts: { purchasesPreserved: 1 } });
      const evidence = await pool.query(
        'SELECT status,entitlement_keys,provider_amount,provider_currency,environment,retain_until FROM purchase_ownership_claims WHERE provider_purchase_id=$1',
        [authority],
      );
      expect(evidence.rows).toHaveLength(1);
      expect(evidence.rows[0]).toMatchObject({
        status: 'pending',
        entitlement_keys: [],
        provider_amount: '6000000',
        provider_currency: 'IRR',
        environment: 'sandbox',
        retain_until: expect.any(Date),
      });
    } finally {
      release();
      expect(await verifying).toMatchObject({ status: 'unknown' });
    }
    await expect(
      pool.query(
        "UPDATE purchase_ownership_claims SET entitlement_keys=ARRAY['subscription:all-packs'] WHERE provider_purchase_id=$1",
        [authority],
      ),
    ).rejects.toMatchObject({ code: '23514' });
    expect(await reconcileDeletedPurchaseClaims(deps, { environment: 'sandbox' })).toEqual({
      checked: 1,
      verified: 1,
    });
    expect(
      (
        await pool.query(
          'SELECT status,entitlement_keys,purchased_at FROM purchase_ownership_claims WHERE provider_purchase_id=$1',
          [authority],
        )
      ).rows[0],
    ).toEqual({ status: 'verified', entitlement_keys: [], purchased_at: null });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM users WHERE id=$1', [racingUser])).rows[0]
        .n,
    ).toBe(0);
    expect(
      (
        await pool.query(
          'SELECT count(*)::int AS n FROM subscription_access_periods WHERE user_id=$1',
          [racingUser],
        )
      ).rows[0].n,
    ).toBe(0);
  });
  it('account deletion preserves settled subscription evidence even after sales and access are disabled', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'false');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_SALES_ENABLED', 'false');
    const result = await deleteAccount(pool, {
      userId,
      subjectHash: 'a'.repeat(64),
      actor: 'learner',
      requestedAt: new Date(),
      requestId: randomUUID(),
    });
    expect(result).toMatchObject({ status: 'deleted', counts: { purchasesPreserved: 1 } });
    expect(
      (
        await pool.query('SELECT count(*)::int AS n FROM purchase_events WHERE user_id=$1', [
          userId,
        ])
      ).rows[0].n,
    ).toBe(0);
    const claims = await pool.query(
      "SELECT subscription_price_version_id,amount_tomans,retain_until FROM purchase_ownership_claims WHERE subject_hash=$1 AND status='verified'",
      ['a'.repeat(64)],
    );
    expect(claims.rows).toHaveLength(1);
    expect(
      claims.rows.every(
        (c) =>
          c.subscription_price_version_id === priceId &&
          c.amount_tomans === 550000 &&
          c.retain_until instanceof Date,
      ),
    ).toBe(true);
  });
});
