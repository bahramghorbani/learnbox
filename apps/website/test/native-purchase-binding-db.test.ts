import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { guardForcedTeardown } from './support/forced-teardown-guard';
import { createNativePurchaseBinding, verifyStoreIabPurchase } from '../lib/store-iab-purchase';

const url = process.env.TEST_DATABASE_URL;
if (!url && process.env.CI) throw new Error('TEST_DATABASE_URL required');
const suite = url ? describe : describe.skip;
const dbName = `native_binding_${Math.random().toString(36).slice(2, 10)}`;
const alice = '11111111-1111-4111-8111-111111111111';
const bob = '22222222-2222-4222-8222-222222222222';
const sku = 'native.binding.pack';
let admin: Pool;
let pool: Pool;

suite('native account binding (real PostgreSQL)', () => {
  beforeAll(async () => {
    admin = new Pool({ connectionString: url, max: 1 });
    guardForcedTeardown(admin);
    await admin.query(`CREATE DATABASE ${dbName}`);
    const scoped = new URL(url!);
    scoped.pathname = `/${dbName}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 5 });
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
    await pool.query(`INSERT INTO packs(id,display_name,target_item_count,category,is_free,price_tomans,status)
      VALUES('binding-pack','Binding Test',1,'essentials',false,25000,'published')`);
    await pool.query(`INSERT INTO store_listings(pack_id,store_status,listed_at)
      VALUES('binding-pack','listed',now())`);
    await pool.query(
      `INSERT INTO store_iab_catalog_items(provider,pack_id,sku_id,synced_price_tomans)
      VALUES('cafe_bazaar','binding-pack',$1,25000)`,
      [sku],
    );
  });
  afterAll(async () => {
    await pool?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin?.end();
  });

  async function verify(
    userId: string,
    purchaseToken: string,
    developerPayload?: string,
    echoed = developerPayload,
    product = sku,
  ) {
    return verifyStoreIabPurchase(
      { pool, verifier: async () => ({ status: 'paid', developerPayload: echoed }) },
      { userId, provider: 'cafe_bazaar', sku: product, purchaseToken, developerPayload },
    );
  }

  it('keeps old permanent-pack purchases working with the default-off binding flag', async () => {
    expect((await verify(alice, 'legacy-binding-token')).status).toBe('verified');
    expect((await verify(alice, 'legacy-binding-token')).status).toBe('already_processed');
    expect((await verify(bob, 'legacy-binding-token')).status).toBe('invalid_binding');
    await pool.query('DELETE FROM user_packs WHERE pack_id=$1', ['binding-pack']);
  });
  it('stores only the hash, consumes exactly once, and rejects cross-user, expiry and mismatched echo', async () => {
    const nonce = await createNativePurchaseBinding(pool, alice, 'cafe_bazaar', sku);
    const stored = await pool.query<{ nonce_hash: string }>(
      'SELECT nonce_hash FROM native_purchase_bindings WHERE user_id=$1',
      [alice],
    );
    expect(stored.rows[0].nonce_hash).not.toBe(nonce);
    expect(await verify(bob, 'wrong-user', nonce)).toEqual({ status: 'invalid_binding' });
    expect(await verify(alice, 'wrong-echo', nonce, 'other')).toEqual({
      status: 'invalid_binding',
    });
    expect((await verify(alice, 'bound-token', nonce)).status).toBe('verified');
    expect(await verify(alice, 'fresh-token-reuse', nonce)).toEqual({ status: 'invalid_binding' });
    const original = await pool.query<{ id: string }>(
      `SELECT id FROM purchase_events WHERE provider_purchase_id='bound-token'`,
    );
    expect(await verify(alice, 'bound-token', nonce)).toEqual({
      status: 'already_processed',
      purchaseId: original.rows[0].id,
    });
    expect(await verify(bob, 'bound-token', nonce)).toEqual({ status: 'invalid_binding' });
    expect(await verify(alice, 'bound-token', '0'.repeat(64))).toEqual({
      status: 'invalid_binding',
    });
    expect(await verify(alice, 'bound-token', nonce, nonce, 'unknown.sku')).toEqual({
      status: 'unknown_sku',
    });
    expect(await verify(alice, 'bound-token')).toEqual({ status: 'invalid_binding' });
    const expired = await createNativePurchaseBinding(pool, bob, 'cafe_bazaar', sku);
    await pool.query(
      "UPDATE native_purchase_bindings SET expires_at=now()-interval '1 second' WHERE user_id=$1",
      [bob],
    );
    expect(await verify(bob, 'expired-token', expired)).toEqual({ status: 'invalid_binding' });
    await pool.query('DELETE FROM user_packs WHERE pack_id=$1', ['binding-pack']);
  });
  it('refuses missing payload when required and never calls provider', async () => {
    const old = process.env.LEARNBOX_NATIVE_PACK_BINDING_REQUIRED;
    process.env.LEARNBOX_NATIVE_PACK_BINDING_REQUIRED = 'true';
    try {
      let calls = 0;
      expect(
        await verifyStoreIabPurchase(
          {
            pool,
            verifier: async () => {
              calls++;
              return { status: 'paid' };
            },
          },
          { userId: alice, provider: 'cafe_bazaar', sku, purchaseToken: 'missing-bound' },
        ),
      ).toEqual({ status: 'invalid_binding' });
      expect(calls).toBe(0);
    } finally {
      if (old === undefined) delete process.env.LEARNBOX_NATIVE_PACK_BINDING_REQUIRED;
      else process.env.LEARNBOX_NATIVE_PACK_BINDING_REQUIRED = old;
    }
  });
  it('does not grant from a mismatched provider SKU or provider echo', async () => {
    const nonce = await createNativePurchaseBinding(pool, alice, 'cafe_bazaar', sku);
    expect(await verify(alice, 'sku-mismatch', nonce, nonce, 'unknown.sku')).toEqual({
      status: 'unknown_sku',
    });
    expect(await verify(alice, 'echo-mismatch', nonce, '')).toEqual({ status: 'invalid_binding' });
  });
  it('serializes concurrent verifies of different tokens against one nonce', async () => {
    const nonce = await createNativePurchaseBinding(pool, bob, 'cafe_bazaar', sku);
    const outcomes = await Promise.all([
      verify(bob, 'concurrent-one', nonce),
      verify(bob, 'concurrent-two', nonce),
    ]);
    expect(outcomes.map((value) => value.status).sort()).toEqual(['invalid_binding', 'verified']);
    const events = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM purchase_events WHERE provider='cafe_bazaar' AND provider_purchase_id IN ('concurrent-one','concurrent-two')`,
    );
    expect(events.rows[0].n).toBe(1);
  });
});
