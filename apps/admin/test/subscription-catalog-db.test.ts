import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PostgresSubscriptionCatalogStore } from '../lib/server/postgres-subscription-catalog-store';
import { PostgresSubscriptionPricesStore } from '../lib/server/postgres-subscription-prices-store';

const url = process.env.TEST_DATABASE_URL;
if (!url && process.env.CI) throw new Error('TEST_DATABASE_URL is required in CI');
const suite = url ? describe : describe.skip;
const directory = join(__dirname, '../../../database/migrations');
const dbName = `subcatalog_${randomUUID().replaceAll('-', '')}`;
const admin = randomUUID();
const publisher = randomUUID();
const outsider = randomUUID();
let root: Pool;
let pool: Pool;
let catalog: PostgresSubscriptionCatalogStore;
let prices: PostgresSubscriptionPricesStore;

const price = (durationDays: 180 | 365, priceTomans: number, expectedRevision = 0) => ({
  durationDays,
  priceTomans,
  expectedRevision,
  requestId: randomUUID(),
  actorUserId: admin,
  reason: 'Approved subscription price',
});
const confirm = (
  durationDays: 180 | 365,
  revision: number,
  requestId = randomUUID(),
  actorUserId = admin,
) => ({
  durationDays,
  revision,
  requestId,
  actorUserId,
});

