import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteAccount } from '../lib/account-deletion-store';
import { readStoreCatalogue, readLearnerPacks } from '../lib/store-catalogue';
import { readPurchasablePack } from '../lib/store-purchase';
import { handleWebReviewBatchPost } from '../lib/learner-review-web-http';
import {
  canLearnerAccessPack,
  packAccessSql,
  readLearnerContentAccess,
  subscriptionAccessRemainingMsSql,
} from '../lib/pack-access';
import { PostgresLearnerStateRepository } from '../../api/src/learner-state/postgres-learner-state.repository';
import { guardForcedTeardown } from './support/forced-teardown-guard';
import { PostgresReviewEventStore } from '../../api/src/reviews/postgres-review-event.store';
import { MobileReviewBatchService } from '../../api/src/reviews/mobile-review-batch.service';

const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const database = `subscription_access_${randomUUID().replaceAll('-', '')}`;
const user = '44444444-4444-4444-8444-444444444444';
const other = '55555555-5555-4555-8555-555555555555';
const card = '66666666-6666-4666-8666-666666666666';
const migrations = join(__dirname, '../../../database/migrations');

suite('subscription access foundation (real PostgreSQL)', () => {
  let admin: Pool;
  let pool: Pool;
  let teardown: ReturnType<typeof guardForcedTeardown>;

  beforeAll(async () => {
    admin = new Pool({ connectionString: url, max: 1 });
    guardForcedTeardown(admin);
    await admin.query(`CREATE DATABASE ${database}`);
    const scoped = new URL(url!);
    scoped.pathname = `/${database}`;
    pool = new Pool({ connectionString: scoped.toString(), max: 1 });
    teardown = guardForcedTeardown(pool);
    for (const file of readdirSync(migrations)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort()) {
      await pool.query(readFileSync(join(migrations, file), 'utf8'));
    }
    await pool.query(
      "INSERT INTO users (id,phone_e164) VALUES ($1,'+490000000041'),($2,'+490000000042')",
      [user, other],
    );
    for (const [id, status, free] of [
      ['sub-paid', 'published', false],
      ['sub-free', 'published', true],
      ['sub-draft', 'draft', false],
      ['sub-archived', 'archived', false],
    ]) {
      await pool.query(
        'INSERT INTO packs (id,display_name,target_item_count,status,is_free,price_tomans) VALUES ($1,$1,1,$2,$3,1000)',
        [id, status, free],
      );
    }
    await pool.query(
      "INSERT INTO store_listings (pack_id,store_status,listed_at) VALUES ('sub-paid','listed',CURRENT_TIMESTAMP)",
    );
    await pool.query(
      "INSERT INTO user_packs (user_id,pack_id,acquisition_type) VALUES ($1,'sub-archived','purchased')",
      [other],
    );
    await pool.query(
      "INSERT INTO cards (id,lemma,content_id) VALUES ($1,'Test','subscription-test-card')",
      [card],
    );
    await pool.query(
      "INSERT INTO card_versions (card_id,version,status,content_json,source_provider) VALUES ($1,1,'published','{}','editorial')",
      [card],
    );
    await pool.query("INSERT INTO pack_cards (pack_id,card_id) VALUES ('sub-paid',$1)", [card]);
    await pool.query('INSERT INTO card_schedules (user_id,card_id) VALUES ($1,$2)', [user, card]);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await pool.query('DELETE FROM subscription_access_periods');
    await pool.query('DELETE FROM user_packs WHERE user_id=$1', [user]);
    await pool.query("UPDATE packs SET status='published' WHERE id='sub-paid'");
    await pool.query(
      "INSERT INTO pack_cards (pack_id,card_id) VALUES ('sub-paid',$1) ON CONFLICT DO NOTHING",
      [card],
    );
  });
  afterAll(async () => {
    teardown?.beginTeardown();
    await pool?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await admin?.end();
  });

  async function period(days = 180, start = "CURRENT_TIMESTAMP - interval '1 hour'") {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO subscription_access_periods (id,user_id,duration_days,starts_at,expires_at)
      SELECT $1,$2,$3::int,t,t + $3::int * interval '24 hours' FROM (SELECT ${start} AS t) q`,
      [id, user, days],
    );
    return id;
  }

  it.each([180, 365])(
    'grants published current/future packs for %i fixed days without permanent ownership',
    async (days) => {
      vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
      await period(days);
      const futurePack = `sub-future-${randomUUID()}`;
      await pool.query(
        "INSERT INTO packs (id,display_name,target_item_count,status,is_free,price_tomans) VALUES ($1,'Future pack',1,'published',false,1000)",
        [futurePack],
      );
      await expect(canLearnerAccessPack(pool, futurePack, user)).resolves.toBe(true);
      await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(true);
      await expect(canLearnerAccessPack(pool, 'sub-draft', user)).resolves.toBe(false);
      await expect(canLearnerAccessPack(pool, 'sub-archived', user)).resolves.toBe(false);
      await expect(canLearnerAccessPack(pool, 'sub-paid', other)).resolves.toBe(false);
      expect(
        (await pool.query('SELECT count(*)::int AS n FROM user_packs WHERE user_id=$1', [user]))
          .rows[0].n,
      ).toBe(0);
    },
  );

  it.each(['', 'false', 'TRUE', '1', ' true '])(
    'default-off/strict gate %j leaves permanent and free rights unchanged',
    async (flag) => {
      vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', flag);
      await period();
      await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(false);
      await expect(canLearnerAccessPack(pool, 'sub-free', user)).resolves.toBe(true);
      await expect(canLearnerAccessPack(pool, 'sub-archived', other)).resolves.toBe(true);
      expect(packAccessSql('p', '$1')).not.toContain('subscription_access_periods');
    },
  );

  it('keeps UI refresh hints on the same active-period boundary, including scheduled revocation and overlapping terms', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    const remaining = async () =>
      Number(
        (await pool.query(`SELECT ${subscriptionAccessRemainingMsSql('$1')} AS ms`, [user])).rows[0]
          .ms,
      );
    expect(await remaining()).toBe(0); // SQL NULL converts to 0; never a usable positive window.
    const first = await period(
      180,
      "CURRENT_TIMESTAMP - interval '180 days' + interval '10 seconds'",
    );
    expect(await remaining()).toBeGreaterThan(0);
    expect(await remaining()).toBeLessThanOrEqual(10_000);
    await pool.query(
      "INSERT INTO subscription_access_revocations(period_id,effective_at) VALUES($1,CURRENT_TIMESTAMP+interval '2 seconds')",
      [first],
    );
    expect(await remaining()).toBeLessThanOrEqual(2_000);
    await period(180, "CURRENT_TIMESTAMP - interval '180 days' + interval '20 seconds'");
    expect(await remaining()).toBeGreaterThan(10_000);
    expect(await remaining()).toBeLessThanOrEqual(20_000);
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'false');
    expect(subscriptionAccessRemainingMsSql('$1')).toBe('NULL::double precision');
    expect(subscriptionAccessRemainingMsSql('$1')).not.toContain('subscription_access');
  });

  it('derives media authorization and lasting-cache eligibility from one canonical database snapshot', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    await expect(readLearnerContentAccess(pool, 'subscription-test-card', user)).resolves.toEqual({
      allowed: false,
      lasting: false,
    });
    await period();
    await expect(readLearnerContentAccess(pool, 'subscription-test-card', user)).resolves.toEqual({
      allowed: true,
      lasting: false,
    });
    await pool.query(
      "INSERT INTO user_packs(user_id,pack_id,acquisition_type) VALUES($1,'sub-paid','purchased')",
      [user],
    );
    await expect(readLearnerContentAccess(pool, 'subscription-test-card', user)).resolves.toEqual({
      allowed: true,
      lasting: true,
    });
    await pool.query('DELETE FROM subscription_access_periods');
    await expect(readLearnerContentAccess(pool, 'subscription-test-card', user)).resolves.toEqual({
      allowed: true,
      lasting: true,
    });
    await expect(readLearnerContentAccess(pool, 'missing-card', user)).resolves.toEqual({
      allowed: false,
      lasting: false,
    });
    await expect(
      readLearnerContentAccess(pool, 'subscription-test-card', 'invalid-user'),
    ).resolves.toEqual({ allowed: false, lasting: false });
  });

  it('distinguishes temporary access from ownership and leaves permanent purchase available', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    await period();
    expect(
      (await readStoreCatalogue(pool, user)).find((pack) => pack.id === 'sub-paid'),
    ).toMatchObject({ hasAccess: true, owned: false });
    expect(
      (await readLearnerPacks(pool, user)).find((pack) => pack.id === 'sub-paid'),
    ).toMatchObject({ accessVia: 'subscription', acquisition: null, acquiredAt: null });
    await expect(readPurchasablePack(pool, user, 'sub-paid')).resolves.toMatchObject({ ok: true });
    await pool.query('DELETE FROM subscription_access_periods');
    expect(
      (await readStoreCatalogue(pool, user)).find((pack) => pack.id === 'sub-paid'),
    ).toMatchObject({ hasAccess: false, owned: false });
    expect(
      (await readLearnerPacks(pool, user)).find((pack) => pack.id === 'sub-paid'),
    ).toBeUndefined();
  });

  it.each(['expired', 'revoked'])(
    'refuses newly queued reviews after access is %s without losing progress or replay acknowledgements',
    async (mode) => {
      vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
      const store = new PostgresReviewEventStore(pool, undefined, packAccessSql);
      const service = new MobileReviewBatchService(store);
      const item = {
        contentId: 'subscription-test-card',
        grade: 'remembered' as const,
        occurredAt: new Date(Date.now() - 2 * 86400_000),
        clientEventId: `subscription-${mode}-queued`,
      };
      if (mode === 'revoked') {
        const id = await period();
        const accepted = {
          ...item,
          occurredAt: new Date(),
          clientEventId: 'subscription-before-revocation',
        };
        expect(await service.submit({ userId: user, items: [accepted] })).toMatchObject([
          { status: 'acknowledged', idempotent: false },
        ]);
        await pool.query(
          'INSERT INTO subscription_access_revocations (period_id,effective_at) VALUES ($1,CURRENT_TIMESTAMP)',
          [id],
        );
        // A receipt for an already-applied review is not a new grant or progress write.
        expect(await service.submit({ userId: user, items: [accepted] })).toMatchObject([
          { status: 'acknowledged', idempotent: true },
        ]);
      } else {
        await period(180, "CURRENT_TIMESTAMP - interval '181 days'");
      }
      const before = (
        await pool.query('SELECT * FROM card_schedules WHERE user_id=$1 ORDER BY card_id', [user])
      ).rows;
      const eventsBefore = (
        await pool.query('SELECT * FROM review_events WHERE user_id=$1 ORDER BY id', [user])
      ).rows;
      const response = await handleWebReviewBatchPost(
        new Request('https://learnbox.example/api/learner/reviews', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'https://learnbox.example' },
          body: JSON.stringify({ items: [item] }),
        }),
        {
          submit: (input) => service.submit(input),
          readReconciliation: (input) => store.readReconciliation(input.userId, input.after),
        },
        () => user,
      );
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.json()).toEqual({
        outcomes: [{ status: 'validation', clientEventId: item.clientEventId }],
      });
      expect(
        (await pool.query('SELECT * FROM card_schedules WHERE user_id=$1 ORDER BY card_id', [user]))
          .rows,
      ).toEqual(before);
      expect(
        (await pool.query('SELECT * FROM review_events WHERE user_id=$1 ORDER BY id', [user])).rows,
      ).toEqual(eventsBefore);
    },
  );

  it('refuses a new review if access is revoked after schedule authorization', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    const periodId = await period();
    const store = new PostgresReviewEventStore(pool, undefined, packAccessSql);
    const original = store.ensureApprovedSchedule.bind(store);
    let release!: () => void;
    let reached!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    const authorized = new Promise<void>((resolve) => {
      reached = resolve;
    });
    vi.spyOn(store, 'ensureApprovedSchedule').mockImplementation(async (...args) => {
      const result = await original(...args);
      reached();
      await barrier;
      return result;
    });
    const service = new MobileReviewBatchService(store);
    const item = {
      contentId: 'subscription-test-card',
      grade: 'remembered' as const,
      occurredAt: new Date(),
      clientEventId: 'subscription-revocation-inflight',
    };
    const submission = service.submit({ userId: user, items: [item] });
    try {
      await authorized;
      await pool.query(
        'INSERT INTO subscription_access_revocations (period_id,effective_at) VALUES ($1,CURRENT_TIMESTAMP)',
        [periodId],
      );
      expect(await canLearnerAccessPack(pool, 'sub-paid', user)).toBe(false);
    } finally {
      release();
    }
    expect(await submission).toEqual([{ status: 'validation', clientEventId: item.clientEventId }]);
    expect(
      (
        await pool.query(
          'SELECT count(*)::int AS n FROM review_events WHERE user_id=$1 AND client_event_id=$2',
          [user, item.clientEventId],
        )
      ).rows[0].n,
    ).toBe(0);
  });

  it('uses statement time when the subscription expires during the review transaction', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    await period(180, "CURRENT_TIMESTAMP - interval '180 days' + interval '2 seconds'");
    const store = new PostgresReviewEventStore(pool, undefined, packAccessSql);
    const authorized = vi.spyOn(store, 'ensureApprovedSchedule');
    const write = vi.spyOn(store, 'writeAtomically');
    const service = new MobileReviewBatchService(store);
    await pool.query(`CREATE FUNCTION synthetic_slow_review() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM subscription_access_periods WHERE user_id=NEW.user_id AND expires_at > CURRENT_TIMESTAMP) THEN
          RAISE EXCEPTION 'synthetic review transaction started after expiry';
        END IF;
        PERFORM pg_sleep(3); RETURN NEW;
      END $$;
      CREATE TRIGGER synthetic_slow_review BEFORE INSERT ON review_events
      FOR EACH ROW EXECUTE FUNCTION synthetic_slow_review()`);
    try {
      const item = {
        contentId: 'subscription-test-card',
        grade: 'remembered' as const,
        occurredAt: new Date(),
        clientEventId: 'subscription-expiry-in-transaction',
      };
      expect(await service.submit({ userId: user, items: [item] })).toEqual([
        { status: 'validation', clientEventId: item.clientEventId },
      ]);
      expect(await authorized.mock.results[0].value).not.toBeNull();
      expect(write).toHaveBeenCalledOnce();
      expect(
        (
          await pool.query(
            'SELECT count(*)::int AS n FROM review_events WHERE user_id=$1 AND client_event_id=$2',
            [user, item.clientEventId],
          )
        ).rows[0].n,
      ).toBe(0);
    } finally {
      await pool.query(
        'DROP TRIGGER synthetic_slow_review ON review_events; DROP FUNCTION synthetic_slow_review()',
      );
    }
  });

  it('handles a duplicate write on a one-connection pool without waiting for another connection', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    await period();
    const store = new PostgresReviewEventStore(pool, undefined, packAccessSql);
    const approved = await store.ensureApprovedSchedule(user, 'subscription-test-card');
    expect(approved).not.toBeNull();
    const input = {
      userId: user,
      cardId: card,
      grade: 'remembered' as const,
      occurredAt: new Date(),
      clientEventId: 'subscription-direct-duplicate',
    };
    const first = await store.writeAtomically(input, approved!.schedule);
    const replay = await store.writeAtomically(input, approved!.schedule);
    expect(replay.idempotent).toBe(true);
    expect(replay.event.id).toBe(first.event.id);
  }, 5000);

  it.each(['repeatable read', 'serializable'])(
    'sees a committed revocation after claim with session default %s',
    async (isolation) => {
      vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
      const periodId = await period();
      const base = new PostgresReviewEventStore(pool, undefined, packAccessSql);
      const approved = await base.ensureApprovedSchedule(user, 'subscription-test-card');
      expect(approved).not.toBeNull();
      const scoped = new URL(url!);
      scoped.pathname = `/${database}`;
      const writer = new Pool({ connectionString: scoped.toString(), max: 1 });
      const client = await writer.connect();
      await client.query(`SET default_transaction_isolation TO '${isolation}'`);
      let release!: () => void;
      let reached!: () => void;
      const barrier = new Promise<void>((resolve) => {
        release = resolve;
      });
      const inserted = new Promise<void>((resolve) => {
        reached = resolve;
      });
      const wrapped = new Proxy(client, {
        get(target, prop) {
          if (prop === 'query')
            return async (sql: string, ...args: unknown[]) => {
              const result = await (target.query as (...a: unknown[]) => Promise<unknown>).call(
                target,
                sql,
                ...args,
              );
              if (sql.startsWith('INSERT INTO review_events')) {
                reached();
                await barrier;
              }
              return result;
            };
          const value = Reflect.get(target, prop, target);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
      const writerStore = new PostgresReviewEventStore(
        { connect: async () => wrapped } as unknown as Pool,
        undefined,
        packAccessSql,
      );
      const input = {
        userId: user,
        cardId: card,
        grade: 'remembered' as const,
        occurredAt: new Date(),
        clientEventId: `subscription-isolation-${isolation}`,
      };
      const before = (
        await pool.query('SELECT * FROM card_schedules WHERE user_id=$1 AND card_id=$2', [
          user,
          card,
        ])
      ).rows;
      const pending = writerStore.writeAtomically(input, approved!.schedule);
      try {
        await inserted;
        await pool.query(
          'INSERT INTO subscription_access_revocations (period_id,effective_at) VALUES ($1,CURRENT_TIMESTAMP)',
          [periodId],
        );
      } finally {
        release();
      }
      try {
        await expect(pending).rejects.toMatchObject({ name: 'ReviewAccessExpiredError' });
        expect(
          (
            await pool.query('SELECT * FROM card_schedules WHERE user_id=$1 AND card_id=$2', [
              user,
              card,
            ])
          ).rows,
        ).toEqual(before);
        expect(
          (
            await pool.query(
              'SELECT count(*)::int AS n FROM review_events WHERE user_id=$1 AND client_event_id=$2',
              [user, input.clientEventId],
            )
          ).rows[0].n,
        ).toBe(0);
      } finally {
        await writer.end();
      }
    },
  );

  it('uses strict database expiry and start boundaries and preserves saved schedules', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    const repository = new PostgresLearnerStateRepository(pool, packAccessSql);
    const before = (await pool.query('SELECT * FROM card_schedules WHERE user_id=$1', [user])).rows;
    await period(180, "CURRENT_TIMESTAMP - interval '4320 hours'");
    await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(false);
    expect(await repository.findSchedules(user)).toEqual([]);
    await pool.query('DELETE FROM subscription_access_periods');
    await period(365, "CURRENT_TIMESTAMP + interval '1 hour'");
    await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(false);
    await pool.query('DELETE FROM subscription_access_periods');
    await period();
    expect((await repository.findSchedules(user)).map((row) => row.cardId)).toEqual([card]);
    expect(
      (await pool.query('SELECT * FROM card_schedules WHERE user_id=$1', [user])).rows,
    ).toEqual(before);
  });

  it('denies exactly at expires_at = database transaction time', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    await pool.query('BEGIN');
    try {
      await period(180, "CURRENT_TIMESTAMP - interval '4320 hours'");
      expect(
        (
          await pool.query(
            'SELECT expires_at = CURRENT_TIMESTAMP AS exact FROM subscription_access_periods',
          )
        ).rows[0].exact,
      ).toBe(true);
      await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(false);
    } finally {
      await pool.query('ROLLBACK');
    }
  });

  it('prevents technical withdrawal during an active term but permits atomic version replacement', async () => {
    await period();
    await expect(
      pool.query("UPDATE packs SET status='archived' WHERE id='sub-paid'"),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(pool.query("DELETE FROM packs WHERE id='sub-paid'")).rejects.toMatchObject({
      code: '55000',
    });
    await expect(
      pool.query("DELETE FROM pack_cards WHERE pack_id='sub-paid'"),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      pool.query("UPDATE pack_cards SET pack_id='sub-free' WHERE pack_id='sub-paid'"),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      pool.query(
        "UPDATE card_versions SET status='deprecated' WHERE card_id=$1 AND status='published'",
        [card],
      ),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      pool.query('DELETE FROM card_versions WHERE card_id=$1', [card]),
    ).rejects.toMatchObject({ code: '55000' });
    await pool.query('BEGIN');
    try {
      await pool.query(
        "UPDATE card_versions SET status='deprecated' WHERE card_id=$1 AND status='published'",
        [card],
      );
      await pool.query(
        `INSERT INTO card_versions (card_id,version,status,content_json,source_provider)
        VALUES ($1,2,'published','{}','editorial')`,
        [card],
      );
      await pool.query('COMMIT');
    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }
    expect(
      (
        await pool.query(
          "SELECT version FROM card_versions WHERE card_id=$1 AND status='published'",
          [card],
        )
      ).rows,
    ).toEqual([{ version: 2 }]);
  });

  it.each(['REPEATABLE READ', 'SERIALIZABLE'])(
    'fails closed for fixed-snapshot catalog/acquisition writes: %s',
    async (isolation) => {
      await pool.query(`BEGIN ISOLATION LEVEL ${isolation}`);
      try {
        await expect(period()).rejects.toMatchObject({ code: '25000' });
      } finally {
        await pool.query('ROLLBACK');
      }
      await pool.query(`BEGIN ISOLATION LEVEL ${isolation}`);
      try {
        await expect(
          pool.query("UPDATE packs SET status='archived' WHERE id='sub-paid'"),
        ).rejects.toMatchObject({ code: '25000' });
      } finally {
        await pool.query('ROLLBACK');
      }
    },
  );

  it('allows normal withdrawal after expiry or effective revocation', async () => {
    await period(180, "CURRENT_TIMESTAMP - interval '4321 hours'");
    await pool.query("UPDATE packs SET status='archived' WHERE id='sub-paid'");
    await pool.query("UPDATE packs SET status='published' WHERE id='sub-paid'");
    await pool.query('DELETE FROM subscription_access_periods');
    const id = await period();
    await pool.query(
      'INSERT INTO subscription_access_revocations (period_id,effective_at) VALUES ($1,CURRENT_TIMESTAMP)',
      [id],
    );
    await pool.query("UPDATE packs SET status='archived' WHERE id='sub-paid'");
    await pool.query("DELETE FROM pack_cards WHERE pack_id='sub-paid'");
    await pool.query("UPDATE packs SET status='published' WHERE id='sub-paid'");
    await pool.query("INSERT INTO pack_cards (pack_id,card_id) VALUES ('sub-paid',$1)", [card]);
  });

  it.each(['subscription-first', 'archive-first'])(
    'serializes competing writes: %s',
    async (first) => {
      const scoped = new URL(url!);
      scoped.pathname = `/${database}`;
      const peers = new Pool({ connectionString: scoped.toString(), max: 2 });
      const a = await peers.connect();
      const b = await peers.connect();
      const insert = `INSERT INTO subscription_access_periods (id,user_id,duration_days,starts_at,expires_at)
      VALUES ($1,$2,180,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP + interval '4320 hours')`;
      const archive = "UPDATE packs SET status='archived' WHERE id='sub-paid'";
      let pending: Promise<unknown> | undefined;
      try {
        await a.query('BEGIN');
        await b.query('BEGIN');
        const pid = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        if (first === 'subscription-first') await a.query(insert, [randomUUID(), user]);
        else await a.query(archive);
        pending = (
          first === 'subscription-first' ? b.query(archive) : b.query(insert, [randomUUID(), user])
        ).then(
          () => null,
          (error: unknown) => error,
        );
        let blocked = false;
        for (let attempt = 0; attempt < 100; attempt++) {
          blocked = (
            await pool.query(
              "SELECT EXISTS (SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND NOT granted) AS blocked",
              [pid],
            )
          ).rows[0].blocked;
          if (blocked) break;
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        expect(blocked).toBe(true);
        await a.query('COMMIT');
        const outcome = await pending;
        if (first === 'subscription-first') {
          expect(outcome).toMatchObject({ code: '55000' });
          await b.query('ROLLBACK');
        } else {
          expect(outcome).toBeNull();
          await b.query('COMMIT');
          vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
          await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(false);
        }
      } finally {
        await a.query('ROLLBACK');
        await pending;
        await b.query('ROLLBACK');
        a.release();
        b.release();
        await peers.end();
        await pool.query("UPDATE packs SET status='published' WHERE id='sub-paid'");
      }
    },
  );

  it('represents revocation as a separate record without rewriting paid periods', async () => {
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', 'true');
    const id = await period();
    const before = (await pool.query('SELECT * FROM subscription_access_periods WHERE id=$1', [id]))
      .rows;
    await pool.query(
      'INSERT INTO subscription_access_revocations (period_id,effective_at) VALUES ($1,CURRENT_TIMESTAMP)',
      [id],
    );
    await expect(canLearnerAccessPack(pool, 'sub-paid', user)).resolves.toBe(false);
    expect(
      (await pool.query('SELECT * FROM subscription_access_periods WHERE id=$1', [id])).rows,
    ).toEqual(before);
    await expect(
      pool.query('UPDATE subscription_access_periods SET starts_at=starts_at WHERE id=$1', [id]),
    ).rejects.toMatchObject({ code: '55000' });
  });

  it('removes live periods and dependent revocations through the real account deletion transaction', async () => {
    const id = randomUUID();
    const learner = randomUUID();
    await pool.query("INSERT INTO users (id,phone_e164) VALUES ($1,'+490000000043')", [learner]);
    await pool.query(
      `INSERT INTO subscription_access_periods (id,user_id,duration_days,starts_at,expires_at)
      VALUES ($1,$2,180,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP + interval '4320 hours')`,
      [id, learner],
    );
    await pool.query(
      'INSERT INTO subscription_access_revocations (period_id,effective_at) VALUES ($1,CURRENT_TIMESTAMP)',
      [id],
    );
    const result = await deleteAccount(pool, {
      userId: learner,
      subjectHash: 'synthetic-subscription-deletion',
      actor: 'learner',
      requestedAt: new Date(),
      requestId: randomUUID(),
    });
    expect(result.status).toBe('deleted');
    expect((await pool.query('SELECT id FROM users WHERE id=$1', [learner])).rows).toEqual([]);
    expect(
      (await pool.query('SELECT id FROM subscription_access_periods WHERE id=$1', [id])).rows,
    ).toEqual([]);
    expect(
      (
        await pool.query(
          'SELECT period_id FROM subscription_access_revocations WHERE period_id=$1',
          [id],
        )
      ).rows,
    ).toEqual([]);
  });

  it.each(['UTC', 'Europe/Berlin', 'America/New_York'])(
    'bounds the term to provider tolerance (1h) in elapsed seconds across DST in %s',
    async (zone) => {
      await pool.query("SELECT set_config('TimeZone',$1,false)", [zone]);
      for (const days of [180, 365]) {
        await period(days, "'2026-03-01T12:00:00Z'::timestamptz");
        await expect(
          pool.query(
            `INSERT INTO subscription_access_periods (id,user_id,duration_days,starts_at,expires_at)
        VALUES ($1,$2,$3::int,'2026-03-01T12:00:00Z', '2026-03-01T12:00:00Z'::timestamptz + $3::int * interval '24 hours' + interval '3601 seconds')`,
            [randomUUID(), user, days],
          ),
        ).rejects.toMatchObject({ code: '23514' });
        // Within the owner-approved one-hour tolerance the provider's own term is accepted.
        await pool.query(
          `INSERT INTO subscription_access_periods (id,user_id,duration_days,starts_at,expires_at)
        VALUES ($1,$2,$3::int,'2026-03-01T12:00:00Z', '2026-03-01T12:00:00Z'::timestamptz + $3::int * interval '24 hours' + interval '3600 seconds')`,
          [randomUUID(), user, days],
        );
      }
      await pool.query("SET TIME ZONE 'UTC'");
    },
  );
});
