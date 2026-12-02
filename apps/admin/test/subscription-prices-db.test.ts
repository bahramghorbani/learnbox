import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PostgresSubscriptionPricesStore } from '../lib/server/postgres-subscription-prices-store';

const url = process.env.TEST_DATABASE_URL;
if (!url && process.env.CI) throw new Error('TEST_DATABASE_URL is required in CI');
const suite = url ? describe : describe.skip;
const dbName = `subprice_${randomUUID().replaceAll('-', '')}`;
const actor = randomUUID();
const outsider = randomUUID();
const directory = join(__dirname, '../../../database/migrations');
let root: Pool;
let pool: Pool;
const openClients = new Set<PoolClient>();
let store: PostgresSubscriptionPricesStore;
const input = (days: 180 | 365, amount: number, revision = 0) => ({
  durationDays: days,
  priceTomans: amount,
  expectedRevision: revision,
  requestId: randomUUID(),
  actorUserId: actor,
  reason: 'Approved initial or revised subscription price',
});

suite('subscription pricing — actual migrated PostgreSQL', () => {
  beforeAll(async () => {
    root = new Pool({ connectionString: url });
    await root.query(`CREATE DATABASE ${dbName}`);
    const scoped = new URL(url!);
    scoped.pathname = `/${dbName}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 6 });
    pool.on('connect', (client) => {
      openClients.add(client);
      client.once('end', () => openClients.delete(client));
    });
    for (const file of readdirSync(directory)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort()) {
      await pool.query(readFileSync(join(directory, file), 'utf8'));
    }
    await pool.query(
      "INSERT INTO users (id,phone_e164) VALUES ($1,'+989****7101'), ($2,'+989****7102')",
      [actor, outsider],
    );
    await pool.query(
      "INSERT INTO admin_role_assignments (user_id, role) VALUES ($1, 'super_admin')",
      [actor],
    );
    store = new PostgresSubscriptionPricesStore(pool);
  }, 120_000);

  afterAll(async () => {
    // pg-pool can finish end() before idle clients emit end. A forced DROP in that
    // window terminates a still-closing client with 57P01 (observed in CI).
    // Wait for real disconnects; do not ignore pool errors or relax the assertions.
    const disconnected = Promise.all(
      [...openClients].map((client) => new Promise<void>((resolve) => client.once('end', resolve))),
    );
    await pool?.end();
    await disconnected;
    expect(openClients.size).toBe(0);
    await root?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await root?.end();
  });

  it('starts empty: owner enters prices via Admin, migration never seeds a sale', async () => {
    expect(await store.list(actor)).toEqual({ status: 'ok', prices: [] });
  });

  it('refuses non-owner reads and writes without creating price or audit rows', async () => {
    expect(await store.list(outsider)).toEqual({ status: 'forbidden' });
    expect(await store.set({ ...input(180, 550000), actorUserId: outsider })).toEqual({
      status: 'forbidden',
    });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM subscription_price_versions')).rows[0].n,
    ).toBe(0);
  });

  it('records both approved periods, fixed duration and tomans without external activation', async () => {
    for (const [days, amount] of [
      [180, 550000],
      [365, 995000],
    ] as const) {
      const saved = await store.set(input(days, amount));
      expect(saved).toMatchObject({
        status: 'saved',
        price: { durationDays: days, priceTomans: amount, revision: 1 },
      });
    }
    expect((await pool.query('SELECT count(*)::int AS n FROM purchase_events')).rows[0].n).toBe(0);
    expect((await pool.query('SELECT count(*)::int AS n FROM user_packs')).rows[0].n).toBe(0);
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM store_iab_catalog_items')).rows[0].n,
    ).toBe(0);
  });

  it('appends increases and decreases; never rewrites older price snapshots', async () => {
    await pool.query(
      "INSERT INTO packs (id,display_name,target_item_count,is_free,price_tomans,status) VALUES ('subscription-test-legacy','Legacy synthetic pack',1,false,190000,'published')",
    );
    const orderId = randomUUID();
    const purchaseId = randomUUID();
    await pool.query(
      "INSERT INTO purchase_orders (id,user_id,pack_id,environment,amount_tomans,pack_display_name,snapshot,status) VALUES ($1,$2,'subscription-test-legacy','sandbox',190000,'Legacy synthetic pack',$3,'fulfilled')",
      [
        orderId,
        outsider,
        JSON.stringify({ priceTomans: 190000, kind: 'one_time_pack', permanent: true }),
      ],
    );
    await pool.query(
      "INSERT INTO purchase_events (id,user_id,provider,environment,provider_purchase_id,pack_id,amount_tomans,status,verified_at,order_id) VALUES ($1,$2,'zarinpal','sandbox','subscription-test-legacy-payment','subscription-test-legacy',190000,'verified',now(),$3)",
      [purchaseId, outsider, orderId],
    );
    await pool.query(
      "INSERT INTO user_packs (user_id,pack_id,acquisition_type,purchase_event_id) VALUES ($1,'subscription-test-legacy','purchased',$2)",
      [outsider, purchaseId],
    );
    const commercialSnapshot = async () =>
      (
        await pool.query(
          "SELECT jsonb_build_object('orders',(SELECT jsonb_agg(to_jsonb(o)) FROM purchase_orders o), 'payments',(SELECT jsonb_agg(to_jsonb(p)) FROM purchase_events p), 'rights',(SELECT jsonb_agg(to_jsonb(r)) FROM user_packs r)) AS snapshot",
        )
      ).rows[0].snapshot;
    const priorPurchase = await commercialSnapshot();
    await store.set(input(180, 600000, 1));
    await store.set(input(180, 500000, 2));
    expect(await commercialSnapshot()).toEqual(priorPurchase);
    const versions = (
      await pool.query(
        'SELECT revision, price_tomans FROM subscription_price_versions WHERE duration_days = 180 ORDER BY revision',
      )
    ).rows;
    expect(versions).toEqual([
      { revision: 1, price_tomans: 550000 },
      { revision: 2, price_tomans: 600000 },
      { revision: 3, price_tomans: 500000 },
    ]);
    await expect(
      pool.query('UPDATE subscription_price_versions SET price_tomans = 1'),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(pool.query('DELETE FROM subscription_price_versions')).rejects.toMatchObject({
      code: '55000',
    });
  });

  it('replays the same request once, including after later price changes', async () => {
    const request = input(365, 1000000, 1);
    const first = await store.set(request);
    expect(await store.set(request)).toEqual(first);
    await store.set(input(365, 1100000, 2));
    expect(await store.set(request)).toEqual(first);
    expect(await store.set({ ...request, priceTomans: 999000 })).toEqual({ status: 'conflict' });
    const otherOwner = randomUUID();
    await pool.query("INSERT INTO users (id, phone_e164) VALUES ($1, '+19990000003')", [
      otherOwner,
    ]);
    await pool.query(
      "INSERT INTO admin_role_assignments (user_id, role) VALUES ($1, 'super_admin')",
      [otherOwner],
    );
    expect(await store.set({ ...request, actorUserId: otherOwner })).toEqual({
      status: 'conflict',
    });
    const audit = await pool.query(
      'SELECT count(*)::int AS n FROM audit_logs WHERE entity_id = $1 AND action = $2',
      [request.requestId, 'subscription.price_set'],
    );
    expect(audit.rows[0].n).toBe(1);
  });

  it('serializes competing writes: one succeeds and one reports stale', async () => {
    const results = await Promise.all([
      store.set(input(180, 610000, 3)),
      store.set(input(180, 620000, 3)),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['saved', 'stale']);
    expect(
      (
        await pool.query(
          'SELECT count(*)::int AS n FROM subscription_price_versions WHERE duration_days=180',
        )
      ).rows[0].n,
    ).toBe(4);
  });

  it('rejects invalid durations, coercion, amounts, reason and stale versions', async () => {
    for (const invalid of [0, -1, 1.1, 100000001, NaN, Infinity, '550000', null, true]) {
      expect(await store.set({ ...input(180, 550000, 4), priceTomans: invalid })).toEqual({
        status: 'invalid',
      });
    }
    expect(await store.set({ ...input(180, 550000, 4), durationDays: 181 })).toEqual({
      status: 'invalid',
    });
    expect(await store.set({ ...input(180, 550000, 4), expectedRevision: -1 })).toEqual({
      status: 'invalid',
    });
    expect(await store.set({ ...input(180, 550000, 4), reason: ' ' })).toEqual({
      status: 'invalid',
    });
    expect(await store.set(input(180, 550000, 0))).toEqual({ status: 'stale' });
  });

  it('revokes PUBLIC/learner execution and preserves admin-only writes plus backup reads', async () => {
    // Roles are cluster-wide, even when this test's database is disposable. Match the
    // canonical role cutover's LOGIN capability so later credential-based suites can connect.
    // Never ALTER an existing role or change another suite's password/privileges here.
    for (const role of ['learnbox_app', 'learnbox_admin', 'learnbox_migrator']) {
      await pool.query(
        `DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='${role}') THEN CREATE ROLE ${role} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION; END IF; END $$`,
      );
      const attributes = await pool.query(
        'SELECT rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolreplication FROM pg_roles WHERE rolname = $1',
        [role],
      );
      expect(attributes.rows).toEqual([
        {
          rolcanlogin: true,
          rolsuper: false,
          rolcreatedb: false,
          rolcreaterole: false,
          rolreplication: false,
        },
      ]);
    }
    await pool.query(readFileSync(join(directory, '0072_subscription_prices.sql'), 'utf8'));
    const signature = 'admin_set_subscription_price(integer,integer,integer,uuid,uuid,text)';
    expect(
      (
        await pool.query('SELECT has_function_privilege($1,$2,$3) AS ok', [
          'learnbox_app',
          signature,
          'EXECUTE',
        ])
      ).rows[0].ok,
    ).toBe(false);
    expect(
      (
        await pool.query('SELECT has_function_privilege($1,$2,$3) AS ok', [
          'learnbox_admin',
          signature,
          'EXECUTE',
        ])
      ).rows[0].ok,
    ).toBe(true);
    expect(
      (
        await pool.query(
          "SELECT has_table_privilege('learnbox_migrator','subscription_price_versions','SELECT') AS ok",
        )
      ).rows[0].ok,
    ).toBe(true);
    const client = await pool.connect();
    try {
      await client.query('SET ROLE learnbox_admin');
      for (const statement of [
        'SELECT * FROM subscription_price_versions',
        'DELETE FROM subscription_price_versions',
      ]) {
        await expect(client.query(statement)).rejects.toMatchObject({ code: '42501' });
      }
      expect(
        (await client.query('SELECT * FROM admin_list_subscription_prices($1)', [actor])).rows
          .length,
      ).toBeGreaterThan(0);
      await expect(
        client.query('SELECT * FROM admin_list_subscription_prices($1)', [outsider]),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        client.query(
          "INSERT INTO subscription_price_versions (id,duration_days,revision,price_tomans,reason) VALUES (gen_random_uuid(),180,99,1,'bad')",
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        client.query('UPDATE subscription_price_versions SET price_tomans=1'),
      ).rejects.toMatchObject({ code: '42501' });
      const row = await client.query(
        'SELECT * FROM admin_set_subscription_price($1,$2,$3,$4,$5,$6)',
        [365, 1200000, 3, randomUUID(), actor, 'Restricted role proof'],
      );
      expect(row.rows[0].revision).toBe(4);
      // The service credential is a trusted backend principal, not a per-person SQL identity.
      // This call intentionally demonstrates its authority to supply an actor: only the HTTP
      // boundary can bind that actor to a verified session (route tests reject actor overrides).
      const foreignActor = (
        await pool.query(
          "SELECT user_id FROM admin_role_assignments WHERE role='super_admin' AND user_id<>$1 LIMIT 1",
          [actor],
        )
      ).rows[0].user_id;
      const trustedServiceRequest = randomUUID();
      await client.query('SELECT * FROM admin_set_subscription_price($1,$2,$3,$4,$5,$6)', [
        180,
        625000,
        4,
        trustedServiceRequest,
        foreignActor,
        'Trusted service boundary proof',
      ]);
      expect(
        (
          await pool.query('SELECT actor_user_id FROM audit_logs WHERE entity_id=$1', [
            trustedServiceRequest,
          ])
        ).rows[0].actor_user_id,
      ).toBe(foreignActor);
    } finally {
      await client.query('RESET ROLE');
      client.release();
    }
  });
});