suite('subscription catalog — actual migrated PostgreSQL', () => {
  beforeAll(async () => {
    root = new Pool({ connectionString: url });
    await root.query(`CREATE DATABASE ${dbName}`);
    const scoped = new URL(url!);
    scoped.pathname = `/${dbName}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 8 });
    // DROP DATABASE ... WITH (FORCE) can kill a backend that pool.end() is still closing (57P01).
    pool.on('error', () => undefined);
    for (const file of readdirSync(directory)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort())
      await pool.query(readFileSync(join(directory, file), 'utf8'));
    await pool.query(
      "INSERT INTO users (id,phone_e164) VALUES ($1,'+989****7201'),($2,'+989****7202'),($3,'+989****7203')",
      [admin, publisher, outsider],
    );
    await pool.query(
      "INSERT INTO admin_role_assignments (user_id,role) VALUES ($1,'super_admin'),($2,'content_publisher')",
      [admin, publisher],
    );
    catalog = new PostgresSubscriptionCatalogStore(pool);
    prices = new PostgresSubscriptionPricesStore(pool);
  }, 120_000);

  afterAll(async () => {
    await pool?.end();
    await root?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await root?.end();
  });

  it('denies non-super_admin and content_publisher', async () => {
    expect(await catalog.list(outsider)).toEqual({ status: 'forbidden' });
    expect(await catalog.confirm(confirm(180, 1, randomUUID(), publisher))).toEqual({
      status: 'forbidden',
    });
  });

  it('uses only Cafe Bazaar derived SKUs and refuses stale/no-price confirms', async () => {
    expect(await catalog.confirm(confirm(365, 1))).toEqual({ status: 'stale' });
    await prices.set(price(180, 550000));
    await prices.set(price(180, 600000, 1));
    expect(await catalog.confirm(confirm(180, 1))).toEqual({ status: 'stale' });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM native_subscription_catalog')).rows[0].n,
    ).toBe(0);
  });

  it('confirms current derived SKU, exactly replays, and rejects payload mismatch', async () => {
    const requestId = randomUUID();
    const first = await catalog.confirm(confirm(180, 2, requestId));
    expect(first).toEqual({ status: 'confirmed', sku: 'learnbox.sub.d180.r2' });
    expect(await catalog.confirm(confirm(180, 2, requestId))).toEqual(first);
    expect(await catalog.confirm(confirm(365, 2, requestId))).toEqual({ status: 'conflict' });
    expect(await catalog.confirm(confirm(180, 1, requestId))).toEqual({ status: 'conflict' });
    expect(await catalog.confirm(confirm(180, 2, requestId, publisher))).toEqual({
      status: 'forbidden',
    });
    expect(
      (await pool.query('SELECT count(*)::int AS n FROM native_subscription_catalog')).rows[0].n,
    ).toBe(1);
    expect(
      (await pool.query('SELECT synced_price_tomans FROM native_subscription_catalog')).rows[0]
        .synced_price_tomans,
    ).toBe(600000);
  });

  it('audits a second request for an already mapped version', async () => {
    const requestId = randomUUID();
    expect(await catalog.confirm(confirm(180, 2, requestId))).toEqual({
      status: 'confirmed',
      sku: 'learnbox.sub.d180.r2',
    });
    expect(
      (
        await pool.query(
          "SELECT count(*)::int AS n FROM audit_logs WHERE action='native_subscription.sku_confirmed' AND entity_id=$1",
          [requestId],
        )
      ).rows[0].n,
    ).toBe(1);
  });

  it('lists offerable and stale SKU after a price change', async () => {
    const before = await catalog.list(admin);
    expect(before.status).toBe('ok');
    if (before.status !== 'ok') return;
    expect(before.terms.find((term) => term.durationDays === 180)).toMatchObject({
      offerable: true,
      confirmedSku: 'learnbox.sub.d180.r2',
    });
    await prices.set(price(180, 610000, 2));
    const after = await catalog.list(admin);
    expect(after.status).toBe('ok');
    if (after.status !== 'ok') return;
    expect(after.terms.find((term) => term.durationDays === 180)).toMatchObject({
      offerable: false,
      staleSku: 'learnbox.sub.d180.r2',
      expectedSku: 'learnbox.sub.d180.r3',
    });
  });

  it('serializes simultaneous confirms without duplicate mappings', async () => {
    const results = await Promise.all([
      catalog.confirm(confirm(180, 3)),
      catalog.confirm(confirm(180, 3)),
    ]);
    expect(results).toEqual([
      { status: 'confirmed', sku: 'learnbox.sub.d180.r3' },
      { status: 'confirmed', sku: 'learnbox.sub.d180.r3' },
    ]);
    expect(
      (
        await pool.query(
          "SELECT count(*)::int AS n FROM native_subscription_catalog WHERE sku_id='learnbox.sub.d180.r3'",
        )
      ).rows[0].n,
    ).toBe(1);
  });

  it('keeps table DML and function execution least-privilege', async () => {
    for (const role of ['learnbox_admin', 'learnbox_app'])
      await pool.query(
        `DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='${role}') THEN CREATE ROLE ${role} LOGIN NOSUPERUSER NOINHERIT; END IF; END $$`,
      );
    await pool.query(
      readFileSync(join(directory, '0081_native_subscription_sku_confirm.sql'), 'utf8'),
    );
    for (const role of ['learnbox_admin', 'learnbox_app'])
      for (const privilege of ['INSERT', 'UPDATE', 'DELETE'])
        expect(
          (
            await pool.query('SELECT has_table_privilege($1,$2,$3) AS ok', [
              role,
              'native_subscription_catalog',
              privilege,
            ])
          ).rows[0].ok,
        ).toBe(false);
    expect(
      (
        await pool.query(
          "SELECT has_function_privilege('learnbox_app','admin_confirm_native_subscription_sku(integer,integer,uuid,uuid,text)','EXECUTE') AS ok",
        )
      ).rows[0].ok,
    ).toBe(false);
    expect(
      (
        await pool.query(
          "SELECT has_function_privilege('learnbox_app','admin_list_native_subscription_catalog(uuid)','EXECUTE') AS ok",
        )
      ).rows[0].ok,
    ).toBe(false);
  });

  it('removes a pre-release 4-argument confirmer on upgrade', async () => {
    await pool.query(
      'CREATE FUNCTION public.admin_confirm_native_subscription_sku(INTEGER,UUID,UUID,TEXT) RETURNS INTEGER LANGUAGE sql AS $$ SELECT 1 $$',
    );
    await pool.query(
      readFileSync(join(directory, '0081_native_subscription_sku_confirm.sql'), 'utf8'),
    );
    const { rows } = await pool.query(
      "SELECT pg_get_function_identity_arguments(oid) AS args FROM pg_proc WHERE proname='admin_confirm_native_subscription_sku'",
    );
    expect(rows).toEqual([
      {
        args: 'term_days integer, expected_revision integer, request_id uuid, actor uuid, change_reason text',
      },
    ]);
  });

  it('maps SibApp packages once per price version, replays, and refuses remaps/foreign ids', async () => {
    const sib = (
      days: 180 | 365,
      revision: number,
      packageId: string,
      id = randomUUID(),
      actor = admin,
    ) =>
      catalog.confirmSibapp({
        durationDays: days,
        revision,
        packageId,
        requestId: id,
        actorUserId: actor,
      });
    const current = (
      await pool.query(
        'SELECT max(revision)::int AS r FROM subscription_price_versions WHERE duration_days=180',
      )
    ).rows[0].r;
    expect(await sib(180, current, 'bad id!')).toEqual({ status: 'invalid' });
    expect(await sib(180, current, 'sib-pkg-180', randomUUID(), publisher)).toEqual({
      status: 'forbidden',
    });
    expect(await sib(180, current - 1, 'sib-pkg-180')).toEqual({ status: 'stale' });
    const id = randomUUID();
    expect(await sib(180, current, 'sib-pkg-180', id)).toEqual({
      status: 'confirmed',
      sku: 'sib-pkg-180',
    });
    expect(await sib(180, current, 'sib-pkg-180', id)).toEqual({
      status: 'confirmed',
      sku: 'sib-pkg-180',
    });
    expect(await sib(180, current, 'sib-other', id)).toEqual({ status: 'conflict' });
    expect(await sib(180, current, 'sib-other')).toEqual({ status: 'conflict' });
    const listed = await catalog.listSibapp(admin);
    expect(listed.status === 'ok' && listed.terms[0]).toMatchObject({
      durationDays: 180,
      confirmedSku: 'sib-pkg-180',
      offerable: true,
    });
    expect(await catalog.listSibapp(publisher)).toEqual({ status: 'forbidden' });
    await prices.set(price(365, 995000));
    expect(await sib(365, 1, 'sib-pkg-180')).toEqual({ status: 'conflict' });
    expect(
      (
        await pool.query(
          "SELECT count(*)::int AS n FROM native_subscription_catalog WHERE provider='sibapp'",
        )
      ).rows[0].n,
    ).toBe(1);
  });
});
