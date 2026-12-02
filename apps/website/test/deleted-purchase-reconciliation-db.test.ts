import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { reconcileDeletedPurchaseClaims, maxAutomaticChecks } from '../lib/store-purchase';
import type { ZarinpalProvider } from '../lib/zarinpal';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (process.env.CI && !databaseUrl)
  throw new Error('Claim reconciliation requires TEST_DATABASE_URL in CI');
const suite = databaseUrl ? describe : describe.skip;
suite('deleted-purchase evidence reconciliation (isolated PostgreSQL, injected provider)', () => {
  const name = `deleted_claims_${randomUUID().replaceAll('-', '')}`;
  const price = randomUUID();
  let root: Pool;
  let pool: Pool;
  const openClients = new Set<PoolClient>();
  beforeAll(async () => {
    root = new Pool({ connectionString: databaseUrl });
    await root.query(`CREATE DATABASE "${name}"`);
    const scoped = new URL(databaseUrl!);
    scoped.pathname = `/${name}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 4 });
    pool.on('connect', (client) => {
      openClients.add(client);
      client.once('end', () => openClients.delete(client));
    });
    const dir = path.resolve(process.cwd(), '../../database/migrations');
    for (const file of (await readdir(dir)).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort())
      await pool.query(await readFile(path.join(dir, file), 'utf8'));
    await pool.query(
      "INSERT INTO subscription_price_versions(id,duration_days,revision,price_tomans,reason) VALUES($1,180,1,550000,'Synthetic fixture')",
      [price],
    );
  }, 60000);
  beforeEach(async () => {
    await pool.query('DELETE FROM purchase_ownership_claims');
  });
  afterAll(async () => {
    // Await actual disconnect before forced DROP; pool.end() alone can resolve too early.
    const disconnected = Promise.all(
      [...openClients].map((client) => new Promise<void>((resolve) => client.once('end', resolve))),
    );
    await pool?.end();
    await disconnected;
    expect(openClients.size).toBe(0);
    if (root) {
      await root.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await root.end();
    }
  });
  async function seed(environment = 'sandbox') {
    const authority = `A${randomUUID().replaceAll('-', '').padEnd(35, '0')}`;
    const row = await pool.query(
      `INSERT INTO purchase_ownership_claims
      (provider,provider_purchase_id,subscription_price_version_id,subject_hash,entitlement_keys,status,
       amount_tomans,provider_amount,provider_currency,environment,retain_until)
      VALUES('zarinpal',$1,$2,$3,ARRAY[]::text[],'pending',550000,5500000,'IRR',$4,now()+interval '5 years') RETURNING id`,
      [authority, price, 'c'.repeat(64), environment],
    );
    return { id: row.rows[0].id, authority };
  }
  function dependencies() {
    const verifyPayment = vi.fn<ZarinpalProvider['verifyPayment']>().mockResolvedValue({
      status: 'verified',
      referenceId: 'synthetic-retained-reference',
      alreadyVerified: true,
      code: 101,
    });
    return { pool, provider: { verifyPayment, requestPayment: vi.fn(), paymentUrl: vi.fn() } };
  }
  const options = { environment: 'sandbox' as const };
  it('records verified evidence using only stored money, with no account, purchase or access resurrection; replay is inert', async () => {
    const claim = await seed();
    const deps = dependencies();
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 1,
    });
    expect(deps.provider.verifyPayment).toHaveBeenCalledExactlyOnceWith({
      authority: claim.authority,
      amountRials: 5500000,
    });
    const row = (
      await pool.query(
        'SELECT status,provider_reference,purchased_at,entitlement_keys,check_count,last_provider_code FROM purchase_ownership_claims WHERE id=$1',
        [claim.id],
      )
    ).rows[0];
    expect(row).toEqual({
      status: 'verified',
      provider_reference: 'synthetic-retained-reference',
      purchased_at: null,
      entitlement_keys: [],
      check_count: 1,
      last_provider_code: 101,
    });
    for (const table of [
      'users',
      'purchase_orders',
      'purchase_events',
      'user_packs',
      'subscription_access_periods',
    ])
      expect((await pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n).toBe(0);
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 0,
      verified: 0,
    });
    expect(deps.provider.verifyPayment).toHaveBeenCalledTimes(1);
    expect(deps.provider.requestPayment).not.toHaveBeenCalled();
  });
  it('does not contact the wrong environment or expired evidence', async () => {
    await seed('production');
    const expired = await seed();
    await pool.query(
      "UPDATE purchase_ownership_claims SET retain_until=now()-interval '1 second' WHERE id=$1",
      [expired.id],
    );
    const deps = dependencies();
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 0,
      verified: 0,
    });
    expect(deps.provider.verifyPayment).not.toHaveBeenCalled();
  });
  it('fails closed on malformed immutable verification inputs without contacting provider', async () => {
    const claim = await seed();
    await pool.query('UPDATE purchase_ownership_claims SET provider_amount=1 WHERE id=$1', [
      claim.id,
    ]);
    const deps = dependencies();
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 0,
    });
    expect(deps.provider.verifyPayment).not.toHaveBeenCalled();
    expect(
      (await pool.query('SELECT status,review_reason FROM purchase_ownership_claims')).rows[0],
    ).toEqual({ status: 'pending', review_reason: 'provider_mismatch' });
  });
  it.each([-51, -12, 0])(
    'keeps inconclusive provider code %s unresolved and throttles retry',
    async (code) => {
      await seed();
      const deps = dependencies();
      deps.provider.verifyPayment.mockResolvedValue({ status: 'rejected', code });
      expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
        checked: 1,
        verified: 0,
      });
      expect(
        (
          await pool.query(
            'SELECT status,review_reason,last_provider_code FROM purchase_ownership_claims',
          )
        ).rows[0],
      ).toEqual({ status: 'pending', review_reason: null, last_provider_code: code });
      expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
        checked: 0,
        verified: 0,
      });
    },
  );
  it('retains unknown transport outcomes including thrown errors without manufacturing failure', async () => {
    await seed();
    const deps = dependencies();
    deps.provider.verifyPayment.mockRejectedValue(new Error('synthetic transport'));
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 0,
    });
    expect(
      (await pool.query('SELECT status,check_count FROM purchase_ownership_claims')).rows[0],
    ).toEqual({ status: 'pending', check_count: 1 });
  });
  it('stops automatic retries for definitive review; an explicit request can check it again once', async () => {
    const claim = await seed();
    const deps = dependencies();
    deps.provider.verifyPayment.mockResolvedValueOnce({ status: 'rejected', code: -54 });
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 0,
    });
    expect(
      (await pool.query('SELECT status,review_reason FROM purchase_ownership_claims')).rows[0],
    ).toEqual({ status: 'pending', review_reason: 'provider_rejected' });
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 0,
      verified: 0,
    });
    await pool.query(
      'UPDATE purchase_ownership_claims SET check_count=$2,recheck_requested_at=clock_timestamp() WHERE id=$1',
      [claim.id, maxAutomaticChecks],
    );
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 1,
    });
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 0,
      verified: 0,
    });
  });
  it.each([
    { referenceId: '', code: 100 },
    { referenceId: 'synthetic-reference', code: -54 },
    { referenceId: 'synthetic-reference', code: 101, orderCode: 'synthetic-foreign-order' },
  ])('does not verify contradictory or incomplete provider proof %j', async (proof) => {
    await seed();
    const deps = dependencies();
    deps.provider.verifyPayment.mockResolvedValue({
      status: 'verified',
      alreadyVerified: false,
      ...proof,
    });
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 0,
    });
    expect(
      (
        await pool.query(
          'SELECT status,provider_reference,review_reason,last_provider_code FROM purchase_ownership_claims',
        )
      ).rows[0],
    ).toEqual({
      status: 'pending',
      provider_reference: null,
      review_reason: 'provider_mismatch',
      last_provider_code: proof.code,
    });
  });
  it('rolls back a failed evidence write and safely verifies provider 101 again on retry', async () => {
    await seed();
    const deps = dependencies();
    await pool.query(`CREATE FUNCTION synthetic_claim_write_failure() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'synthetic evidence write failure'; END $$;
      CREATE TRIGGER synthetic_claim_write_failure BEFORE UPDATE ON purchase_ownership_claims
      FOR EACH ROW EXECUTE FUNCTION synthetic_claim_write_failure()`);
    try {
      await expect(reconcileDeletedPurchaseClaims(deps, options)).rejects.toThrow(
        'synthetic evidence write failure',
      );
      expect(
        (
          await pool.query(
            'SELECT status,provider_reference,check_count,last_checked_at FROM purchase_ownership_claims',
          )
        ).rows[0],
      ).toEqual({
        status: 'pending',
        provider_reference: null,
        check_count: 0,
        last_checked_at: null,
      });
    } finally {
      await pool.query(
        'DROP TRIGGER synthetic_claim_write_failure ON purchase_ownership_claims; DROP FUNCTION synthetic_claim_write_failure()',
      );
    }
    expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
      checked: 1,
      verified: 1,
    });
    expect(deps.provider.verifyPayment).toHaveBeenCalledTimes(2);
    expect(
      (
        await pool.query(
          'SELECT status,check_count,purchased_at,entitlement_keys FROM purchase_ownership_claims',
        )
      ).rows[0],
    ).toEqual({ status: 'verified', check_count: 1, purchased_at: null, entitlement_keys: [] });
  });
  it('allows only one concurrent worker to verify a locked claim', async () => {
    await seed();
    const deps = dependencies();
    let entered!: () => void;
    let release!: () => void;
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    deps.provider.verifyPayment.mockImplementationOnce(async () => {
      entered();
      await barrier;
      return {
        status: 'verified',
        referenceId: 'synthetic-racing-reference',
        alreadyVerified: true,
        code: 101,
      };
    });
    const first = reconcileDeletedPurchaseClaims(deps, options);
    await started;
    try {
      expect(await reconcileDeletedPurchaseClaims(deps, options)).toEqual({
        checked: 0,
        verified: 0,
      });
    } finally {
      release();
      await first;
    }
    expect(deps.provider.verifyPayment).toHaveBeenCalledTimes(1);
    expect(
      (await pool.query('SELECT check_count FROM purchase_ownership_claims')).rows[0].check_count,
    ).toBe(1);
  });
});
